import { assemble, fitsSlot, type Artifact, type Parts, type SlotId } from '../alchemy/artifact.ts';
import { ITEMS } from '../alchemy/items.ts';
import { mix, recipeKey, recipeList, type MixMethod } from '../alchemy/mixer.ts';
import { Input } from '../engine/input.ts';
import { clamp } from '../engine/rng.ts';
import { createBody, wake, type Body } from '../physics/body.ts';
import { distance, type DistanceConstraint } from '../physics/constraints.ts';
import { TILE_EMPTY, TILE_SOLID } from '../physics/world.ts';
import { fill, tr, tx, UI, type Lang, type Text } from '../narrative/i18n.ts';
import {
  assembleEpilogue,
  chaosTier,
  type Decision,
  type Epilogue,
  type StyleScores,
} from '../narrative/endings.ts';
import { NpcSystem, priceFor, tierOf, FRIEND_REL, type NpcState } from '../npcs/npcSystem.ts';
import { VIEW_H, VIEW_W, ZONE_ORDER, ZONES, type Station, type ZoneId } from '../world/zones.ts';
import { groundAt, itemBody, tagOf, ZoneManager, type ActiveZone } from '../world/zoneManager.ts';
import {
  balloonCenter,
  createBalloon,
  releaseBalloon,
  removeBalloon,
  type Balloon,
} from './balloon.ts';
import { PlayerController } from './player.ts';

export const DAY_START = 8;
export const DAY_END = 20;
export const SHOW_HOUR = 19;
export const EARLY_HOUR = 16;
/** Without the favour, Aurelio lends the cart only to close friends. */
const CART_REL = 70;
/** 12 game hours in 15 real minutes: one game hour lasts 75 seconds. */
export const REAL_SECONDS = 15 * 60;
export const HOURS_PER_SECOND = (DAY_END - DAY_START) / REAL_SECONDS;
export const MAX_STACKS = 8;
const STEP = 1 / 120;
const INTERACT_RANGE = 16;
const DRAG_RANGE = 96;
const SHINY = [
  'farol_suave',
  'farol',
  'chispa',
  'boton_doble',
  'cristal_azucar',
  'eco_frasco',
  'confeti',
  'frasco',
  'sal',
];

export interface Stack {
  item: string;
  count: number;
}

export type Modal =
  | { type: 'intro' }
  | { type: 'dialog'; npc: string; line: string }
  | { type: 'mixer'; table: boolean; last?: { result: string; method: MixMethod; fresh: boolean } }
  | { type: 'bench' }
  | { type: 'present' }
  | { type: 'ending'; epilogue: Epilogue }
  | { type: 'pause' };

export interface Toast {
  id: number;
  text: string;
  until: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  color: string;
}

export type ArtifactState = 'none' | 'packed' | 'inflated' | 'launched';

export interface Interactable {
  kind: 'npc' | 'station' | 'item';
  label: string;
  npc?: NpcState;
  station?: Station;
  body?: Body;
}

export interface DialogAction {
  id: string;
  label: string;
  enabled: boolean;
}

export interface GameOptions {
  lang: Lang;
  reducedMotion?: boolean;
  onChange?: () => void;
}

export class Game {
  readonly lang: Lang;
  readonly reducedMotion: boolean;
  readonly input = new Input();
  hour = DAY_START;
  time = 0;
  flags = new Set<string>();
  zones: ZoneManager;
  npcs = new NpcSystem();
  player: PlayerController;
  zone: ZoneId = 'taller';
  inventory: Stack[] = [];
  selected = 0;
  buttons = 12;
  artifact: Artifact | null = null;
  artifactState: ArtifactState = 'none';
  balloon: Balloon | null = null;
  decisions: Decision[] = [];
  style: StyleScores = { ingenuity: 0, community: 0, improvisation: 0 };
  discovered = new Set<string>();
  toasts: Toast[] = [];
  particles: Particle[] = [];
  modal: Modal | null = { type: 'intro' };
  debug = false;
  /** Measured by the renderer, shown in debug mode. */
  fps = 0;
  presentedAt: number | null = null;
  ended = false;
  /** Distinct ending codes stored on this device. */
  endingsFound = 0;
  ride: { fromX: number; toX: number; t: number; duration: number; y: number } | null = null;
  launch: { t: number; released: boolean } | null = null;
  drag: { body: Body; cursor: Body; constraint: DistanceConstraint } | null = null;
  rain = 0;
  prompt: Interactable | null = null;
  private toastId = 0;
  private firedEvents = new Set<string>();
  private lastSplash = -10;
  private lastImpact = -10;
  private lastWitness = -10;
  private onChange?: () => void;
  private wasSubmerged = 0;
  /** Jump presses are read once per frame and consumed by the next fixed step. */
  private jumpQueued = false;

  constructor(options: GameOptions) {
    this.lang = options.lang;
    this.reducedMotion = options.reducedMotion ?? false;
    this.onChange = options.onChange;
    this.zones = new ZoneManager(this.flags);
    const [x, y] = [56, groundAt('taller', 56)];
    this.player = new PlayerController(x, y);
    this.enterZone('taller', x);
  }

  // ───────────────────────── helpers ─────────────────────────
  t(text: Text) {
    return tr(text, this.lang);
  }

  itemName(item: string) {
    return ITEMS[item] ? this.t(ITEMS[item].name) : item;
  }

  get active(): ActiveZone {
    return this.zones.active!;
  }

  get world() {
    return this.zones.active!.world;
  }

