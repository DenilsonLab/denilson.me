import { type Body, wake } from './body.ts';
import { SpatialHash } from './spatialHash.ts';
import {
  type Constraint,
  type DistanceConstraint,
  solveDistance,
  solvePressure,
} from './constraints.ts';

export const TILE_EMPTY = 0;
export const TILE_SOLID = 1;
/** Solid only from above, so bodies can jump up through it. */
export const TILE_PLATFORM = 2;

export interface TileGrid {
  cols: number;
  rows: number;
  size: number;
  cells: Uint8Array;
}

export interface Region {
  x: number;
  y: number;
  w: number;
  h: number;
}
export interface WaterRegion extends Region {
  /** Horizontal push (px/s²) applied to bodies that feel currents. */
  current: number;
}
export interface WindRegion extends Region {
  fx: number;
  fy: number;
}

export interface Contact {
  a: Body;
  /** Null for contacts against the tile grid. */
  b: Body | null;
  nx: number;
  ny: number;
  /** Relative normal velocity before the step (negative when approaching). */
  approach: number;
}

export interface StepStats {
  awake: number;
  sleeping: number;
  pairs: number;
  contacts: number;
  ms: number;
}

const SLEEP_SPEED = 3;
const SLEEP_DELAY = 0.6;
const MAX_SPEED = 700;

/**
 * Position-based dynamics world (Müller et al. 2007): predict positions, project
 * constraints and contacts, derive velocities, then apply restitution and friction.
 * Only the active zone owns one of these.
 */
export class PhysicsWorld {
  bodies: Body[] = [];
  constraints: Constraint[] = [];
  water: WaterRegion[] = [];
  wind: WindRegion[] = [];
  gravity = 520;
  iterations = 6;
  waterDrag = 3.2;
  tiles: TileGrid;
  contacts: Contact[] = [];
  stats: StepStats = { awake: 0, sleeping: 0, pairs: 0, contacts: 0, ms: 0 };
  readonly hash = new SpatialHash(16);
  private windTime = 0;

  constructor(tiles: TileGrid) {
    this.tiles = tiles;
  }

  add(body: Body) {
    this.bodies.push(body);
    return body;
  }

  remove(body: Body) {
    this.bodies = this.bodies.filter((item) => item !== body);
    this.constraints = this.constraints.filter((c) =>
      c.kind === 'distance' ? c.a !== body && c.b !== body : !c.ring.includes(body),
    );
  }

  addConstraint<T extends Constraint>(constraint: T) {
    this.constraints.push(constraint);
    return constraint;
  }

  removeConstraint(constraint: Constraint) {
    this.constraints = this.constraints.filter((item) => item !== constraint);
  }

  tileAt(cx: number, cy: number) {
    const { cols, rows, cells } = this.tiles;
    if (cx < 0 || cx >= cols) return TILE_SOLID;
    if (cy < 0) return TILE_EMPTY;
    if (cy >= rows) return TILE_SOLID;
    return cells[cy * cols + cx];
  }

  submergedFraction(body: Body) {
    let best = 0;
    for (const w of this.water) {
      if (body.x < w.x || body.x > w.x + w.w) continue;
      const top = body.y - body.hh;
      const bottom = body.y + body.hh;
      const covered = Math.min(bottom, w.y + w.h) - Math.max(top, w.y);
      if (covered > 0) best = Math.max(best, Math.min(1, covered / (2 * body.hh)));
    }
    return best;
  }

  private currentAt(body: Body) {
    for (const w of this.water)
      if (body.x >= w.x && body.x <= w.x + w.w && body.y + body.hh > w.y) return w.current;
    return 0;
  }

  private windAt(body: Body): [number, number] {
    for (const w of this.wind)
      if (body.x >= w.x && body.x <= w.x + w.w && body.y >= w.y && body.y <= w.y + w.h) {
        // Gusts: a slow sine keeps the wind alive without randomness.
        const gust = 0.75 + 0.25 * Math.sin(this.windTime * 1.7 + body.x * 0.02);
        return [w.fx * gust, w.fy * gust];
      }
    return [0, 0];
  }

