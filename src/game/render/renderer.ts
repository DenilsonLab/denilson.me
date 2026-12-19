import { ITEMS } from '../alchemy/items.ts';
import { hashString } from '../engine/rng.ts';
import type { Game } from '../game/Game.ts';
import { balloonCenter } from '../game/balloon.ts';
import type { Body } from '../physics/body.ts';
import { TILE_PLATFORM, TILE_SOLID } from '../physics/world.ts';
import { tierOf } from '../npcs/npcSystem.ts';
import { COLS, ROWS, TILE, VIEW_H, VIEW_W, type Station } from '../world/zones.ts';
import { tagOf } from '../world/zoneManager.ts';
import { BALLOON_COLOURS, INK, LIME, mixHex, nightAt, PAPER, skyAt, VIOLET } from './palette.ts';
import { characterSprite, itemSprite, npcAppearance, PLAYER_LOOK, type Canvas } from './sprites.ts';

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const px = (value: number) => Math.round(value);

/** Draws one frame of the active zone at the logical 320×184 resolution. */
export class Renderer {
  ctx: CanvasRenderingContext2D;
  fps = 60;
  private frames = 0;
  private fpsTime = 0;

  constructor(canvas: HTMLCanvasElement) {
    canvas.width = VIEW_W;
    canvas.height = VIEW_H;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) throw new Error('Canvas 2D unavailable');
    ctx.imageSmoothingEnabled = false;
    this.ctx = ctx;
  }

  draw(game: Game, alpha: number, frameMs: number) {
    this.frames++;
    this.fpsTime += frameMs;
    if (this.fpsTime >= 500) {
      this.fps = Math.round((this.frames * 1000) / this.fpsTime);
      this.frames = 0;
      this.fpsTime = 0;
    }
    const ctx = this.ctx;
    const t = game.time;
    this.background(game, t);
    this.stations(game, t);
    this.tiles(game);
    this.water(game, t, false);
    this.bodies(game, alpha);
    this.npcs(game, t);
    this.player(game, alpha);
    this.water(game, t, true);
    this.particles(game);
    this.weather(game, t);
    const night = nightAt(game.hour);
    if (night > 0) {
      ctx.fillStyle = 'rgba(31, 22, 54, ' + night + ')';
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      this.glows(game, alpha, night);
    }
    this.promptMarker(game, t);
    if (game.debug) this.debug(game);
  }

  // ───────────── background ─────────────
  private background(game: Game, t: number) {
    const ctx = this.ctx;
    const theme = game.active.def.theme;
    const sky = skyAt(game.hour);
    const gradient = ctx.createLinearGradient(0, 0, 0, VIEW_H);
    gradient.addColorStop(0, mixHex(sky.top, theme.sky, 0.25));
    gradient.addColorStop(1, mixHex(sky.bottom, theme.sky, 0.35));
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    // Sun arcs from left (08:00) to right (20:00).
    const k = (game.hour - 8) / 12;
    const sunX = 20 + k * 280;
    const sunY = 70 - Math.sin(k * Math.PI) * 55;
    ctx.fillStyle = game.hour > 17.5 ? '#ffb38a' : '#fff3b8';
    ctx.beginPath();
    ctx.arc(px(sunX), px(sunY), 9, 0, Math.PI * 2);
    ctx.fill();
    // Clouds drift slowly; positions are pure functions of time.
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    const drift = game.reducedMotion ? 0 : t * 4;
    for (let i = 0; i < 4; i++) {
      const x = ((i * 97 + drift * (0.6 + i * 0.15)) % (VIEW_W + 60)) - 30;
      const y = 18 + ((i * 37) % 40);
      ctx.fillRect(px(x), y, 26, 5);
      ctx.fillRect(px(x) + 6, y - 4, 14, 4);
    }
    // Two parallax hill layers.
    const hill = (offset: number, height: number, color: string, freq: number) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(0, VIEW_H);
      for (let x = 0; x <= VIEW_W; x += 4)
        ctx.lineTo(
          x,
          VIEW_H -
            height -
            Math.sin((x + offset) * freq) * 10 -
            Math.sin((x + offset) * freq * 2.3) * 5,
        );
      ctx.lineTo(VIEW_W, VIEW_H);
      ctx.fill();
    };
    const index = ['huerta', 'arroyo', 'taller', 'plaza', 'colina'].indexOf(game.zone);
    hill(index * 120, 92, mixHex(theme.grass, sky.top, 0.55), 0.02);
    hill(index * 200 + 40, 70, mixHex(theme.grass, sky.top, 0.3), 0.035);
    this.decor(game, t);
  }

  private decor(game: Game, t: number) {
    const ctx = this.ctx;
    const zone = game.zone;
    if (zone === 'taller') {
      // Open shed: back wall with beams.
      ctx.fillStyle = '#d9b48a';
      ctx.fillRect(8, 64, 304, 88);
      ctx.fillStyle = '#c29a6e';
      for (let x = 8; x < 312; x += 12) ctx.fillRect(x, 64, 1, 88);
      ctx.fillStyle = '#7d5530';
      ctx.fillRect(4, 56, 312, 8);
      ctx.fillRect(8, 64, 4, 88);
      ctx.fillRect(308, 64, 4, 88);
      ctx.fillStyle = '#a8744a';
      ctx.fillRect(0, 48, 320, 8);
    } else if (zone === 'plaza') {
      const houses = ['#ff9f80', '#ffd23f', '#7bd3ff', '#b9a8ff', '#9ce39a'];
      houses.forEach((color, i) => {
        const x = i * 66 - 6;
        const h = 58 + ((i * 13) % 22);
        ctx.fillStyle = color;
        ctx.fillRect(x, 152 - h, 60, h);
        ctx.fillStyle = INK;
        ctx.fillRect(x + 10, 152 - h + 12, 8, 10);
        ctx.fillRect(x + 40, 152 - h + 12, 8, 10);
        ctx.fillStyle = mixHex(color, INK, 0.25);
        ctx.fillRect(x - 2, 152 - h - 4, 64, 4);
      });
      // Bunting.
      for (let x = 0; x < 320; x += 10) {
        ctx.fillStyle = ['#ff4f9a', LIME, '#4fb0ff', '#ffd23f'][(x / 10) % 4];
        const y = 40 + Math.sin(x * 0.02) * 6;
        ctx.fillRect(x, px(y), 5, 4);
      }
      // Rosa's stall.
      ctx.fillStyle = '#ff7a59';
      ctx.fillRect(48, 118, 46, 6);
      ctx.fillStyle = PAPER;
      for (let x = 48; x < 94; x += 8) ctx.fillRect(x, 118, 4, 6);
      ctx.fillStyle = '#7d5530';
      ctx.fillRect(50, 124, 2, 28);
      ctx.fillRect(90, 124, 2, 28);
      ctx.fillRect(50, 138, 42, 4);
      // Sol's mural.
      ctx.fillStyle = '#fff3e0';
      ctx.fillRect(150, 96, 44, 40);
      const paint = game.flags.has('paint')
        ? ['#ff4f9a', '#ffd23f', '#4fb0ff']
        : ['#c9c4d6', '#b0aac0', '#d8d4e2'];
      paint.forEach((color, i) => {
        ctx.fillStyle = color;
        ctx.fillRect(154 + i * 13, 104 + (i % 2) * 8, 10, 18);
      });
    } else if (zone === 'huerta') {
      // Old ceibo under the high branch.
      ctx.fillStyle = '#6b4a2b';
      ctx.fillRect(84, 60, 8, 92);
      ctx.fillStyle = '#4fae4a';
      ctx.fillRect(16, 36, 96, 24);
      ctx.fillStyle = '#3f8f3c';
      ctx.fillRect(24, 28, 80, 10);
      // Beehive.
      ctx.fillStyle = '#ffd23f';
      ctx.fillRect(296, 126, 14, 26);
      ctx.fillStyle = '#c98a00';
      for (let y = 130; y < 150; y += 6) ctx.fillRect(296, y, 14, 1);
      if (!game.reducedMotion)
        for (let i = 0; i < 3; i++) {
          ctx.fillStyle = INK;
          ctx.fillRect(
            px(303 + Math.sin(t * 3 + i * 2) * 12),
            px(118 + Math.cos(t * 4 + i) * 6),
            2,
            1,
          );
        }
    } else if (zone === 'arroyo') {
      ctx.fillStyle = '#4fb06b';
      for (let x = 2; x < 100; x += 7) ctx.fillRect(x, 126 + (x % 3), 2, 10);
      for (let x = 222; x < 318; x += 7) ctx.fillRect(x, 126 + (x % 3), 2, 10);
      if (game.ride === null) this.canoe(234, 140 - game.zones.waterRise, false);
    } else if (zone === 'colina') {
      ctx.fillStyle = '#7d5530';
      ctx.fillRect(296, 76, 2, 28);
      // Tito's kite on a sine.
      const kx = 270 + Math.sin(t * 0.8) * 16;
      const ky = 34 + Math.cos(t * 1.1) * 8;
      ctx.strokeStyle = INK;
      ctx.beginPath();
      ctx.moveTo(300, 92);
      ctx.lineTo(px(kx), px(ky));
      ctx.stroke();
      ctx.fillStyle = game.flags.has('titoRope') ? '#ffd23f' : '#c9c4d6';
      ctx.beginPath();
      ctx.moveTo(px(kx), px(ky) - 6);
      ctx.lineTo(px(kx) + 5, px(ky));
      ctx.lineTo(px(kx), px(ky) + 6);
      ctx.lineTo(px(kx) - 5, px(ky));
      ctx.fill();
    }
  }

  private canoe(x: number, y: number, withPlayer: boolean) {
    const ctx = this.ctx;
    ctx.fillStyle = '#8a5a32';
    ctx.fillRect(px(x) - 14, px(y) + 2, 28, 4);
    ctx.fillStyle = '#5c3a1e';
    ctx.fillRect(px(x) - 12, px(y) + 6, 24, 2);
    if (withPlayer) {
      const mara = characterSprite(npcAppearance(this.maraDef!), 0);
      ctx.drawImage(mara, px(x) + 2, px(y) - 13);
    }
  }
  private maraDef: import('../npcs/cast.ts').NpcDef | null = null;

  // ───────────── tiles ─────────────
  private tiles(game: Game) {
    const ctx = this.ctx;
    const grid = game.world.tiles;
    const theme = game.active.def.theme;
    for (let cy = 0; cy < ROWS; cy++)
      for (let cx = 0; cx < COLS; cx++) {
        const tile = grid.cells[cy * COLS + cx];
        const x = cx * TILE;
        const y = cy * TILE;
        if (tile === TILE_SOLID) {
          const top = cy === 0 || grid.cells[(cy - 1) * COLS + cx] !== TILE_SOLID;
          ctx.fillStyle = theme.ground;
          ctx.fillRect(x, y, TILE, TILE);
          const h = hashString(game.zone + cx + ':' + cy);
          ctx.fillStyle = theme.deep;
          ctx.fillRect(x + (h % 6), y + ((h >> 3) % 6), 2, 1);
          ctx.fillRect(x + ((h >> 6) % 6), y + ((h >> 9) % 6), 1, 1);
          if (top) {
            ctx.fillStyle = theme.grass;
            ctx.fillRect(x, y, TILE, 3);
            ctx.fillStyle = mixHex(theme.grass, '#ffffff', 0.35);
            ctx.fillRect(x, y, TILE, 1);
            if (h % 4 === 0) ctx.fillRect(x + (h % 7), y - 1, 1, 1);
          }
        } else if (tile === TILE_PLATFORM) {
          ctx.fillStyle = '#b9875a';
          ctx.fillRect(x, y, TILE, 3);
          ctx.fillStyle = '#7d5530';
          ctx.fillRect(x, y + 3, TILE, 1);
          if (cx % 3 === 0) ctx.fillRect(x + 3, y + 4, 2, 3);
        }
      }
  }

  // ───────────── stations ─────────────
  private stations(game: Game, t: number) {
    for (const station of game.active.def.stations) this.station(game, station, t);
  }

  private station(game: Game, station: Station, t: number) {
    const ctx = this.ctx;
    const { x, y } = station;
    const ready = game.zones.stationReady(station, game.hour);
    const rect = (color: string, dx: number, dy: number, w: number, h: number) => {
      ctx.fillStyle = color;
      ctx.fillRect(px(x + dx), px(y + dy), w, h);
    };
    switch (station.id) {
      case 'barril':
        rect(INK, -7, -17, 14, 17);
        rect('#a8744a', -6, -16, 12, 16);
        rect('#5c3a1e', -6, -12, 12, 1);
        rect('#5c3a1e', -6, -5, 12, 1);
        rect('#4aa8ff', -5, -16, 10, 2);
        break;
      case 'fogon': {
        rect(INK, -9, -12, 18, 12);
        rect('#8b95c9', -8, -11, 16, 11);
        const flicker = game.reducedMotion ? 0 : Math.sin(t * 18) > 0 ? 1 : 0;
        rect('#ff8a3d', -5, -17 - flicker, 10, 6 + flicker);
        rect('#ffe066', -2, -15 - flicker, 4, 4);
        break;
      }
      case 'mesa':
        rect(INK, -15, -14, 30, 3);
        rect('#c99a5a', -14, -13, 28, 2);
        rect('#7d5530', -12, -11, 2, 11);
        rect('#7d5530', 10, -11, 2, 11);
        rect('#bfe8e4', -9, -18, 4, 5);
        rect('#ff6fa8', -2, -17, 4, 4);
        rect('#ffb627', 5, -19, 4, 6);
        break;
      case 'banco':
        rect(INK, -17, -12, 34, 3);
        rect('#a8744a', -16, -11, 32, 2);
        rect('#5c3a1e', -14, -9, 3, 9);
        rect('#5c3a1e', 11, -9, 3, 9);
        if (game.artifactState === 'packed')
          rect(BALLOON_COLOURS[game.artifact?.colour ?? 0], -6, -18, 12, 6);
        break;
      case 'naranjo':
      case 'pino': {
        const pine = station.id === 'pino';
        rect('#6b4a2b', -2, -station.h + 10, 4, station.h - 10);
        rect(pine ? '#2f7d4a' : '#4fae4a', -11, -station.h, 22, 18);
        rect(pine ? '#3f9c5c' : '#5fbf4a', -8, -station.h - 6, 16, 8);
        if (ready && !pine)
          for (let i = 0; i < 4; i++)
            rect('#ff9f1c', -8 + i * 5, -station.h + 6 + (i % 2) * 5, 3, 3);
        if (ready && pine) rect('#ffd88a', 2, -20, 2, 3);
        break;
      }
      case 'flores':
      case 'flores_colina':
        for (let i = 0; i < 4; i++) {
          rect('#3f8f3c', -7 + i * 5, -6, 1, 6);
          if (ready || i % 2)
            rect(['#ff6fa8', '#ffd23f', '#b9a8ff', '#ff6fa8'][i], -8 + i * 5, -8, 3, 3);
        }
        break;
      case 'fuente':
        rect(INK, -14, -10, 28, 10);
        rect('#d8d4e2', -13, -9, 26, 9);
        rect('#4aa8ff', -12, -9, 24, 3);
        rect('#d8d4e2', -2, -20, 4, 11);
        if (!game.reducedMotion)
          for (let i = 0; i < 4; i++) {
            const k = (t * 1.5 + i / 4) % 1;
            rect(
              '#bfe3ff',
              Math.round((i % 2 ? 1 : -1) * k * 9),
              Math.round(-22 + k * k * 14),
              2,
              2,
            );
          }
        break;
      case 'fuente_arroyo':
        rect('#8b95c9', -5, -4, 10, 4);
        rect('#4aa8ff', -4, -4, 8, 2);
        break;
      case 'postes':
        rect('#5c3a1e', -63, -14, 3, 14);
        rect('#5c3a1e', 60, -14, 3, 14);
        rect('#d6a463', -63, -15, 3, 2);
        rect('#d6a463', 60, -15, 3, 2);
        break;
      case 'marco':
      case 'marco_colina':
        if (!game.flags.has('tramp_' + station.id)) {
          rect('#8a5a32', -9, -5, 2, 5);
          rect('#8a5a32', 7, -5, 2, 5);
          rect('#8a5a32', -9, -5, 18, 1);
        }
        break;
      case 'plataforma':
        rect(INK, -16, -4, 32, 4);
        rect('#c99a5a', -15, -3, 30, 3);
        rect('#5c3a1e', -15, -18, 1, 15);
        rect('#ff4f9a', -14, -18, 6, 4);
        rect('#5c3a1e', 14, -18, 1, 15);
        rect(LIME, 15, -18, 6, 4);
        break;
      case 'arcilla':
        rect('#b5654a', -9, -5, 18, 5);
        rect('#d99a7f', -6, -7, 10, 2);
        break;
      case 'carrete':
        rect('#7d5530', -5, -10, 10, 10);
        rect('#f0d2a8', -4, -8, 8, 6);
        break;
      default:
    }
  }

  // ───────────── water & weather ─────────────
  private water(game: Game, t: number, front: boolean) {
    const ctx = this.ctx;
    for (const region of game.world.water) {
      if (!front) {
        ctx.fillStyle = '#2a62c9';
        ctx.fillRect(region.x, region.y + 4, region.w, region.h - 4);
        continue;
      }
      ctx.fillStyle = 'rgba(74, 168, 255, 0.55)';
      ctx.fillRect(region.x, region.y, region.w, region.h);
      ctx.fillStyle = 'rgba(255,255,255,0.8)';
      for (let x = region.x; x < region.x + region.w; x += 2) {
        const wave = game.reducedMotion ? 0 : Math.sin(x * 0.25 + t * 3) * 1.2;
        ctx.fillRect(x, px(region.y + wave), 2, 1);
      }
      // Current streaks drift downstream.
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      for (let i = 0; i < 5; i++) {
        const sx =
          region.x + ((i * 31 + (game.reducedMotion ? 0 : t * region.current * 0.2)) % region.w);
        ctx.fillRect(px(sx), px(region.y + 6 + ((i * 5) % (region.h - 6))), 6, 1);
      }
    }
  }

  private weather(game: Game, t: number) {
    if (!game.rain) return;
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(190, 210, 255, 0.7)';
    const count = game.reducedMotion ? 30 : 70;
    for (let i = 0; i < count; i++) {
      const x = (i * 53 + (game.reducedMotion ? 0 : t * 30)) % VIEW_W;
      const y = (i * 29 + (game.reducedMotion ? 0 : t * 220)) % VIEW_H;
      ctx.fillRect(px(x), px(y), 1, 3);
    }
  }

  // ───────────── bodies ─────────────
  private pos(body: Body, alpha: number) {
    return { x: lerp(body.x0, body.x, alpha), y: lerp(body.y0, body.y, alpha) };
  }

  private bodies(game: Game, alpha: number) {
    const ctx = this.ctx;
    const world = game.world;
    // Bridge ropes first, then planks on top.
    const planks = world.bodies.filter((body) => tagOf(body)?.kind === 'plank');
    if (planks.length) {
      ctx.strokeStyle = '#8f6332';
      ctx.beginPath();
      ctx.moveTo(100, 132);
      for (const plank of planks) {
        const p = this.pos(plank, alpha);
        ctx.lineTo(px(p.x), px(p.y) - 4);
      }
      ctx.lineTo(220, 132);
      ctx.stroke();
    }
    for (const body of world.bodies) {
      const tag = tagOf(body);
      const p = this.pos(body, alpha);
      if (tag?.kind === 'item') {
        if (tag.item === 'balsa') {
          ctx.fillStyle = INK;
          ctx.fillRect(px(p.x - 13), px(p.y - 5), 26, 10);
          ctx.fillStyle = '#c99a5a';
          ctx.fillRect(px(p.x - 12), px(p.y - 4), 24, 8);
          ctx.fillStyle = '#82582a';
          for (let i = -8; i <= 8; i += 6) ctx.fillRect(px(p.x + i), px(p.y - 4), 1, 8);
          continue;
        }
        const sprite = itemSprite(tag.item);
        ctx.drawImage(sprite, px(p.x - sprite.width / 2), px(p.y - sprite.height / 2));
      } else if (tag?.kind === 'plank') {
        ctx.fillStyle = INK;
        ctx.fillRect(px(p.x - 5), px(p.y - 5), 11, 4);
        ctx.fillStyle = '#c99a5a';
        ctx.fillRect(px(p.x - 4), px(p.y - 4), 9, 2);
      } else if (tag?.kind === 'trampoline') {
        ctx.fillStyle = INK;
        ctx.fillRect(px(body.x - 10), px(body.y - 3), 20, 3);
        ctx.fillStyle = '#b9a8ff';
        ctx.fillRect(px(body.x - 9), px(body.y - 3), 18, 2);
      }
    }
    if (game.balloon) this.balloon(game, alpha);
    if (game.drag) {
      const p = this.pos(game.drag.body, alpha);
      ctx.strokeStyle = LIME;
      ctx.setLineDash([2, 2]);
      ctx.beginPath();
      ctx.moveTo(px(p.x), px(p.y));
      ctx.lineTo(px(game.drag.cursor.x), px(game.drag.cursor.y));
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }

  private balloon(game: Game, alpha: number) {
    const ctx = this.ctx;
    const balloon = game.balloon!;
    const colour = BALLOON_COLOURS[balloon.artifact.colour];
    const ring = balloon.ring.map((body) => this.pos(body, alpha));
    const basket = this.pos(balloon.basket, alpha);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1;
    if (balloon.tether) {
      ctx.beginPath();
      ctx.moveTo(px(basket.x), px(basket.y));
      ctx.lineTo(px(balloon.stake.x), px(balloon.stake.y));
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(px(ring[2].x), px(ring[2].y));
    ctx.lineTo(px(basket.x - 3), px(basket.y - 3));
    ctx.moveTo(px(ring[3].x), px(ring[3].y));
    ctx.lineTo(px(basket.x + 3), px(basket.y - 3));
    ctx.stroke();
    ctx.fillStyle = colour;
    ctx.beginPath();
    ring.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Stripe and shine.
    const center = balloonCenter(balloon);
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.fillRect(px(center.x - 7), px(center.y - 7), 3, 5);
    if (balloon.artifact.parts.envelope === 'tela_encerada') {
      ctx.fillStyle = 'rgba(255, 226, 166, 0.7)';
      ctx.fillRect(px(center.x - 10), px(center.y), 20, 2);
    }
    if (game.flags.has('paint') && balloon.artifact.colour > 0) {
      ctx.fillStyle = VIOLET;
      ctx.fillRect(px(center.x + 2), px(center.y - 4), 2, 2);
      ctx.fillRect(px(center.x - 3), px(center.y + 4), 2, 2);
    }
    ctx.fillStyle = INK;
    ctx.fillRect(px(basket.x - 5), px(basket.y - 4), 10, 8);
    ctx.fillStyle = '#c99a5a';
    ctx.fillRect(px(basket.x - 4), px(basket.y - 3), 8, 6);
    if (game.npcs.get('michi').satisfied) {
      const cat = characterSprite(npcAppearance(game.npcs.get('michi').def), 0);
      ctx.drawImage(cat, px(basket.x - 6), px(basket.y - 11), 8, 6);
    }
  }

  // ───────────── characters ─────────────
  private npcs(game: Game, t: number) {
    const ctx = this.ctx;
    for (const npc of game.npcs.npcs) {
      if (npc.zone !== game.zone) continue;
      if (npc.id === 'mara') this.maraDef = npc.def;
      if (npc.id === 'mara' && game.ride) continue;
      const frame = npc.walking && !game.reducedMotion ? Math.floor(t * 6) % 2 : 0;
      const sprite = characterSprite(npcAppearance(npc.def), frame);
      const bob = !npc.walking && !game.reducedMotion && Math.sin(t * 2 + npc.x) > 0.6 ? 1 : 0;
      this.sprite(sprite, npc.x, npc.y + bob, npc.facing < 0);
      // Status bubble: ! still needs something, ♥ close friend.
      const bubbleY = px(npc.y - sprite.height - 6);
      if (!npc.satisfied) {
        ctx.fillStyle = PAPER;
        ctx.fillRect(px(npc.x) - 2, bubbleY - 1, 5, 7);
        ctx.fillStyle = VIOLET;
        ctx.fillRect(px(npc.x), bubbleY, 1, 3);
        ctx.fillRect(px(npc.x), bubbleY + 4, 1, 1);
      } else if (tierOf(npc.rel) === 2) {
        ctx.fillStyle = '#ff4f9a';
        ctx.fillRect(px(npc.x) - 2, bubbleY, 2, 2);
        ctx.fillRect(px(npc.x) + 1, bubbleY, 2, 2);
        ctx.fillRect(px(npc.x) - 1, bubbleY + 2, 3, 2);
      }
    }
  }

  private sprite(sprite: Canvas, x: number, feet: number, flip: boolean) {
    const ctx = this.ctx;
    const left = px(x - sprite.width / 2);
    const top = px(feet - sprite.height + 1);
    if (!flip) {
      ctx.drawImage(sprite, left, top);
      return;
    }
    ctx.save();
    ctx.translate(left + sprite.width, top);
    ctx.scale(-1, 1);
    ctx.drawImage(sprite, 0, 0);
    ctx.restore();
  }

  private player(game: Game, alpha: number) {
    const body = game.player.body;
    const p = this.pos(body, alpha);
    if (game.ride) this.canoe(p.x - 2, p.y + body.hh - 2, true);
    const moving = Math.abs(body.vx) > 10 && body.grounded;
    const frame = moving && !game.reducedMotion ? Math.floor(game.time * 8) % 2 : 0;
    const sprite = characterSprite(PLAYER_LOOK, frame);
    this.sprite(sprite, p.x, p.y + body.hh, game.player.facing < 0);
    const item = game.selectedItem();
    if (item && !game.ride) {
      const icon = itemSprite(item);
      this.ctx.globalAlpha = 0.9;
      this.ctx.drawImage(
        icon,
        px(p.x + game.player.facing * 5 - icon.width / 2),
        px(p.y - 1),
        6,
        6,
      );
      this.ctx.globalAlpha = 1;
    }
  }

  private particles(game: Game) {
    for (const particle of game.particles) {
      this.ctx.fillStyle = particle.color;
      this.ctx.fillRect(px(particle.x), px(particle.y), 2, 2);
    }
  }

  private glows(game: Game, alpha: number, night: number) {
    const ctx = this.ctx;
    const glow = (x: number, y: number, radius: number) => {
      const gradient = ctx.createRadialGradient(x, y, 1, x, y, radius);
      gradient.addColorStop(0, 'rgba(255, 230, 140, ' + night * 1.6 + ')');
      gradient.addColorStop(1, 'rgba(255, 230, 140, 0)');
      ctx.fillStyle = gradient;
      ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
    };
    for (const body of game.world.bodies) {
      const tag = tagOf(body);
      if (tag?.kind === 'item' && (ITEMS[tag.item]?.tags.light ?? 0) >= 2) glow(body.x, body.y, 16);
    }
    if (game.balloon && game.balloon.artifact.light > 0) {
      const center = balloonCenter(game.balloon);
      glow(center.x, center.y, 18 + game.balloon.artifact.light * 8);
    }
    const fogon = game.active.def.stations.find((station) => station.id === 'fogon');
    if (fogon) glow(fogon.x, fogon.y - 12, 22);
    void alpha;
  }

  private promptMarker(game: Game, t: number) {
    const prompt = game.prompt;
    if (!prompt || game.modal || game.ride) return;
    let x = 0;
    let y = 0;
    if (prompt.npc) {
      x = prompt.npc.x;
      y = prompt.npc.y - 22;
    } else if (prompt.station) {
      x = prompt.station.x;
      y = prompt.station.y - prompt.station.h - 8;
    } else if (prompt.body) {
      x = prompt.body.x;
      y = prompt.body.y - 10;
    }
    const bounce = game.reducedMotion ? 0 : Math.round(Math.sin(t * 6));
    const ctx = this.ctx;
    ctx.fillStyle = LIME;
    ctx.fillRect(px(x) - 2, px(y) + bounce, 5, 2);
    ctx.fillRect(px(x) - 1, px(y) + 2 + bounce, 3, 1);
    ctx.fillRect(px(x), px(y) + 3 + bounce, 1, 1);
  }

  // ───────────── debug ─────────────
  private debug(game: Game) {
    const ctx = this.ctx;
    const world = game.world;
    ctx.lineWidth = 1;
    ctx.fillStyle = 'rgba(255, 210, 63, 0.12)';
    const size = world.hash.cellSize;
    world.hash.forEachCell((cx, cy) => ctx.fillRect(cx * size, cy * size, size, size));
    for (const region of world.water) {
      ctx.strokeStyle = '#4aa8ff';
      ctx.strokeRect(region.x + 0.5, region.y + 0.5, region.w, region.h);
    }
    for (const region of world.wind) {
      ctx.strokeStyle = '#7bd3ff';
      ctx.setLineDash([3, 3]);
      ctx.strokeRect(region.x + 0.5, region.y + 0.5, region.w - 1, region.h);
      ctx.setLineDash([]);
    }
    for (const body of world.bodies) {
      ctx.strokeStyle = body.isStatic ? '#4fb0ff' : body.sleeping ? '#8a8a9a' : '#3ddc84';
      ctx.strokeRect(
        px(body.x - body.hw) + 0.5,
        px(body.y - body.hh) + 0.5,
        body.hw * 2,
        body.hh * 2,
      );
    }
    ctx.strokeStyle = '#ff4f9a';
    for (const contact of world.contacts) {
      ctx.beginPath();
      ctx.moveTo(contact.a.x, contact.a.y);
      ctx.lineTo(contact.a.x + contact.nx * 6, contact.a.y + contact.ny * 6);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.6)';
    for (const constraint of world.distanceConstraints()) {
      ctx.beginPath();
      ctx.moveTo(constraint.a.x, constraint.a.y);
      ctx.lineTo(constraint.b.x, constraint.b.y);
      ctx.stroke();
    }
    for (const npc of game.npcs.npcs) {
      if (npc.zone !== game.zone) continue;
      ctx.fillStyle = '#ff4f9a';
      if (npc.targetZone === game.zone)
        ctx.fillRect(px(npc.targetX) - 1, px(npc.targetY ?? npc.y) - 1, 3, 3);
    }
  }
}
