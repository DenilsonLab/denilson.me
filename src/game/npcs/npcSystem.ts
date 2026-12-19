import { ITEMS } from '../alchemy/items.ts';
import { clamp } from '../engine/rng.ts';
import { VIEW_W, ZONE_ORDER, type ZoneId } from '../world/zones.ts';
import { CAST, type NpcDef, type RoutineStop } from './cast.ts';

export type MemoryKind = 'talk' | 'gift' | 'favour' | 'buy' | 'sell' | 'chaos' | 'theft' | 'ride';
export interface Memory {
  hour: number;
  kind: MemoryKind;
  item?: string;
  delta: number;
}

export interface NpcState {
  id: string;
  def: NpcDef;
  zone: ZoneId;
  x: number;
  y: number;
  targetZone: ZoneId;
  targetX: number;
  targetY?: number;
  /** Relationship 0–100. */
  rel: number;
  satisfied: boolean;
  memory: Memory[];
  lastTalkHour: number;
  facing: 1 | -1;
  walking: boolean;
  /** Abstract travel progress between zones (game hours). */
  hopTimer: number;
  /** Items Michi took from the player. */
  stash: string[];
}

export const WALK_SPEED = 22;
const HOP_HOURS = 0.08;
export const FRIEND_REL = 40;

export const tierOf = (rel: number) => (rel < 35 ? 0 : rel < 70 ? 1 : 2);

/** Price formula: base × (1.4 − rel/100) × (1 + 0.3 × zoneChaos), at least 1 button. */
export function priceFor(base: number, rel: number, chaos: number) {
  return Math.max(1, Math.round(base * (1.4 - rel / 100) * (1 + chaos * 0.3)));
}

export function stopAt(routine: readonly RoutineStop[], hour: number) {
  let current = routine[0];
  for (const stop of routine) if (hour >= stop.hour) current = stop;
  return current;
}

const initialRel: Record<string, number> = { aurelio: 40, michi: 15 };

export function createNpcs(): NpcState[] {
  return CAST.map((def) => {
    const stop = def.routine[0];
    return {
      id: def.id,
      def,
      zone: stop.zone,
      x: stop.x,
      y: stop.y ?? 0,
      targetZone: stop.zone,
      targetX: stop.x,
      targetY: stop.y,
      rel: initialRel[def.id] ?? 30,
      satisfied: false,
      memory: [],
      lastTalkHour: -1,
      facing: -1,
      walking: false,
      hopTimer: 0,
      stash: [],
    };
  });
}

export type GroundFn = (zone: ZoneId, x: number) => number;

export class NpcSystem {
  npcs: NpcState[];
  constructor(npcs = createNpcs()) {
    this.npcs = npcs;
  }

  get(id: string) {
    const npc = this.npcs.find((item) => item.id === id);
    if (!npc) throw new Error('Unknown NPC ' + id);
    return npc;
  }

  /** Decides where each NPC wants to be. Friends gather at the hill from 18:00. */
  plan(hour: number) {
    let gatherIndex = 0;
    for (const npc of this.npcs) {
      let stop: RoutineStop = stopAt(npc.def.routine, hour);
      if (hour >= 18 && npc.rel >= FRIEND_REL) {
        stop = { hour: 18, zone: 'colina', x: 120 + gatherIndex * 20, y: 104 };
        gatherIndex++;
      }
      npc.targetZone = stop.zone;
      npc.targetX = stop.x;
      npc.targetY = stop.y;
    }
  }

  /**
   * NPCs in the active zone walk in pixel space; the rest advance abstractly
   * one zone per HOP_HOURS, which costs nothing.
   */
  update(dt: number, hoursPerSecond: number, active: ZoneId, ground: GroundFn) {
    for (const npc of this.npcs) {
      const here = ZONE_ORDER.indexOf(npc.zone);
      const there = ZONE_ORDER.indexOf(npc.targetZone);
      if (npc.zone === active) {
        const goalX = here === there ? npc.targetX : there > here ? VIEW_W + 6 : -6;
        const dx = goalX - npc.x;
        npc.walking = Math.abs(dx) > 1;
        if (npc.walking) {
          npc.facing = dx > 0 ? 1 : -1;
          npc.x += Math.sign(dx) * Math.min(Math.abs(dx), WALK_SPEED * dt);
        }
        const atTarget = here === there && !npc.walking;
        npc.y = atTarget && npc.targetY !== undefined ? npc.targetY : ground(npc.zone, npc.x);
        if (npc.x < -4 || npc.x > VIEW_W + 4) {
          const next = ZONE_ORDER[here + Math.sign(there - here)];
          npc.zone = next;
          npc.x = there > here ? 2 : VIEW_W - 2;
          npc.y = ground(next, npc.x);
        }
        continue;
      }
      npc.walking = false;
      if (here === there) {
        npc.x = npc.targetX;
        npc.y = npc.targetY ?? ground(npc.zone, npc.x);
        continue;
      }
      npc.hopTimer += dt * hoursPerSecond;
      if (npc.hopTimer < HOP_HOURS) continue;
      npc.hopTimer = 0;
      const next = ZONE_ORDER[here + Math.sign(there - here)];
      npc.zone = next;
      // Arriving into the player's zone: appear at the edge and walk in.
      if (next === active) npc.x = there > here ? 2 : VIEW_W - 2;
      else npc.x = next === npc.targetZone ? npc.targetX : VIEW_W / 2;
      npc.y = ground(next, npc.x);
    }
  }

  remember(npc: NpcState, memory: Memory) {
    npc.memory.push(memory);
    if (npc.memory.length > 24) npc.memory.shift();
    npc.rel = clamp(npc.rel + memory.delta, 0, 100);
  }

  talk(npc: NpcState, hour: number) {
    const fresh = Math.floor(hour) !== npc.lastTalkHour;
    npc.lastTalkHour = Math.floor(hour);
    if (fresh) this.remember(npc, { hour, kind: 'talk', delta: 3 });
    return fresh;
  }

  /** Scores a gift: needs first, then liked/disliked elemental tags. */
  giftValue(npc: NpcState, item: string) {
    const index = npc.def.needs.indexOf(item);
    if (index === 0) return { delta: 30, need: true };
    if (index > 0) return { delta: 22, need: true };
    const tags = ITEMS[item]?.tags ?? {};
    let delta = 2;
    for (const tag of npc.def.likes) if (tags[tag]) delta += 6;
    for (const tag of npc.def.dislikes) if (tags[tag]) delta -= 6;
    return { delta: clamp(delta, -8, 14), need: false };
  }

  gift(npc: NpcState, item: string, hour: number) {
    const { delta, need } = this.giftValue(npc, item);
    const firstFavour = need && !npc.satisfied;
    if (need) npc.satisfied = true;
    this.remember(npc, { hour, kind: firstFavour ? 'favour' : 'gift', item, delta });
    return { delta, need, firstFavour };
  }

  witness(zone: ZoneId, hour: number, delta = -4) {
    for (const npc of this.npcs)
      if (npc.zone === zone) this.remember(npc, { hour, kind: 'chaos', delta });
  }

  friends() {
    return this.npcs.filter((npc) => npc.rel >= FRIEND_REL);
  }
}
