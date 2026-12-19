/** Rigid bodies: circles and axis-aligned boxes, simulated with position-based dynamics. */
export type Shape = 'circle' | 'box';

export interface Body {
  id: number;
  shape: Shape;
  x: number;
  y: number;
  /** Position at the start of the current step (PBD prediction origin). */
  x0: number;
  y0: number;
  vx: number;
  vy: number;
  r: number;
  hw: number;
  hh: number;
  invMass: number;
  restitution: number;
  friction: number;
  /** Density relative to water (1). Below 1 floats. */
  density: number;
  /** Fraction of gravity cancelled: 0 normal, 1 weightless, above 1 rises. */
  lift: number;
  /** Linear air damping per second. */
  drag: number;
  /** Bodies sharing a non-zero group never collide with each other. */
  group: number;
  isStatic: boolean;
  sleeping: boolean;
  sleepTime: number;
  noSleep: boolean;
  /** Pushed by water currents (the player is; floating items are not). */
  feelsCurrent: boolean;
  /** Set each step when a contact pushes the body upwards. */
  grounded: boolean;
  /** Submerged fraction, 0–1, from the last step. */
  submerged: number;
  /** Strongest approach speed against anything during the last step. */
  impact: number;
  data: unknown;
}

let nextId = 1;

export interface BodyOptions {
  shape?: Shape;
  x: number;
  y: number;
  r?: number;
  hw?: number;
  hh?: number;
  density?: number;
  restitution?: number;
  friction?: number;
  lift?: number;
  drag?: number;
  group?: number;
  isStatic?: boolean;
  noSleep?: boolean;
  feelsCurrent?: boolean;
  /** Overrides the mass derived from area and density. */
  mass?: number;
  data?: unknown;
}

export function createBody(options: BodyOptions): Body {
  const shape = options.shape ?? 'circle';
  const r = options.r ?? 4;
  const hw = options.hw ?? r;
  const hh = options.hh ?? r;
  const density = options.density ?? 1;
  const area = shape === 'circle' ? Math.PI * r * r : 4 * hw * hh;
  const mass = options.mass ?? Math.max(0.05, (area * density) / 50);
  return {
    id: nextId++,
    shape,
    x: options.x,
    y: options.y,
    x0: options.x,
    y0: options.y,
    vx: 0,
    vy: 0,
    r: shape === 'circle' ? r : Math.hypot(hw, hh),
    hw: shape === 'circle' ? r : hw,
    hh: shape === 'circle' ? r : hh,
    invMass: options.isStatic ? 0 : 1 / mass,
    restitution: options.restitution ?? 0.2,
    friction: options.friction ?? 0.5,
    density,
    lift: options.lift ?? 0,
    drag: options.drag ?? 0.05,
    group: options.group ?? 0,
    isStatic: options.isStatic ?? false,
    sleeping: false,
    sleepTime: 0,
    noSleep: options.noSleep ?? false,
    feelsCurrent: options.feelsCurrent ?? false,
    grounded: false,
    submerged: 0,
    impact: 0,
    data: options.data,
  };
}

export function wake(body: Body) {
  if (body.isStatic) return;
  body.sleeping = false;
  body.sleepTime = 0;
}

export function bounds(body: Body) {
  return {
    left: body.x - body.hw,
    right: body.x + body.hw,
    top: body.y - body.hh,
    bottom: body.y + body.hh,
  };
}
