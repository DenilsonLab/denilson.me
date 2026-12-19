import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mix, RECIPES } from '../src/game/alchemy/mixer.ts';
import { ITEMS, RARE_POOL } from '../src/game/alchemy/items.ts';
import { assemble } from '../src/game/alchemy/artifact.ts';
import {
  decodeEnding,
  encodeEnding,
  RADICES,
  TOTAL_COMBINATIONS,
} from '../src/game/narrative/state.ts';
import { createBody } from '../src/game/physics/body.ts';
import { PhysicsWorld, TILE_SOLID } from '../src/game/physics/world.ts';
import { CAST } from '../src/game/npcs/cast.ts';
import { NpcSystem, priceFor } from '../src/game/npcs/npcSystem.ts';
import { groundAt } from '../src/game/world/zoneManager.ts';
import { Game } from '../src/game/game/Game.ts';
import { createRng } from '../src/game/engine/rng.ts';

const STEP = 1 / 120;

test('alchemy resolves recipes, then tag rules, then a deterministic rare fallback', () => {
  assert.deepEqual(mix(['brasa', 'agua']), {
    result: 'vapor',
    method: 'recipe',
    key: 'agua+brasa',
  });
  assert.equal(mix(['miel', 'vapor']).result, 'aire_dulce');
  // Heat 3 + wet 2 and no recipe → thick steam by rule.
  assert.deepEqual(mix(['brasa', 'naranja', 'agua']).method, 'rule');
  const rare = mix(['ramita', 'sal']);
  assert.equal(rare.method, 'rare');
  assert.ok(RARE_POOL.includes(rare.result));
  assert.deepEqual(mix(['sal', 'ramita']), rare, 'order must not matter');
  for (const result of Object.values(RECIPES)) assert.ok(ITEMS[result], result);
  assert.throws(() => mix(['agua']));
  assert.throws(() => mix(['agua', 'nope']));
});

test('balloon parts map to tiers; envelope, gas and rope are required', () => {
  assert.equal(assemble({ envelope: 'tela', gas: 'vapor' }), null);
  const best = assemble({
    envelope: 'tela_encerada',
    gas: 'aire_dulce',
    rope: 'cuerda_reforzada',
    light: 'farol_suave',
    colour: 'confeti',
  });
  assert.deepEqual(
    { lift: best.lift, stability: best.stability, light: best.light, colour: best.colour },
    { lift: 3, stability: 2, light: 2, colour: 4 },
  );
});

test('ending codes round-trip through the documented mixed-radix space', () => {
  assert.equal(TOTAL_COMBINATIONS, 3 ** 9 * 2 * 4 * 3 * 3 * 5 * 3 ** 5 * 3 * 4 * 3);
  assert.equal(TOTAL_COMBINATIONS, 61_987_278_240);
  const random = createRng(42);
  for (let run = 0; run < 200; run++) {
    const digits = RADICES.map((radix) => Math.floor(random() * radix));
    const axes = {
      npcTiers: digits.slice(0, 9),
      presented: digits[9],
      lift: digits[10],
      stability: digits[11],
      light: digits[12],
      colour: digits[13],
      chaos: digits.slice(14, 19),
      economy: digits[19],
      style: digits[20],
      timing: digits[21],
    };
    const code = encodeEnding(axes);
    assert.match(code, /^GLB-[0-9A-Z]{4}-[0-9A-Z]{4}-[0-9A-Z]$/);
    assert.deepEqual(decodeEnding(code), axes);
  }
  const code = encodeEnding({
    npcTiers: [2, 1, 0, 2, 1, 0, 2, 1, 0],
    presented: 1,
    lift: 3,
    stability: 1,
    light: 2,
    colour: 4,
    chaos: [0, 1, 2, 1, 0],
    economy: 2,
    style: 3,
    timing: 1,
  });
  const typo = code.slice(0, 5) + (code[5] === 'A' ? 'B' : 'A') + code.slice(6);
  assert.equal(decodeEnding(typo), null, 'the check symbol catches typos');
});

function floorWorld() {
  const cols = 20;
  const rows = 10;
  const cells = new Uint8Array(cols * rows);
  for (let x = 0; x < cols; x++) cells[9 * cols + x] = TILE_SOLID;
  const world = new PhysicsWorld({ cols, rows, size: 8, cells });
  world.water.push({ x: 100, y: 40, w: 60, h: 32, current: 0 });
  return world;
}