  step(dt: number) {
    const started = performance.now();
    this.windTime += dt;
    const dynamic = this.bodies.filter((body) => !body.isStatic);
    // 1. Forces and prediction.
    for (const body of dynamic) {
      body.grounded = false;
      body.impact = 0;
      body.x0 = body.x;
      body.y0 = body.y;
      if (body.sleeping) continue;
      body.submerged = this.submergedFraction(body);
      let ax = 0;
      let ay = this.gravity * (1 - body.lift);
      if (body.submerged > 0) {
        // Archimedes: buoyant acceleration is g × (ρwater / ρbody) × submerged fraction.
        ay -= (this.gravity * body.submerged) / Math.max(0.05, body.density);
        const damping = Math.max(0, 1 - this.waterDrag * body.submerged * dt);
        body.vx *= damping;
        body.vy *= damping;
        if (body.feelsCurrent) ax += this.currentAt(body) * body.submerged;
      }
      const [wx, wy] = this.windAt(body);
      if (wx || wy) {
        const exposure = 0.25 + Math.min(1.5, Math.max(0, body.lift));
        ax += wx * exposure;
        ay += wy * exposure;
      }
      body.vx += ax * dt;
      body.vy += ay * dt;
      const air = Math.max(0, 1 - body.drag * dt);
      body.vx *= air;
      body.vy *= air;
      const speed = Math.hypot(body.vx, body.vy);
      if (speed > MAX_SPEED) {
        body.vx *= MAX_SPEED / speed;
        body.vy *= MAX_SPEED / speed;
      }
      body.x += body.vx * dt;
      body.y += body.vy * dt;
    }

    // 2. Broadphase once per step; narrowphase is re-evaluated each iteration.
    this.hash.rebuild(this.bodies);
    const pairs = this.hash.pairs().filter(([a, b]) => {
      if (a.group && a.group === b.group) return false;
      if (a.isStatic && b.isStatic) return false;
      if ((a.sleeping || a.isStatic) && (b.sleeping || b.isStatic)) return false;
      return true;
    });
    const contactMap = new Map<string, Contact>();
    const remember = (a: Body, b: Body | null, nx: number, ny: number) => {
      const key = a.id + ':' + (b ? b.id : 't' + Math.round(nx) + Math.round(ny));
      if (contactMap.has(key)) return;
      const rvx = a.vx - (b ? b.vx : 0);
      const rvy = a.vy - (b ? b.vy : 0);
      contactMap.set(key, { a, b, nx, ny, approach: rvx * nx + rvy * ny });
    };

    // 3. Projection iterations.
    for (let iteration = 0; iteration < this.iterations; iteration++) {
      for (const c of this.constraints) {
        if (c.kind === 'distance') {
          if (c.a.sleeping && c.b.sleeping) continue;
          solveDistance(c);
        } else solvePressure(c);
      }
      for (const [a, b] of pairs) this.solvePair(a, b, remember);
      for (const body of dynamic) if (!body.sleeping) this.solveTiles(body, remember);
    }

    // 4. Velocities from positions, then restitution and friction per contact.
    for (const body of dynamic) {
      if (body.sleeping) continue;
      body.vx = (body.x - body.x0) / dt;
      body.vy = (body.y - body.y0) / dt;
    }
    this.contacts = [...contactMap.values()];
    for (const contact of this.contacts) this.resolveVelocity(contact);

    // 5. Sleeping.
    let awake = 0;
    let sleeping = 0;
    for (const body of dynamic) {
      if (body.sleeping) {
        sleeping++;
        continue;
      }
      awake++;
      const calm =
        !body.noSleep &&
        body.submerged === 0 &&
        Math.hypot(body.vx, body.vy) < SLEEP_SPEED &&
        this.windAt(body)[0] === 0;
      body.sleepTime = calm ? body.sleepTime + dt : 0;
      if (body.sleepTime > SLEEP_DELAY) {
        body.sleeping = true;
        body.vx = 0;
        body.vy = 0;
      }
    }
    this.stats = {
      awake,
      sleeping,
      pairs: pairs.length,
      contacts: this.contacts.length,
      ms: performance.now() - started,
    };
  }

