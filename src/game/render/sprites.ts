import { ITEMS, type IconShape } from '../alchemy/items.ts';
import type { Look, NpcDef } from '../npcs/cast.ts';
import { INK, LIME, VIOLET } from './palette.ts';

/**
 * Procedural pixel-art sprites. Masks use one character per pixel and are
 * baked once into small canvases with an automatic ink outline. A real sprite
 * sheet can replace any of them through SpriteSheet.
 */
export type Canvas = HTMLCanvasElement | OffscreenCanvas;
type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

export function makeCanvas(w: number, h: number): Canvas {
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w, h);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  return canvas;
}

/** Bakes a mask into a canvas; `.` is transparent and filled pixels get an ink outline. */
export function bake(mask: string[], colors: Record<string, string>, outline = true): Canvas {
  const h = mask.length + 2;
  const w = Math.max(...mask.map((row) => row.length)) + 2;
  const canvas = makeCanvas(w, h);
  const ctx = canvas.getContext('2d') as Ctx;
  const filled = (x: number, y: number) => {
    const char = mask[y - 1]?.[x - 1];
    return !!char && char !== '.';
  };
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      if (filled(x, y)) {
        const color = colors[mask[y - 1][x - 1]];
        if (!color) continue;
        ctx.fillStyle = color;
        ctx.fillRect(x, y, 1, 1);
      } else if (
        outline &&
        (filled(x - 1, y) || filled(x + 1, y) || filled(x, y - 1) || filled(x, y + 1))
      ) {
        ctx.fillStyle = INK;
        ctx.fillRect(x, y, 1, 1);
      }
    }
  return canvas;
}

/** Optional sheet support: frames laid out left to right, top to bottom. */
export class SpriteSheet {
  image: HTMLImageElement | Canvas;
  frameW: number;
  frameH: number;
  columns: number;
  constructor(image: HTMLImageElement | Canvas, frameW: number, frameH: number, columns: number) {
    this.image = image;
    this.frameW = frameW;
    this.frameH = frameH;
    this.columns = columns;
  }

  static async load(url: string, frameW: number, frameH: number) {
    const image = new Image();
    image.src = url;
    await image.decode();
    return new SpriteSheet(image, frameW, frameH, Math.floor(image.width / frameW));
  }

  draw(ctx: CanvasRenderingContext2D, frame: number, x: number, y: number, flip = false) {
    const sx = (frame % this.columns) * this.frameW;
    const sy = Math.floor(frame / this.columns) * this.frameH;
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y));
    if (flip) ctx.scale(-1, 1);
    ctx.drawImage(
      this.image,
      sx,
      sy,
      this.frameW,
      this.frameH,
      flip ? -this.frameW : 0,
      0,
      this.frameW,
      this.frameH,
    );
    ctx.restore();
  }
}

const ICONS: Record<IconShape, string[]> = {
  round: ['..aaa..', '.abbaa.', 'abaaaac', 'aaaaaac', 'aaaaacc', '.aaccc.', '..ccc..'],
  drop: ['...a...', '..aba..', '..aba..', '.abaaa.', 'abaaaac', 'aaaaacc', '.accc..'],
  jar: ['.ccccc.', '..aaa..', '.abbba.', '.abaaa.', '.aaaac.', '.aaacc.', '..ccc..'],
  leaf: ['....aa.', '..abaa.', '.abaac.', 'abaacc.', 'aaacc..', '.acc...', 'c......'],
  square: ['aaaaaaa', 'abbbbac', 'abaaaac', 'abaaaac', 'abaaaac', 'aaaaacc', 'acccccc'],
  flame: ['...b...', '..bb...', '..bab..', '.babba.', '.aabaa.', 'caaaaac', '.ccccc.'],
  cloud: ['..bb...', '.bbbbb.', 'bbaaabb', 'baaaaab', 'aaaaaaa', '.aaccc.', '.......'],
  coil: ['.aaaaa.', 'abbbbba', 'acccca.', '.aaaaa.', 'abbbbba', 'accccca', '.aaaaa.'],
  star: ['...a...', '..aba..', 'aabbbaa', '.abbba.', '.aacaa.', '.ac.ca.', 'c.....c'],
  cloth: ['abbbbba', 'abaaaba', 'aaaaaaa', 'aabaaac', 'aaaaaac', 'acaacac', '.c.c.c.'],
  stick: ['......a', '.....ab', '....abc', '...abc.', '..abc..', '.abc...', 'acc....'],
};