  // Tiny external store for React (useSyncExternalStore): emit() marks the
  // state dirty and the render loop flushes it at most once per frame.
  private listeners = new Set<() => void>();
  private dirty = true;
  version = 0;
  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };
  getVersion = () => this.version;

  emit() {
    this.dirty = true;
    this.onChange?.();
  }

  flush(force = false) {
    if (!this.dirty && !force) return;
    this.dirty = false;
    this.version++;
    for (const listener of this.listeners) listener();
  }

  say(text: Text | string, values: Record<string, string | number> = {}, seconds = 3.2) {
    const message = fill(typeof text === 'string' ? text : this.t(text), values);
    this.toasts = [
      ...this.toasts.slice(-2),
      { id: ++this.toastId, text: message, until: this.time + seconds },
    ];
    this.emit();
  }

  decide(key: string, weight: number, extra: Partial<Decision> = {}) {
    if (this.decisions.some((decision) => decision.key === key && decision.npc === extra.npc))
      return;
    this.decisions.push({ key, weight, hour: this.hour, ...extra });
  }

  // ───────────────────────── inventory ─────────────────────────
  count(item: string) {
    return this.inventory.find((stack) => stack.item === item)?.count ?? 0;
  }

  canCarry(item: string) {
    return this.inventory.length < MAX_STACKS || this.count(item) > 0;
  }

  addItem(item: string, amount = 1) {
    const stack = this.inventory.find((entry) => entry.item === item);
    if (stack) stack.count += amount;
    else if (this.inventory.length < MAX_STACKS) this.inventory.push({ item, count: amount });
    else {
      // Full bag: the item lands at the player's feet instead.
      this.world.add(itemBody(item, this.player.body.x, this.player.body.y - 6));
      this.say(
        tx('Mochila llena: {item} quedó en el suelo.', 'Bag full: {item} dropped to the ground.'),
        { item: this.itemName(item) },
      );
      return false;
    }
    this.emit();
    return true;
  }

  removeItem(item: string, amount = 1) {
    const stack = this.inventory.find((entry) => entry.item === item);
    if (!stack || stack.count < amount) return false;
    stack.count -= amount;
    if (stack.count === 0) {
      this.inventory = this.inventory.filter((entry) => entry !== stack);
      this.selected = clamp(this.selected, 0, Math.max(0, this.inventory.length - 1));
    }
    this.emit();
    return true;
  }

  selectedItem() {
    return this.inventory[this.selected]?.item ?? null;
  }

  select(index: number) {
    if (index >= 0 && index < this.inventory.length) this.selected = index;
    this.emit();
  }

  // ───────────────────────── zones ─────────────────────────
  enterZone(id: ZoneId, x: number) {
    this.releaseDrag();
    this.ride = null;
    if (this.balloon && this.zones.active) {
      removeBalloon(this.world, this.balloon);
      this.balloon = null;
    }
    this.zone = id;
    const active = this.zones.activate(id);
    const feet = groundAt(id, x);
    this.player.place(x, feet);
    active.world.add(this.player.body);
    if (this.artifactState === 'inflated' && id === 'colina') this.spawnBalloon();
    this.emit();
  }

  private spawnBalloon() {
    const pad = ZONES.colina.stations.find((station) => station.kind === 'pad')!;
    this.balloon = createBalloon(this.world, pad.x, pad.y, this.artifact!);
  }

  private checkExits() {
    const body = this.player.body;
    const index = ZONE_ORDER.indexOf(this.zone);
    if (
      body.x - body.hw <= 8 &&
      body.vx <= 1 &&
      index > 0 &&
      this.input.isDown('ArrowLeft', 'KeyA')
    ) {
      this.enterZone(ZONE_ORDER[index - 1], VIEW_W - 16);
    } else if (
      body.x + body.hw >= VIEW_W - 8 &&
      body.vx >= -1 &&
      index < ZONE_ORDER.length - 1 &&
      this.input.isDown('ArrowRight', 'KeyD')
    ) {
      this.enterZone(ZONE_ORDER[index + 1], 16);
    }
  }

  // ───────────────────────── time & events ─────────────────────────
  get clockText() {
    const minutes = Math.floor((this.hour % 1) * 60);
    return (
      String(Math.floor(this.hour)).padStart(2, '0') +
      ':' +
      String(minutes - (minutes % 5)).padStart(2, '0')
    );
  }

  private fire(id: string, at: number, run: () => void) {
    if (this.hour >= at && !this.firedEvents.has(id)) {
      this.firedEvents.add(id);
      run();
    }
  }

  private events() {
    this.fire('theft', 10, () => this.michiTheft());
    this.fire('rain', 13, () => {
      this.rain = 1;
      this.zones.waterRise = 10;
      this.say(
        tx(
          'Empieza una llovizna: el arroyo crece y corre más fuerte.',
          'A drizzle starts: the creek rises and runs faster.',
        ),
        {},
        4,
      );
      if (this.zone === 'arroyo') this.refreshWater();
    });
    this.fire('rainEnd', 15, () => {
      this.rain = 0;
      this.zones.waterRise = 0;
      this.zones.windBoost = 1.7;
      this.say(
        tx(
          'Paró la lluvia. En la colina se levanta viento.',
          'The rain stops. Wind picks up on the hill.',
        ),
        {},
        4,
      );
      if (this.zone === 'arroyo' || this.zone === 'colina') this.refreshWater();
    });
    this.fire('stairs', EARLY_HOUR, () => {
      this.flags.add('stairs');
      this.zones.refreshTiles();
      this.say(
        tx(
          'Don Aurelio armó la escalera del escenario en la colina. Ya se puede presentar.',
          'Don Aurelio set up the stage stairs on the hill. Presentations are open.',
        ),
        {},
        4.5,
      );
    });
    this.fire('gather', 18, () =>
      this.say(
        tx(
          'Tus amistades caminan hacia la colina para la exhibición.',
          'Your friends are walking up the hill for the show.',
        ),
        {},
        4,
      ),
    );
    this.fire('show', SHOW_HOUR, () => this.startShow());
    this.fire('end', DAY_END, () => this.finish());
  }

  private refreshWater() {
    const world = this.world;
    const def = this.active.def;
    world.water = def.water.map((region) => ({
      ...region,
      y: region.y - this.zones.waterRise,
      h: region.h + this.zones.waterRise,
      current: region.current * (this.zones.waterRise > 0 ? 1.35 : 1),
    }));
    world.wind = def.wind.map((region) => ({
      ...region,
      fx: region.fx * this.zones.windBoost,
      fy: region.fy * this.zones.windBoost,
    }));
    for (const body of world.bodies) wake(body);
  }

  private michiTheft() {
    const michi = this.npcs.get('michi');
    const shiny = SHINY.find((item) => this.count(item) > 0);
    if (shiny) {
      this.removeItem(shiny);
      michi.stash.push(shiny);
      this.say(
        tx('¡Michi pasó corriendo y se llevó tu {item}!', 'Michi dashed by and took your {item}!'),
        { item: this.itemName(shiny) },
        4.5,
      );
    } else {
      const taller = this.zones.states.taller;
      const index = taller.items.findIndex((loose) => SHINY.includes(loose.item));
      if (index < 0 || this.zone === 'taller') return;
      michi.stash.push(taller.items[index].item);
      taller.items.splice(index, 1);
      this.say(
        tx('Se escuchó un “¡miau!” desde el taller…', 'A “meow!” echoed from the workshop…'),
        {},
        4,
      );
    }
    this.flags.add('michiStole');
    this.zones.bump('plaza', 1);
    this.decide('theft', 3, { item: michi.stash[0] });
    this.style.improvisation += 1;
  }

  // ───────────────────────── frame (one-shot input) ─────────────────────────
  frame() {
    const input = this.input;
    if (input.wasPressed('F3', 'Backquote')) this.toggleDebug();
    if (this.modal || this.ride || this.launch || this.ended) {
      input.endFrame();
      return;
    }
    if (input.wasPressed('ArrowUp', 'KeyW', 'Space')) this.jumpQueued = true;
    for (let digit = 1; digit <= 8; digit++)
      if (input.wasPressed('Digit' + digit)) this.select(digit - 1);
    if (input.wasPressed('KeyE')) this.interact();
    if (input.wasPressed('KeyQ')) this.pickNearest();
    if (input.wasPressed('KeyG')) this.dropSelected(false);
    if (input.wasPressed('KeyF')) this.dropSelected(true);
    if (input.wasPressed('KeyB')) this.openRecipeBook();
    this.pointerDrag();
    input.endFrame();
  }

  openRecipeBook() {
    // B opens the recipe book (mixer view without mixing) anywhere.
    this.modal = { type: 'mixer', table: false };
    this.emit();
  }

  // ───────────────────────── simulation step ─────────────────────────
  update(dt: number) {
    this.time += dt;
    this.toasts = this.toasts.filter((toast) => toast.until > this.time);
    this.updateParticles(dt);
    if (this.modal || this.ended) return;
    this.hour = Math.min(DAY_END, this.hour + dt * HOURS_PER_SECOND);
    this.events();
    if (this.modal || this.ended) return;

    const input = this.input;
    const body = this.player.body;
    if (this.ride) this.updateRide(dt);
    else if (!this.launch)
      this.player.update(
        dt,
        {
          left: input.isDown('ArrowLeft', 'KeyA'),
          right: input.isDown('ArrowRight', 'KeyD'),
          jumpHeld: input.isDown('ArrowUp', 'KeyW', 'Space'),
          jumpPressed: this.jumpQueued,
        },
        this.world.gravity,
      );
    this.jumpQueued = false;
    if (!this.ride && !this.launch)
      this.stepUp(
        input.isDown('ArrowRight', 'KeyD') ? 1 : input.isDown('ArrowLeft', 'KeyA') ? -1 : 0,
      );
    if (this.drag) {
      this.drag.cursor.x = this.input.pointer.x;
      this.drag.cursor.y = this.input.pointer.y;
      if (Math.hypot(this.drag.body.x - body.x, this.drag.body.y - body.y) > DRAG_RANGE * 1.4)
        this.releaseDrag();
    }
    this.world.step(dt);
    this.afterStep();
    if (!this.ride && !this.launch) this.checkExits();
    this.npcs.plan(this.hour);
    this.npcs.update(dt, HOURS_PER_SECOND, this.zone, groundAt);
    this.zones.tickAbstract(dt * HOURS_PER_SECOND, this.hour);
    if (this.launch) this.updateLaunch(dt);
    this.prompt = this.findInteractable();
  }

  /** Climbs ledges up to 5 px (bridge ends, bank lips) instead of snagging on them. */
  private stepUp(direction: number) {
    const body = this.player.body;
    if (!direction || !body.grounded) return;
    const world = this.world;
    const size = world.tiles.size;
    const feet = body.y + body.hh;
    const cx = Math.floor((body.x + direction * (body.hw + 1)) / size);
    const cy = Math.floor((feet - 0.5) / size);
    if (world.tileAt(cx, cy) !== TILE_SOLID) return;
    const lift = feet - cy * size;
    if (
      lift > 5 ||
      world.tileAt(cx, cy - 1) !== TILE_EMPTY ||
      world.tileAt(cx, cy - 2) !== TILE_EMPTY
    )
      return;
    body.y -= lift + 0.2;
    body.x += direction * 0.5;
  }

  private afterStep() {
    const body = this.player.body;
    for (const contact of this.world.contacts) {
      const other = contact.a === body ? contact.b : contact.b === body ? contact.a : null;
      if (!other) continue;
      const tag = tagOf(other);
      const ny = contact.a === body ? contact.ny : -contact.ny;
      if (tag?.kind === 'trampoline' && ny < -0.6) {
        body.vy = -340;
        this.player.boosted = true;
        this.burst(body.x, body.y + 6, '#b9a8ff', 6);
      }
      if (tag?.kind === 'item' && tag.item === 'balsa' && ny < -0.6 && other.submerged > 0) {
        if (!this.decisions.some((decision) => decision.key === 'raft')) {
          this.decide('raft', 5);
          this.style.ingenuity += 3;
          this.say(
            tx(
              '¡La balsita aguanta! Equilibrio de Arquímedes.',
              'The little raft holds! Archimedes approves.',
            ),
          );
        }
      }
    }
    // Splash: entering water is a comedic moment that stirs the zone.
    if (body.submerged > 0.5 && this.wasSubmerged <= 0.5 && this.time - this.lastSplash > 2) {
      this.lastSplash = this.time;
      this.burst(body.x, body.y, '#bfe3ff', this.reducedMotion ? 6 : 16);
      this.zones.bump(this.zone, 0.6);
      this.decide('splash', 2);
      this.style.improvisation += 1;
      this.say(
        tx(
          '¡Splash! La corriente te devuelve a la orilla.',
          'Splash! The current carries you back to the bank.',
        ),
      );
    }
    this.wasSubmerged = body.submerged;
    for (const other of this.world.bodies) {
      if (
        other.impact > 260 &&
        tagOf(other)?.kind === 'item' &&
        this.time - this.lastImpact > 0.5
      ) {
        this.lastImpact = this.time;
        this.zones.bump(this.zone, 0.15);
        this.burst(other.x, other.y, '#ffffff', 4);
        this.witnessMess(other.x, other.y);
      }
    }
  }

  /** NPCs close to a crash remember it (at most once every 8 s, so a pile-up is one memory). */
  private witnessMess(x: number, y: number) {
    if (this.time - this.lastWitness < 8) return;
    let seen = false;
    for (const npc of this.npcs.npcs)
      if (npc.zone === this.zone && Math.abs(npc.x - x) < 64 && Math.abs(npc.y - y) < 48) {
        this.npcs.remember(npc, { hour: this.hour, kind: 'chaos', delta: -3 });
        seen = true;
      }
    if (!seen) return;
    this.lastWitness = this.time;
    this.say(tx('Alguien vio ese golpe…', 'Someone saw that crash…'));
  }

  private updateParticles(dt: number) {
    for (const particle of this.particles) {
      particle.life -= dt;
      particle.vy += 300 * dt;
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
    }
    this.particles = this.particles.filter((particle) => particle.life > 0);
  }

  burst(x: number, y: number, color: string, count: number) {
    for (let i = 0; i < count; i++) {
      const angle = Math.PI + (i / count) * Math.PI;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * (30 + (i % 3) * 20),
        vy: Math.sin(angle) * (60 + (i % 4) * 15),
        life: 0.5 + (i % 3) * 0.15,
        color,
      });
    }
  }

  // ───────────────────────── mouse drag (spring) ─────────────────────────
  private pointerDrag() {
    const pointer = this.input.pointer;
    if (pointer.pressed && !this.drag) {
      const body = this.player.body;
      const target = this.world.pick(pointer.x, pointer.y).find((candidate) => {
        const kind = tagOf(candidate)?.kind;
        return kind === 'item' || kind === 'balloon';
      });
      if (target && Math.hypot(target.x - body.x, target.y - body.y) <= DRAG_RANGE) {
        wake(target);
        target.noSleep = true;
        const cursor = createBody({ x: pointer.x, y: pointer.y, r: 1, isStatic: true });
        const constraint = distance(cursor, target, { rest: 0, stiffness: 0.22 });
        this.world.addConstraint(constraint);
        this.drag = { body: target, cursor, constraint };
      }
    }
    if (pointer.released) this.releaseDrag();
  }

  releaseDrag() {
    if (!this.drag) return;
    if (tagOf(this.drag.body)?.kind !== 'balloon') this.drag.body.noSleep = false;
    this.zones.active?.world.removeConstraint(this.drag.constraint);
    this.drag = null;
  }

  // ───────────────────────── interaction ─────────────────────────
  private stationLabel(station: Station) {
    const names = UI.stations as Record<string, Text>;
    return this.t(
      names[station.id] ?? names[station.id.split('_')[0]] ?? tx(station.id, station.id),
    );
  }

  findInteractable(): Interactable | null {
    const body = this.player.body;
    const feet = body.y + body.hh;
    let best: Interactable | null = null;
    let bestDistance = Infinity;
    const consider = (candidate: Interactable, distanceTo: number) => {
      if (distanceTo < bestDistance) {
        best = candidate;
        bestDistance = distanceTo;
      }
    };
    for (const npc of this.npcs.npcs) {
      if (npc.zone !== this.zone) continue;
      const dx = Math.abs(npc.x - body.x);
      const dy = Math.abs(npc.y - feet);
      // Mara hears a shout from the other bank.
      const range = npc.id === 'mara' && this.zone === 'arroyo' ? 220 : INTERACT_RANGE + 4;
      if (dx <= range && dy <= 26)
        consider(
          { kind: 'npc', npc, label: fill(this.t(UI.verbs.talk), { name: npc.def.name }) },
          dx - 2,
        );
    }
    for (const station of this.active.def.stations) {
      const dx = Math.abs(station.x - body.x);
      if (dx > station.w / 2 + 8 || Math.abs(station.y - feet) > 30) continue;
      const label =
        station.kind === 'dispenser' && station.gives
          ? fill(this.t(UI.verbs.take), {
              item: this.itemName(station.gives),
              name: this.stationLabel(station),
            })
          : fill(this.t(UI.verbs.use), { name: this.stationLabel(station) });
      consider({ kind: 'station', station, label }, dx);
    }
    for (const other of this.world.bodies) {
      const tag = tagOf(other);
      if (tag?.kind !== 'item') continue;
      const d = Math.hypot(other.x - body.x, other.y - body.y);
      if (d <= INTERACT_RANGE)
        consider(
          {
            kind: 'item',
            body: other,
            label: fill(this.t(UI.verbs.pick), { name: this.itemName(tag.item) }),
          },
          d - 4,
        );
    }
    return best;
  }

  interact() {
    const target = this.findInteractable();
    if (!target) return;
    if (target.kind === 'npc') this.openDialog(target.npc!);
    else if (target.kind === 'station') this.useStation(target.station!);
    else this.pickBody(target.body!);
  }

  pickNearest() {
    let nearest: Body | null = null;
    let best = INTERACT_RANGE;
    const body = this.player.body;
    for (const other of this.world.bodies) {
      if (tagOf(other)?.kind !== 'item') continue;
      const d = Math.hypot(other.x - body.x, other.y - body.y);
      if (d <= best) {
        best = d;
        nearest = other;
      }
    }
    if (nearest) this.pickBody(nearest);
  }

  private pickBody(target: Body) {
    const tag = tagOf(target);
    if (tag?.kind !== 'item') return;
    if (this.drag?.body === target) this.releaseDrag();
    if (this.inventory.length >= MAX_STACKS && !this.count(tag.item)) {
      this.say(tx('La mochila está llena.', 'Your bag is full.'));
      return;
    }
    this.world.remove(target);
    this.addItem(tag.item);
    this.burst(target.x, target.y, ITEMS[tag.item].colors[1], 4);
  }

  dropSelected(toss: boolean) {
    const item = this.selectedItem();
    if (!item) return;
    this.removeItem(item);
    const body = this.player.body;
    const facing = this.player.facing;
    const dropped = this.world.add(itemBody(item, body.x + facing * 9, body.y - 3));
    dropped.vx = body.vx + facing * (toss ? 150 : 25);
    dropped.vy = toss ? -150 : -20;
  }

  private useStation(station: Station) {
    switch (station.kind) {
      case 'dispenser': {
        if (!this.zones.stationReady(station, this.hour)) {
          this.say(tx('{name} se está recargando.', '{name} is refilling.'), {
            name: this.stationLabel(station),
          });
          return;
        }
        if (this.addItem(station.gives!)) {
          this.zones.useDispenser(station, this.hour, HOURS_PER_SECOND);
          this.say(tx('+1 {item}', '+1 {item}'), { item: this.itemName(station.gives!) }, 1.6);
        }
        return;
      }
      case 'mixer':
        this.modal = { type: 'mixer', table: true };
        this.emit();
        return;
      case 'bench':
        if (this.artifactState === 'inflated' || this.artifactState === 'launched') {
          this.say(tx('Tu globo ya está en la colina.', 'Your balloon is already on the hill.'));
          return;
        }
        this.modal = { type: 'bench' };
        this.emit();
        return;
      case 'posts':
        return this.buildBridge();
      case 'frame':
        return this.buildTrampoline(station);
      case 'pad':
        return this.usePad();
      default:
    }
  }

  private buildBridge() {
    if (this.flags.has('bridge')) {
      this.say(tx('El puente se balancea, firme.', 'The bridge sways, steady.'));
      return;
    }
    const rope = ['cuerda_reforzada', 'trenza', 'cuerda'].find((item) => this.count(item) > 0);
    if (!rope) {
      this.say(
        tx(
          'Con una cuerda podrías tender un puente entre los postes.',
          'With a rope you could string a bridge between the posts.',
        ),
        {},
        4,
      );
      return;
    }
    this.removeItem(rope);
    this.flags.add('bridge');
    if (rope !== 'cuerda') this.flags.add('bridgeStrong');
    this.zones.refreshTiles();
    this.decide('bridge', 5);
    this.style.ingenuity += 3;
    this.style.community += 1;
    this.zones.bump('arroyo', -1);
    this.say(
      tx('¡Puente colgante listo! Cuidado que se hamaca.', 'Rope bridge ready! Mind the sway.'),
    );
  }

  private buildTrampoline(station: Station) {
    const key = 'tramp_' + station.id;
    if (this.flags.has(key)) {
      this.say(tx('¡Boing! Saltá encima.', 'Boing! Jump on it.'));
      return;
    }
    const springy = ['tela_elastica', 'goma', 'pelota_saltarina'].find(
      (item) => this.count(item) > 0,
    );
    if (!springy) {
      this.say(
        tx(
          'Un marco vacío… algo elástico lo volvería un trampolín.',
          'An empty frame… something elastic would make it a trampoline.',
        ),
        {},
        4,
      );
      return;
    }
    this.removeItem(springy);
    this.flags.add(key);
    this.zones.refreshTiles();
    this.decide('trampoline', 4);
    this.style.ingenuity += 3;
    this.say(tx('¡Trampolín armado!', 'Trampoline built!'));
  }

  private usePad() {
    if (this.artifactState === 'none') {
      this.say(
        tx(
          'Primero armá el globo en el banco del taller.',
          'First assemble the balloon at the workshop bench.',
        ),
        {},
        3.5,
      );
      return;
    }
    if (this.artifactState === 'packed') {
      this.artifactState = 'inflated';
      this.spawnBalloon();
      this.say(
        tx(
          '¡El globo se infla! Podés arrastrarlo con el ratón.',
          'The balloon inflates! You can drag it with the mouse.',
        ),
      );
      return;
    }
    if (this.artifactState === 'inflated') {
      if (this.hour < EARLY_HOUR) {
        this.say(
          tx(
            'Las presentaciones abren a las 16:00. Mientras, podés mejorarlo.',
            'Presentations open at 16:00. Meanwhile, you can improve it.',
          ),
          {},
          3.5,
        );
        return;
      }
      this.modal = { type: 'present' };
      this.emit();
    }
  }

  /** Pack the inflated balloon back so it can be improved at the bench. */
  deflate() {
    if (this.artifactState !== 'inflated') return;
    if (this.balloon) removeBalloon(this.world, this.balloon);
    this.balloon = null;
    this.artifactState = 'packed';
    this.modal = null;
    this.emit();
  }

  // ───────────────────────── dialogs, trade ─────────────────────────
  openDialog(npc: NpcState) {
    const fresh = this.npcs.talk(npc, this.hour);
    if (fresh) this.style.community += 0.5;
    this.modal = { type: 'dialog', npc: npc.id, line: this.lineFor(npc) };
    this.emit();
  }

  lineFor(npc: NpcState) {
    const lines = npc.def.lines;
    let line = this.t(lines.greet[tierOf(npc.rel)]);
    line += ' ' + this.t(npc.satisfied ? lines.after : lines.hint);
    const gift = [...npc.memory]
      .reverse()
      .find((memory) => memory.kind === 'gift' && memory.delta > 4);
    if (gift?.item)
      line +=
        ' ' +
        fill(this.t(tx('(Todavía se acuerda de tu {item}.)', '(Still remembers your {item}.)')), {
          item: this.itemName(gift.item),
        });
    // Only a recent mess earns a side-eye: grudges fade after about an hour and a half.
    if (npc.memory.some((memory) => memory.kind === 'chaos' && this.hour - memory.hour < 1.5))
      line +=
        ' ' +
        this.t(
          tx(
            '(Te mira de reojo por el lío de antes.)',
            '(Gives you a side-eye for the earlier mess.)',
          ),
        );
    return line;
  }

  price(npc: NpcState, base: number) {
    return priceFor(base, npc.rel, chaosTier(this.zones.states[npc.zone].chaos));
  }

  dialogActions(npc: NpcState): DialogAction[] {
    const actions: DialogAction[] = [];
    const item = this.selectedItem();
    actions.push({
      id: 'gift',
      label: item
        ? fill(this.t(tx('Regalar {item}', 'Give {item}')), { item: this.itemName(item) })
        : this.t(tx('Regalar (elegí un objeto)', 'Give (pick an item)')),
      enabled: !!item,
    });
    for (const offer of npc.def.sells) {
      const cost = this.price(npc, offer.base);
      actions.push({
        id: 'buy:' + offer.item,
        label: fill(this.t(tx('Comprar {item} · {cost} botones', 'Buy {item} · {cost} buttons')), {
          item: this.itemName(offer.item),
          cost,
        }),
        enabled: this.buttons >= cost && this.canCarry(offer.item),
      });
    }
    const buys = item ? npc.def.buys.find((entry) => entry.item === item) : undefined;
    if (buys)
      actions.push({
        id: 'sell',
        label: fill(this.t(tx('Vender {item} · +{gain}', 'Sell {item} · +{gain}')), {
          item: this.itemName(item!),
          gain: this.sellPrice(npc, buys.base),
        }),
        enabled: true,
      });
    if (npc.id === 'mara') {
      const free = this.flags.has('ferryFree');
      const cost = free ? 0 : this.price(npc, 3);
      const closed = this.rain > 0 && npc.rel < 70;
      const stranger = npc.rel < 15;
      actions.push({
        id: 'ferry',
        label: closed
          ? this.t(tx('Cruzar (cerrado por la lluvia)', 'Cross (closed for rain)'))
          : stranger
            ? this.t(
                tx(
                  'Cruzar (Mara todavía no te tiene confianza)',
                  'Cross (Mara doesn’t trust you yet)',
                ),
              )
            : free
              ? this.t(tx('Cruzar en canoa · gratis', 'Cross by canoe · free'))
              : fill(
                  this.t(tx('Cruzar en canoa · {cost} botones', 'Cross by canoe · {cost} buttons')),
                  { cost },
                ),
        enabled: !closed && !stranger && this.buttons >= cost,
      });
    }
    const cartReady = this.flags.has('aurelioCart') || npc.rel >= CART_REL;
    if (npc.id === 'aurelio' && this.zone !== 'colina')
      actions.push({
        id: 'cart',
        label: cartReady
          ? this.t(tx('Subir a la carreta (a la colina)', 'Ride the cart (to the hill)'))
          : this.t(
              tx('Carreta (Aurelio pide una luz a cambio)', 'Cart (Aurelio wants a light first)'),
            ),
        enabled: cartReady,
      });
    return actions;
  }

  private sellPrice(npc: NpcState, base: number) {
    return Math.max(1, Math.round(base * (0.8 + npc.rel / 200)));
  }

  dialogAction(id: string) {
    const modal = this.modal;
    if (modal?.type !== 'dialog') return;
    const npc = this.npcs.get(modal.npc);
    let line = '';
    if (id === 'gift') line = this.giveSelected(npc);
    else if (id.startsWith('buy:')) line = this.buy(npc, id.slice(4));
    else if (id === 'sell') line = this.sell(npc);
    else if (id === 'ferry') return this.ferry(npc);
    else if (id === 'cart') return this.cart(npc);
    this.modal = { type: 'dialog', npc: npc.id, line: line || this.lineFor(npc) };
    this.emit();
  }

  private giveSelected(npc: NpcState) {
    const item = this.selectedItem();
    if (!item) return '';
    this.removeItem(item);
    const result = this.npcs.gift(npc, item, this.hour);
    if (result.firstFavour) {
      const reward = npc.def.reward;
      for (const gift of reward.items ?? []) this.addItem(gift);
      if (reward.buttons) this.buttons += reward.buttons;
      if (reward.flag) {
        this.flags.add(reward.flag);
        this.zones.refreshTiles();
      }
      if (npc.id === 'michi') {
        for (const stolen of npc.stash) this.addItem(stolen);
        npc.stash = [];
      }
      if (npc.id === 'bruno') this.zones.bump('plaza', -2);
      if (npc.id === 'rosa') this.zones.bump('plaza', -1);
      this.decide('favour_' + npc.id, 6, { npc: npc.id, item });
      this.style.community += 3;
      this.burst(npc.x, npc.y - 16, '#ffd23f', this.reducedMotion ? 4 : 10);
      return this.t(npc.def.lines.thanks);
    }
    if (result.delta >= 8) return this.t(tx('¡Me encanta! Gracias.', 'I love it! Thank you.'));
    if (result.delta > 0) return this.t(tx('Ah, gracias… supongo.', 'Oh, thanks… I suppose.'));
    return this.t(tx('Mmm, no es lo mío.', 'Hmm, not my thing.'));
  }

  private buy(npc: NpcState, item: string) {
    const offer = npc.def.sells.find((entry) => entry.item === item);
    if (!offer) return '';
    const cost = this.price(npc, offer.base);
    if (this.buttons < cost)
      return this.t(tx('No te alcanzan los botones.', 'You don’t have enough buttons.'));
    // Check first: addItem would drop the purchase on the floor, unpaid.
    if (!this.canCarry(item)) return this.t(tx('Tu mochila está llena.', 'Your bag is full.'));
    this.addItem(item);
    this.buttons -= cost;
    this.npcs.remember(npc, { hour: this.hour, kind: 'buy', item, delta: 2 });
    this.style.community += 1;
    return fill(this.t(tx('Ahí tenés: {item}.', 'Here you go: {item}.')), {
      item: this.itemName(item),
    });
  }

  private sell(npc: NpcState) {
    const item = this.selectedItem();
    const offer = item ? npc.def.buys.find((entry) => entry.item === item) : undefined;
    if (!item || !offer) return '';
    this.removeItem(item);
    const gain = this.sellPrice(npc, offer.base);
    this.buttons += gain;
    this.npcs.remember(npc, { hour: this.hour, kind: 'sell', item, delta: 2 });
    this.style.community += 1;
    return fill(this.t(tx('Trato hecho: +{gain} botones.', 'Deal: +{gain} buttons.')), { gain });
  }

  private ferry(npc: NpcState) {
    const cost = this.flags.has('ferryFree') ? 0 : this.price(npc, 3);
    if (this.buttons < cost) return;
    this.buttons -= cost;
    this.npcs.remember(npc, { hour: this.hour, kind: 'ride', delta: 1 });
    this.decide('ferry', 1);
    this.style.community += 1;
    const body = this.player.body;
    const toLeft = body.x > 160;
    this.ride = {
      fromX: toLeft ? 228 : 92,
      toX: toLeft ? 92 : 228,
      t: 0,
      duration: 2.6,
      y: 140 - this.zones.waterRise,
    };
    this.modal = null;
    this.emit();
  }

  private updateRide(dt: number) {
    const ride = this.ride!;
    ride.t += dt;
    const k = Math.min(1, ride.t / ride.duration);
    const ease = k * k * (3 - 2 * k);
    const x = ride.fromX + (ride.toX - ride.fromX) * ease;
    this.player.place(x, ride.y);
    if (k >= 1) {
      this.ride = null;
      this.player.place(ride.toX < 160 ? 80 : 240, groundAt('arroyo', ride.toX < 160 ? 80 : 240));
    }
  }

  private cart(npc: NpcState) {
    this.npcs.remember(npc, { hour: this.hour, kind: 'ride', delta: 2 });
    this.decide('cart', 2);
    this.style.community += 1;
    this.modal = null;
    this.enterZone('colina', 200);
    this.say(tx('La carreta traquetea colina arriba…', 'The cart rattles up the hill…'));
  }

  closeModal() {
    if (this.modal?.type === 'ending') return;
    this.modal = null;
    this.input.releaseAll();
    this.emit();
  }

  start() {
    if (this.modal?.type === 'intro') this.modal = null;
    this.emit();
  }

  pause() {
    if (!this.modal && !this.ended) {
      this.modal = { type: 'pause' };
      this.releaseDrag();
      this.input.releaseAll();
      this.emit();
    }
  }

  // ───────────────────────── alchemy ─────────────────────────
  mixItems(items: string[]) {
    if (items.length < 2 || items.length > 3) return null;
    const needed = new Map<string, number>();
    for (const item of items) needed.set(item, (needed.get(item) ?? 0) + 1);
    for (const [item, amount] of needed) if (this.count(item) < amount) return null;
    const result = mix(items);
    for (const item of items) this.removeItem(item);
    const fresh = !this.discovered.has(result.key);
    this.discovered.add(result.key);
    if (result.method === 'recipe') this.style.ingenuity += fresh ? 1 : 0;
    else this.style.ingenuity += 2;
    if (result.method === 'rare') {
      this.style.improvisation += 2;
      this.decide('rare', 3, { item: result.result });
    }
    if (ITEMS[result.result].tags.heat) this.zones.bump(this.zone, 0.1);
    this.addItem(result.result);
    this.modal = {
      type: 'mixer',
      table: true,
      last: { result: result.result, method: result.method, fresh },
    };
    this.emit();
    return result;
  }

  /** Recipe book: discovered combinations, plus hints once Profe Nidia is impressed. */
  recipeBook() {
    return recipeList()
      .map(([ingredients, result]) => {
        const key = recipeKey(ingredients);
        const known = this.discovered.has(key);
        return { key, ingredients: [...ingredients], result, known };
      })
      .filter((entry) => entry.known || this.flags.has('hints'));
  }

  // ───────────────────────── artifact ─────────────────────────
  assembleArtifact(parts: Parts) {
    for (const [slot, item] of Object.entries(parts) as [SlotId, string][])
      if (item && (!fitsSlot(slot, item) || this.count(item) < 1)) return null;
    const artifact = assemble(parts);
    if (!artifact) return null;
    if (this.artifact)
      for (const item of Object.values(this.artifact.parts)) if (item) this.addItem(item);
    for (const item of Object.values(parts)) if (item) this.removeItem(item);
    this.artifact = artifact;
    this.artifactState = 'packed';
    this.modal = null;
    this.say(
      tx(
        '¡Globo armado! Llevalo a la plataforma de la colina.',
        'Balloon assembled! Take it to the launch pad on the hill.',
      ),
      {},
      4,
    );
    return artifact;
  }

  // ───────────────────────── exhibition ─────────────────────────
  confirmPresent() {
    this.modal = null;
    this.startShow();
  }

  startShow() {
    if (this.launch || this.ended) return;
    if (!this.artifact || this.artifactState === 'none') return this.finish();
    if (this.zone !== 'colina') this.enterZone('colina', 200);
    if (this.artifactState === 'packed') {
      this.artifactState = 'inflated';
      this.spawnBalloon();
    }
    this.presentedAt = this.hour;
    this.releaseDrag();
    this.launch = { t: 0, released: false };
    this.say(tx('¡Tres, dos, uno… a volar!', 'Three, two, one… fly!'), {}, 3);
  }

  private updateLaunch(dt: number) {
    const launch = this.launch!;
    launch.t += dt;
    const balloon = this.balloon;
    if (!balloon) return this.finish();
    // Tito steadies the balloon in the gusts.
    if (this.npcs.get('tito').rel >= FRIEND_REL)
      for (const body of balloon.ring) body.vx *= 1 - 0.8 * dt;
    if (launch.t > 1.2 && !launch.released) {
      launch.released = true;
      releaseBalloon(this.world, balloon);
      this.artifactState = 'launched';
    }
    balloon.topY = Math.min(balloon.topY, balloonCenter(balloon).y);
    if (launch.t > 7) this.finish();
  }

  finish() {
    if (this.ended) return;
    this.ended = true;
    const presented = this.presentedAt !== null && !!this.artifact;
    const altitude =
      presented && this.balloon ? Math.max(0, this.balloon.startY - this.balloon.topY) : 0;
    const epilogue = assembleEpilogue(
      {
        npcs: this.npcs.npcs,
        artifact: this.artifact,
        presented,
        presentedAt: this.presentedAt,
        chaos: this.zones.chaosMap(),
        buttons: this.buttons,
        style: this.style,
        decisions: this.decisions,
        altitude,
      },
      this.lang,
    );
    this.launch = null;
    this.endingsFound = rememberEnding(epilogue.code);
    this.modal = { type: 'ending', epilogue };
    this.emit();
  }

  toggleDebug() {
    this.debug = !this.debug;
    this.emit();
  }

  /** Debug helper: jump the clock forward. */
  skipHours(hours: number) {
    this.hour = Math.min(DAY_END, this.hour + hours);
    this.emit();
  }

  objective() {
    if (this.artifactState === 'none')
      return this.t(
        this.count('tela') || this.count('tela_encerada') || this.count('tela_elastica')
          ? tx(
              'Armá el globo en el banco: tela + un gas + algo para atarlo.',
              'Assemble the balloon at the bench: cloth + a gas + something to tie it.',
            )
          : tx(
              'Necesitás tela para el globo. Sol la vende en la plaza.',
              'You need cloth for the balloon. Sol sells it at the square.',
            ),
      );
    if (this.artifactState === 'packed')
      return this.t(
        this.zone === 'colina' || this.flags.has('stairs')
          ? tx('Inflalo en la plataforma de la colina.', 'Inflate it on the hill’s launch pad.')
          : tx(
              'Inflalo en la colina. Al muro se sube con la soga de Tito, la carreta de Aurelio o un buen rebote; a las 16:00 abren la escalera.',
              'Inflate it on the hill. Climb the wall with Tito’s rope, Aurelio’s cart or a good bounce; the stairs open at 16:00.',
            ),
      );
    if (this.artifactState === 'inflated')
      return this.hour < EARLY_HOUR
        ? this.t(
            tx(
              'Mejoralo o esperá: se presenta desde las 16:00.',
              'Improve it or wait: presentations open at 16:00.',
            ),
          )
        : this.t(
            tx(
              'Presentalo en la plataforma o esperá a las 19:00.',
              'Present it at the pad or wait until 19:00.',
            ),
          );
    return this.t(tx('¡A mirar el cielo!', 'Eyes on the sky!'));
  }

  debugInfo() {
    return {
      stats: this.world.stats,
      bodies: this.world.bodies.length,
      constraints: this.world.constraints.length,
      zones: ZONE_ORDER.map((id) => ({
        id,
        chaos: this.zones.states[id].chaos,
        items:
          id === this.zone
            ? this.world.bodies.filter((body) => tagOf(body)?.kind === 'item').length
            : this.zones.states[id].items.length,
        active: id === this.zone,
      })),
      npcs: this.npcs.npcs.map((npc) => ({
        id: npc.id,
        name: npc.def.name,
        zone: npc.zone,
        target: npc.targetZone,
        x: Math.round(npc.x),
        rel: Math.round(npc.rel),
        tier: tierOf(npc.rel),
        satisfied: npc.satisfied,
        memory: npc.memory.length,
      })),
      flags: [...this.flags],
    };
  }
}

export const VIEW = { w: VIEW_W, h: VIEW_H, step: STEP };

const STORAGE_KEY = 'globo-de-feria:endings';

/** Saves an ending code locally; returns how many distinct endings this device has seen. */
function rememberEnding(code: string) {
  try {
    const storage = globalThis.localStorage;
    if (!storage) return 1;
    const endings = JSON.parse(storage.getItem(STORAGE_KEY) ?? '[]') as string[];
    if (!endings.includes(code)) endings.push(code);
    storage.setItem(STORAGE_KEY, JSON.stringify(endings));
    return endings.length;
  } catch {
    return 1;
  }
}