  private resolveVelocity(contact: Contact) {
    const { a, b, nx, ny } = contact;
    const rvx = a.vx - (b ? b.vx : 0);
    const rvy = a.vy - (b ? b.vy : 0);
    const vn = rvx * nx + rvy * ny;
    const wa = a.invMass;
    const wb = b ? b.invMass : 0;
    const w = wa + wb;
    if (w === 0) return;
    // Friction: remove part of the tangential velocity, proportional to the normal push.
    const tx = rvx - vn * nx;
    const ty = rvy - vn * ny;
    const friction = b ? Math.sqrt(a.friction * b.friction) : a.friction;
    const normalPush = Math.max(0, -contact.approach);
    const tangent = Math.hypot(tx, ty);
    if (tangent > 1e-4) {
      const reduce = Math.min(tangent, friction * Math.max(normalPush, 30) * 0.12) / tangent;
      a.vx -= tx * reduce * (wa / w);
      a.vy -= ty * reduce * (wa / w);
      if (b) {
        b.vx += tx * reduce * (wb / w);
        b.vy += ty * reduce * (wb / w);
      }
    }
    // Restitution only for real impacts, so resting bodies stay still.
    const restitution = b ? Math.max(a.restitution, b.restitution) : a.restitution;
    if (contact.approach < -40 && restitution > 0) {
      const target = -restitution * contact.approach;
      const change = target - vn;
      if (change > 0) {
        a.vx += nx * change * (wa / w);
        a.vy += ny * change * (wa / w);
        if (b) {
          b.vx -= nx * change * (wb / w);
          b.vy -= ny * change * (wb / w);
        }
      }
    }
    a.impact = Math.max(a.impact, -contact.approach);
    if (b) b.impact = Math.max(b.impact, -contact.approach);
  }

  /** Separates two overlapping bodies; n points from b to a. */
  private solvePair(
    a: Body,
    b: Body,
    remember: (a: Body, b: Body, nx: number, ny: number) => void,
  ) {
    const hit = overlap(a, b);
    if (!hit) return;
    const [nx, ny, depth] = hit;
    const w = a.invMass + b.invMass;
    if (w === 0) return;
    if (a.sleeping) wake(a);
    if (b.sleeping) wake(b);
    a.x += nx * depth * (a.invMass / w);
    a.y += ny * depth * (a.invMass / w);
    b.x -= nx * depth * (b.invMass / w);
    b.y -= ny * depth * (b.invMass / w);
    if (ny < -0.6) a.grounded = true;
    if (ny > 0.6) b.grounded = true;
    remember(a, b, nx, ny);
  }

  private solveTiles(body: Body, remember: (a: Body, b: null, nx: number, ny: number) => void) {
    const size = this.tiles.size;
    const x0 = Math.floor((body.x - body.hw) / size);
    const x1 = Math.floor((body.x + body.hw - 0.001) / size);
    const y0 = Math.floor((body.y - body.hh) / size);
    const y1 = Math.floor((body.y + body.hh - 0.001) / size);
    for (let cy = y0; cy <= y1; cy++)
      for (let cx = x0; cx <= x1; cx++) {
        const tile = this.tileAt(cx, cy);
        if (tile === TILE_EMPTY) continue;
        const left = cx * size;
        const top = cy * size;
        if (tile === TILE_PLATFORM) {
          // One-way: only catch bodies that were above the surface and are falling.
          const prevBottom = body.y0 + body.hh;
          if (body.vy < 0 || prevBottom > top + 1) continue;
        }
        const hit =
          body.shape === 'circle'
            ? circleTile(body, left, top, size)
            : boxTile(
                body,
                left,
                top,
                size,
                (dx, dy) => this.tileAt(cx + dx, cy + dy) === TILE_SOLID,
              );
        if (!hit) continue;
        const [nx, ny, depth] = tile === TILE_PLATFORM ? [0, -1, body.y + body.hh - top] : hit;
        if (depth <= 0) continue;
        body.x += nx * depth;
        body.y += ny * depth;
        if (ny < -0.6) body.grounded = true;
        remember(body, null, nx, ny);
      }
  }

