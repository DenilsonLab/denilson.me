/**
 * Multi-axis ending state and its compact code.
 *
 * Every axis is a digit in a mixed-radix number:
 *   N = Σ digit_i × Π_{j<i} radix_j
 * The space is 3^9 (NPC tiers) × 2·4·3·3·5 (artifact) × 3^5 (zone chaos)
 *   × 3 (economy) × 4 (style) × 3 (timing) = 61 987 278 240 combinations.
 * N is written in Crockford base-32 with a check symbol: GLB-XXXX-XXXX-C.
 */
export interface EndingAxes {
  /** CAST order, 0 distant · 1 friendly · 2 close. */
  npcTiers: number[];
  presented: number;
  lift: number;
  stability: number;
  light: number;
  colour: number;
  /** ZONE_ORDER, 0 calm · 1 lively · 2 chaotic. */
  chaos: number[];
  /** 0 broke · 1 comfortable · 2 thriving. */
  economy: number;
  /** 0 ingenuity · 1 community · 2 improvisation · 3 balance. */
  style: number;
  /** 0 early · 1 on time · 2 not presented. */
  timing: number;
}

export const NPC_COUNT = 9;
export const ZONE_COUNT = 5;

export const RADICES = [
  ...Array<number>(NPC_COUNT).fill(3),
  2,
  4,
  3,
  3,
  5,
  ...Array<number>(ZONE_COUNT).fill(3),
  3,
  4,
  3,
];

export const TOTAL_COMBINATIONS = RADICES.reduce((total, radix) => total * radix, 1);

export function toDigits(axes: EndingAxes): number[] {
  return [
    ...axes.npcTiers,
    axes.presented,
    axes.lift,
    axes.stability,
    axes.light,
    axes.colour,
    ...axes.chaos,
    axes.economy,
    axes.style,
    axes.timing,
  ];
}

export function fromDigits(digits: number[]): EndingAxes {
  let index = 0;
  const take = (count: number) => digits.slice(index, (index += count));
  const npcTiers = take(NPC_COUNT);
  const [presented, lift, stability, light, colour] = take(5);
  const chaos = take(ZONE_COUNT);
  const [economy, style, timing] = take(3);
  return { npcTiers, presented, lift, stability, light, colour, chaos, economy, style, timing };
}

export function encodeNumber(axes: EndingAxes) {
  const digits = toDigits(axes);
  if (digits.length !== RADICES.length) throw new Error('Wrong axis count');
  let value = 0;
  let weight = 1;
  digits.forEach((digit, index) => {
    const radix = RADICES[index];
    if (!Number.isInteger(digit) || digit < 0 || digit >= radix)
      throw new Error('Axis ' + index + ' out of range');
    value += digit * weight;
    weight *= radix;
  });
  return value;
}

export function decodeNumber(value: number): EndingAxes {
  const digits = RADICES.map((radix) => {
    const digit = value % radix;
    value = Math.floor(value / radix);
    return digit;
  });
  return fromDigits(digits);
}

const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

export function encodeEnding(axes: EndingAxes) {
  let value = encodeNumber(axes);
  let body = '';
  for (let i = 0; i < 8; i++) {
    body = ALPHABET[value % 32] + body;
    value = Math.floor(value / 32);
  }
  const check = [...body].reduce(
    (sum, char, index) => sum + ALPHABET.indexOf(char) * (index + 1),
    0,
  );
  return 'GLB-' + body.slice(0, 4) + '-' + body.slice(4) + '-' + ALPHABET[check % 32];
}

export function decodeEnding(code: string): EndingAxes | null {
  const match = /^GLB-([0-9A-Z]{4})-([0-9A-Z]{4})-([0-9A-Z])$/.exec(code.trim().toUpperCase());
  if (!match) return null;
  const body = match[1] + match[2];
  if ([...body, match[3]].some((char) => !ALPHABET.includes(char))) return null;
  const check = [...body].reduce(
    (sum, char, index) => sum + ALPHABET.indexOf(char) * (index + 1),
    0,
  );
  if (ALPHABET[check % 32] !== match[3]) return null;
  const value = [...body].reduce((total, char) => total * 32 + ALPHABET.indexOf(char), 0);
  if (value >= TOTAL_COMBINATIONS) return null;
  return decodeNumber(value);
}
