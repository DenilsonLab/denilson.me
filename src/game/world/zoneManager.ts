import { ITEMS } from '../alchemy/items.ts';
import { createBody, type Body } from '../physics/body.ts';
import { distance } from '../physics/constraints.ts';
import { PhysicsWorld, TILE_EMPTY } from '../physics/world.ts';
import { clamp } from '../engine/rng.ts';
import {
  buildTiles,
  COLS,
  ROWS,
  TILE,
  ZONE_ORDER,
  ZONES,
  type Station,
  type ZoneDef,
  type ZoneId,
} from './zones.ts';

export interface LooseItem {
  item: string;
  x: number;
  y: number;
}

/** What a zone remembers while it is not simulated. */
export interface ZoneState {
  id: ZoneId;
  items: LooseItem[];
  chaos: number;
  /** Game hour at which each dispenser has stock again. */
  readyAt: Record<string, number>;
  visited: boolean;
}

export type BodyTag =
  | { kind: 'player' }
  | { kind: 'item'; item: string }
  | { kind: 'plank' }
  | { kind: 'anchor' }
  | { kind: 'trampoline' }
  | { kind: 'balloon' }
  | { kind: 'cursor' };

export const tagOf = (body: Body) => body.data as BodyTag | undefined;

export const GROUP_BRIDGE = 7;
export const GROUP_BALLOON = 9;

export interface ActiveZone {
  def: ZoneDef;
  world: PhysicsWorld;
  /** Extra static scenery bodies owned by the zone (bridge, trampolines). */
  scenery: Body[];
}

export function createZoneStates(): Record<ZoneId, ZoneState> {
  return Object.fromEntries(
    ZONE_ORDER.map((id) => [
      id,
      {
        id,
        items: ZONES[id].spawns.map((spawn) => ({ ...spawn })),
        chaos: 0,
        readyAt: {},
        visited: false,
      },
    ]),
  ) as Record<ZoneId, ZoneState>;
}

export function itemBody(item: string, x: number, y: number) {
  const def = ITEMS[item];
  const box = item === 'balsa' || item === 'ladrillo' || item === 'lastre' || item === 'corcho';
  const shape = box ? 'box' : 'circle';
  const size =
    item === 'balsa'
      ? { hw: 12, hh: 4 }
      : box
        ? { hw: def.radius, hh: def.radius }
        : { r: def.radius };
  return createBody({
    shape,
    x,
    y,
    ...size,
    density: def.density,
    restitution: def.restitution,
    friction: item === 'balsa' ? 0.9 : 0.6,
    lift: def.lift,
    drag: def.lift > 0 ? 0.8 : 0.05,
    data: { kind: 'item', item } satisfies BodyTag,
  });
}

/** Ground height (top of the lowest solid mass) used by abstract NPC walking. */
const groundCache = new Map<ZoneId, number[]>();
export function groundAt(zone: ZoneId, x: number) {
  let columns = groundCache.get(zone);
  if (!columns) {
    const grid = buildTiles(ZONES[zone], new Set());
    columns = [];
    for (let cx = 0; cx < COLS; cx++) {
      let row = ROWS - 1;
      while (row > 0 && grid.cells[row * COLS + cx] !== TILE_EMPTY) row--;
      columns.push((row + 1) * TILE);
    }
    groundCache.set(zone, columns);
  }
  return columns[clamp(Math.floor(x / TILE), 0, COLS - 1)];
}

export class ZoneManager {
  states = createZoneStates();
  active: ActiveZone | null = null;
  flags: Set<string>;
  /** Water level offset in px (rain raises the creek). */
  waterRise = 0;
  windBoost = 1;

  constructor(flags: Set<string>) {
    this.flags = flags;
  }

  /** Builds the physics world for one zone; every other zone stays abstract. */
  activate(id: ZoneId) {
    if (this.active) this.deactivate();
    const def = ZONES[id];
    const world = new PhysicsWorld(buildTiles(def, this.flags));
    world.water = def.water.map((region) => ({
      ...region,
      y: region.y - this.waterRise,
      h: region.h + this.waterRise,
      current: region.current * (this.waterRise > 0 ? 1.35 : 1),
    }));
    world.wind = def.wind.map((region) => ({
      ...region,
      fx: region.fx * this.windBoost,
      fy: region.fy * this.windBoost,
    }));
    const state = this.states[id];
    state.visited = true;
    for (const loose of state.items) world.add(itemBody(loose.item, loose.x, loose.y));
    this.active = { def, world, scenery: [] };
    this.buildScenery();
    return this.active;
  }