  /** Bodies under a point, top-most first (used for mouse dragging). */
  pick(x: number, y: number) {
    return this.bodies
      .filter((body) => !body.isStatic)
      .filter((body) =>
        body.shape === 'circle'
          ? Math.hypot(body.x - x, body.y - y) <= body.r + 3
          : Math.abs(body.x - x) <= body.hw + 2 && Math.abs(body.y - y) <= body.hh + 2,
      );
  }

  distanceConstraints() {
    return this.constraints.filter((c): c is DistanceConstraint => c.kind === 'distance');
  }
}

/** Overlap test for any two shapes. Returns [nx, ny, depth] with n pointing from b to a. */
export function overlap(a: Body, b: Body): [number, number, number] | null {
  if (a.shape === 'circle' && b.shape === 'circle') {
    const dx = a.x - b.x;
    const dy = a.y - b.y;
    const d = Math.hypot(dx, dy);
    const depth = a.r + b.r - d;
    if (depth <= 0) return null;
    return d > 1e-6 ? [dx / d, dy / d, depth] : [0, -1, depth];
  }
  if (a.shape === 'box' && b.shape === 'box') {
    const ox = a.hw + b.hw - Math.abs(a.x - b.x);
    const oy = a.hh + b.hh - Math.abs(a.y - b.y);
    if (ox <= 0 || oy <= 0) return null;
    return ox < oy ? [Math.sign(a.x - b.x) || 1, 0, ox] : [0, Math.sign(a.y - b.y) || -1, oy];
  }
  const circle = a.shape === 'circle' ? a : b;
  const box = a.shape === 'circle' ? b : a;
  const hit = circleBox(circle, box.x - box.hw, box.y - box.hh, box.hw * 2, box.hh * 2);
  if (!hit) return null;
  // circleBox returns a normal pointing from the box to the circle.
  return circle === a ? hit : [-hit[0], -hit[1], hit[2]];
}

function circleBox(
  c: Body,
  left: number,
  top: number,
  w: number,
  h: number,
): [number, number, number] | null {
  const px = Math.max(left, Math.min(c.x, left + w));
  const py = Math.max(top, Math.min(c.y, top + h));
  const dx = c.x - px;
  const dy = c.y - py;
  const d = Math.hypot(dx, dy);
  if (d > 1e-6) {
    if (d >= c.r) return null;
    return [dx / d, dy / d, c.r - d];
  }
  // Centre inside the box: push out through the nearest face.
  const faces: [number, number, number][] = [
    [-1, 0, c.x - left + c.r],
    [1, 0, left + w - c.x + c.r],
    [0, -1, c.y - top + c.r],
    [0, 1, top + h - c.y + c.r],
  ];
  return faces.reduce((best, face) => (face[2] < best[2] ? face : best));
}

function circleTile(c: Body, left: number, top: number, size: number) {
  return circleBox(c, left, top, size, size);
}

/**
 * Box against one tile. Faces shared with a solid neighbour are internal and never
 * chosen, which stops bodies from snagging on the seams between floor tiles.
 */
function boxTile(
  b: Body,
  left: number,
  top: number,
  size: number,
  solid: (dx: number, dy: number) => boolean,
): [number, number, number] | null {
  const ox = b.hw + size / 2 - Math.abs(b.x - (left + size / 2));
  const oy = b.hh + size / 2 - Math.abs(b.y - (top + size / 2));
  if (ox <= 0 || oy <= 0) return null;
  const options: [number, number, number][] = [];
  if (b.x < left + size / 2 && !solid(-1, 0)) options.push([-1, 0, ox]);
  if (b.x >= left + size / 2 && !solid(1, 0)) options.push([1, 0, ox]);
  if (b.y < top + size / 2 && !solid(0, -1)) options.push([0, -1, oy]);
  if (b.y >= top + size / 2 && !solid(0, 1)) options.push([0, 1, oy]);
  if (!options.length) return null;
  return options.reduce((best, option) => (option[2] < best[2] ? option : best));
}