test('fixed-step physics settles, sleeps, floats light bodies and sinks heavy ones', () => {
  const world = floorWorld();
  const box = world.add(createBody({ shape: 'box', x: 40, y: 20, hw: 4, hh: 4 }));
  const cork = world.add(createBody({ x: 130, y: 30, r: 4, density: 0.4 }));
  const rock = world.add(createBody({ x: 115, y: 30, r: 4, density: 2.5 }));
  for (let i = 0; i < 4 * 120; i++) world.step(STEP);
  assert.ok(Math.abs(box.y - 68) < 0.5, 'box rests on the floor: ' + box.y);
  assert.ok(box.sleeping, 'resting box falls asleep');
  assert.ok(cork.y < 44 && cork.y > 34, 'cork floats near the surface: ' + cork.y);
  assert.ok(rock.y > 66, 'rock sinks: ' + rock.y);
});

test('the simulation is deterministic for the same inputs', () => {
  const run = () => {
    const world = floorWorld();
    const bodies = [0, 1, 2, 3].map((i) =>
      world.add(createBody({ x: 20 + i * 7, y: 10 + i * 3, r: 3, restitution: 0.6 })),
    );
    for (let i = 0; i < 240; i++) world.step(STEP);
    return bodies.map((body) => [body.x, body.y]);
  };
  assert.deepEqual(run(), run());
});

test('NPCs follow hourly routines abstractly and prices react to relationship and chaos', () => {
  assert.equal(priceFor(10, 30, 0), 11);
  assert.ok(priceFor(5, 90, 0) < priceFor(5, 10, 0));
  assert.ok(priceFor(5, 50, 2) > priceFor(5, 50, 0));
  assert.ok(CAST.length >= 8);
  const system = new NpcSystem();
  system.plan(12.5);
  for (let i = 0; i < 120 * 30; i++) system.update(STEP, 0.02, 'huerta', groundAt);
  assert.equal(system.get('tito').zone, 'plaza', 'Tito walks to the square for lunch');
  const lalo = system.get('lalo');
  assert.equal(system.gift(lalo, 'frasco', 9).firstFavour, true);
  assert.ok(lalo.rel >= 60 && lalo.memory.at(-1).kind === 'favour');
});

function play(setup) {
  const game = new Game({ lang: 'es' });
  game.start();
  setup(game);
  for (let i = 0; i < 120 * 60 * 16 && !game.ended; i++) game.update(STEP);
  assert.ok(game.ended, 'the day always reaches an ending');
  return game.modal.epilogue;
}

test('a full day without a balloon ends unpresented', () => {
  const epilogue = play(() => {});
  assert.equal(epilogue.axes.presented, 0);
  assert.equal(epilogue.axes.timing, 2);
  assert.deepEqual(decodeEnding(epilogue.code), epilogue.axes);
});

test('a built balloon is launched, measured and reflected in the ending', () => {
  const epilogue = play((game) => {
    for (const item of ['tela', 'vapor', 'cuerda', 'farol']) game.addItem(item);
    assert.ok(
      game.assembleArtifact({ envelope: 'tela', gas: 'vapor', rope: 'cuerda', light: 'farol' }),
    );
    const aurelio = game.npcs.get('aurelio');
    game.addItem('farol');
    game.select(game.inventory.findIndex((stack) => stack.item === 'farol'));
    game.openDialog(aurelio);
    game.dialogAction('gift');
    game.closeModal();
  });
  assert.equal(epilogue.axes.presented, 1);
  assert.equal(epilogue.axes.timing, 1);
  assert.equal(epilogue.axes.lift, 1);
  assert.equal(epilogue.axes.light, 1);
  assert.match(epilogue.verdict, /\d+ metros/);
  assert.ok(epilogue.causes.some((cause) => cause.includes('Aurelio')));
});

test('dialog actions follow the story: cart after the favour, no free items with a full bag', () => {
  const game = new Game({ lang: 'es' });
  game.start();
  game.closeModal();
  const aurelio = game.npcs.get('aurelio');
  const cart = () => game.dialogActions(aurelio).find((action) => action.id === 'cart');
  assert.equal(cart().enabled, false, 'the cart is not a free shortcut at 08:00');
  game.addItem('farol');
  game.select(game.inventory.findIndex((stack) => stack.item === 'farol'));
  game.openDialog(aurelio);
  game.dialogAction('gift');
  assert.equal(cart().enabled, true, 'bringing a light unlocks the cart');

  const sol = game.npcs.get('sol');
  const fillers = Object.keys(ITEMS).filter((id) => !sol.def.sells.some((s) => s.item === id));
  for (const item of fillers) if (game.inventory.length < 8) game.addItem(item);
  game.buttons = 99;
  const buy = game.dialogActions(sol).find((action) => action.id.startsWith('buy:'));
  assert.equal(buy.enabled, false, 'a full bag cannot take a new purchase');
  game.openDialog(sol);
  const before = game.buttons;
  game.dialogAction(buy.id);
  assert.equal(game.buttons, before, 'nothing is charged');
  assert.equal(game.world.bodies.filter((body) => body.data?.item === buy.id.slice(4)).length, 0);
});