  deactivate() {
    if (!this.active) return;
    const state = this.states[this.active.def.id];
    state.items = this.active.world.bodies
      .filter((body) => tagOf(body)?.kind === 'item')
      .map((body) => ({ item: (tagOf(body) as { item: string }).item, x: body.x, y: body.y }));
    this.active = null;
  }

  /** Rebuild tiles after a flag change (ladders, ropes) without losing bodies. */
  refreshTiles() {
    if (!this.active) return;
    this.active.world.tiles = buildTiles(this.active.def, this.flags);
    for (const body of this.active.world.bodies) body.sleeping = false;
    for (const body of this.active.scenery) this.active.world.remove(body);
    this.active.scenery = [];
    this.buildScenery();
  }

  private buildScenery() {
    const active = this.active!;
    const { world, def } = active;
    const add = (body: Body) => {
      world.add(body);
      active.scenery.push(body);
      return body;
    };
    if (def.id === 'arroyo' && this.flags.has('bridge')) {
      // Rope bridge: a chain of planks hanging between two posts (distance constraints).
      const left = add(
        createBody({
          shape: 'box',
          x: 100,
          y: 138,
          hw: 2,
          hh: 2,
          isStatic: true,
          data: { kind: 'anchor' },
        }),
      );
      const right = add(
        createBody({
          shape: 'box',
          x: 220,
          y: 138,
          hw: 2,
          hh: 2,
          isStatic: true,
          data: { kind: 'anchor' },
        }),
      );
      const count = 12;
      const strong = this.flags.has('bridgeStrong');
      let previous = left;
      for (let i = 0; i < count; i++) {
        const plank = add(
          // Round planks: a box player slides over the sag instead of snagging on steps.
          createBody({
            x: 104 + (i + 0.5) * (112 / count),
            y: 133,
            r: 5,
            mass: 1.4,
            friction: 0.9,
            group: GROUP_BRIDGE,
            noSleep: false,
            data: { kind: 'plank' },
          }),
        );
        world.addConstraint(distance(previous, plank, { stiffness: strong ? 1 : 0.9 }));
        previous = plank;
      }
      world.addConstraint(distance(previous, right, { stiffness: strong ? 1 : 0.9 }));
    }
    for (const station of def.stations)
      if (station.kind === 'frame' && this.flags.has('tramp_' + station.id))
        add(
          createBody({
            shape: 'box',
            x: station.x,
            y: station.y + 1,
            hw: 9,
            hh: 1,
            isStatic: true,
            restitution: 0.9,
            data: { kind: 'trampoline' },
          }),
        );
  }

  stationReady(station: Station, hour: number) {
    const state = this.states[this.active!.def.id];
    return (state.readyAt[station.id] ?? 0) <= hour;
  }

  useDispenser(station: Station, hour: number, hoursPerSecond: number) {
    const state = this.states[this.active!.def.id];
    state.readyAt[station.id] = hour + (station.cooldown ?? 5) * hoursPerSecond;
  }

  /**
   * Cheap simulation for every zone, active or not: chaos relaxes towards a
   * baseline that depends on the hour and on world flags.
   */
  tickAbstract(dtHours: number, hour: number) {
    for (const id of ZONE_ORDER) {
      const state = this.states[id];
      let baseline = 0;
      if (id === 'plaza') {
        const busy = (hour >= 11 && hour < 13.5) || (hour >= 17 && hour < 19);
        if (busy) baseline += this.flags.has('music') ? 0.5 : 2.5;
        if (!this.flags.has('rosaChipas') && hour >= 12) baseline += 0.8;
      }
      if (id === 'arroyo' && this.waterRise > 0) baseline += 1.5;
      if (id === 'colina' && hour >= 15) baseline += this.flags.has('titoRope') ? 0.5 : 1.2;
      if (id === 'taller' && this.flags.has('michiStole') && !this.flags.has('catFriend'))
        baseline += 1;
      const rate = state.chaos > baseline ? 0.35 : 0.6;
      state.chaos += clamp(baseline - state.chaos, -rate * dtHours, rate * dtHours);
    }
  }

  bump(id: ZoneId, amount: number) {
    this.states[id].chaos = clamp(this.states[id].chaos + amount, 0, 6);
  }

  chaosMap() {
    return Object.fromEntries(ZONE_ORDER.map((id) => [id, this.states[id].chaos])) as Record<
      ZoneId,
      number
    >;
  }
}