const itemCache = new Map<string, Canvas>();
export function itemSprite(id: string): Canvas {
  let sprite = itemCache.get(id);
  if (!sprite) {
    const def = ITEMS[id];
    const [a, b, c] = def.colors;
    sprite = bake(ICONS[def.icon], { a, b, c });
    itemCache.set(id, sprite);
  }
  return sprite;
}

const BODY = [
  '...hhhh...',
  '..hhhhhh..',
  '..hssssh..',
  '..sessess.',
  '..ssssss..',
  '...ssss...',
  '..tttttt..',
  '.tttttttt.',
  '.sttttttts',
  '..tttttt..',
  '..tttttt..',
  '..pppppp..',
];
const LEGS = [
  ['..pp..pp..', '..pp..pp..', '..kk..kk..'],
  ['..pp...pp.', '.pp....pp.', '.kk.....kk'],
];

/** Accessory overlays: rows replaced from the top of the body mask. */
const LOOKS: Partial<Record<Look, { rows: Record<number, string> }>> = {
  hat: { rows: { 0: '..aaaaaa..', 1: '.aaaaaaaa.' } },
  cap: { rows: { 0: '..aaaaa...', 1: '..aaaaaaaa' } },
  beret: { rows: { 0: '..aaaaaa..', 1: '.aaaaaaa..' } },
  veil: { rows: { 0: '..wwwwww..', 1: '.wwwwwwww.', 2: '.wsssssw..' } },
  glasses: { rows: { 3: '..aeaaeas.' } },
  scarf: { rows: { 6: '..aaaaaa..', 7: '.taaaaaat.' } },
  apron: { rows: { 8: '.stwwwwtts', 9: '..twwwwt..', 10: '..twwwwt..' } },
  paint: { rows: { 7: '.tatttatt.', 9: '..ttattt..', 10: '..tttta...' } },
};

const CAT = [
  [
    '.a...a....',
    '.aa.aa....',
    '.aeaea...a',
    '.aaaaa...a',
    '..aaaaaaaa',
    '..aaaaaaa.',
    '..a.a.a.a.',
  ],
  [
    '.a...a....',
    '.aa.aa...a',
    '.aeaea...a',
    '.aaaaa..a.',
    '..aaaaaaa.',
    '..aaaaaaa.',
    '.a..a.a..a',
  ],
];

export interface Appearance {
  look: Look | 'player';
  colors: { skin: string; shirt: string; accent: string; hair: string };
}

const charCache = new Map<string, Canvas>();
export function characterSprite(appearance: Appearance, frame: number): Canvas {
  const key = appearance.look + appearance.colors.shirt + appearance.colors.hair + frame;
  let sprite = charCache.get(key);
  if (sprite) return sprite;
  const { skin, shirt, accent, hair } = appearance.colors;
  if (appearance.look === 'cat') {
    sprite = bake(CAT[frame % 2], { a: skin, e: INK });
  } else {
    const mask = [...BODY, ...LEGS[frame % 2]];
    const look = appearance.look === 'player' ? LOOKS.cap : LOOKS[appearance.look];
    if (look) for (const [row, value] of Object.entries(look.rows)) mask[Number(row)] = value;
    sprite = bake(mask, {
      h: hair,
      s: skin,
      e: INK,
      t: shirt,
      a: accent,
      p: appearance.look === 'player' ? INK : mixPants(shirt),
      w: '#ffffff',
      k: INK,
    });
  }
  charCache.set(key, sprite);
  return sprite;
}

const mixPants = (shirt: string) => (shirt === '#ffd23f' ? '#3d3a8c' : '#4a3f63');

export const PLAYER_LOOK: Appearance = {
  look: 'player',
  colors: { skin: '#e8b48a', shirt: VIOLET, accent: LIME, hair: '#3a2416' },
};

export const npcAppearance = (def: NpcDef): Appearance => ({ look: def.look, colors: def.colors });
