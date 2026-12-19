/** Item catalogue: elemental tags drive recipes; physical fields drive the simulation. */
export const TAGS = ['heat', 'wet', 'light', 'elastic', 'air', 'sweet', 'fiber', 'earth'] as const;
export type Tag = (typeof TAGS)[number];
export type Tags = Partial<Record<Tag, number>>;
export type IconShape =
  | 'round'
  | 'drop'
  | 'jar'
  | 'leaf'
  | 'square'
  | 'flame'
  | 'cloud'
  | 'coil'
  | 'star'
  | 'cloth'
  | 'stick';

export interface ItemDef {
  id: string;
  name: { es: string; en: string };
  tags: Tags;
  /** Collision radius in pixels. */
  radius: number;
  /** Relative to water: below 1 floats. */
  density: number;
  restitution: number;
  /** Fraction of gravity cancelled (airy items drift, above 1 rises). */
  lift: number;
  icon: IconShape;
  /** [main, highlight, shadow] */
  colors: [string, string, string];
  /** Base price in buttons. */
  value: number;
  kind: 'base' | 'crafted' | 'rule' | 'rare';
}

const item = (
  id: string,
  es: string,
  en: string,
  tags: Tags,
  icon: IconShape,
  colors: [string, string, string],
  physics: Partial<Pick<ItemDef, 'radius' | 'density' | 'restitution' | 'lift' | 'value'>> = {},
  kind: ItemDef['kind'] = 'base',
): ItemDef => ({
  id,
  name: { es, en },
  tags,
  icon,
  colors,
  radius: physics.radius ?? 4,
  density: physics.density ?? 1.2,
  restitution: physics.restitution ?? 0.15,
  lift: physics.lift ?? 0,
  value: physics.value ?? 2,
  kind,
});

const base: ItemDef[] = [
  item('agua', 'Agua', 'Water', { wet: 2 }, 'drop', ['#4aa8ff', '#bfe3ff', '#2a62c9'], {
    density: 1,
    value: 1,
  }),
  item(
    'brasa',
    'Brasa',
    'Ember',
    { heat: 3, light: 1 },
    'flame',
    ['#ff8a3d', '#ffe066', '#c9402a'],
    { density: 0.9, value: 1 },
  ),
  item(
    'resina',
    'Resina',
    'Resin',
    { elastic: 1, earth: 1 },
    'drop',
    ['#e0a13a', '#ffd88a', '#9c5f1c'],
    { value: 2 },
  ),
  item('tela', 'Tela', 'Cloth', { fiber: 3 }, 'cloth', ['#f2efe6', '#ffffff', '#b9b2a0'], {
    density: 0.6,
    value: 5,
  }),
  item(
    'hilo',
    'Hilo',
    'Thread',
    { fiber: 1, elastic: 1 },
    'coil',
    ['#f0d2a8', '#fff1dc', '#b48b5e'],
    { density: 0.7, radius: 3, value: 2 },
  ),
  item(
    'flor',
    'Flor',
    'Flower',
    { sweet: 1, light: 1 },
    'star',
    ['#ff6fa8', '#ffd0e4', '#c23f78'],
    { density: 0.5, radius: 3, value: 1 },
  ),
  item(
    'flor_luz',
    'Flor luminosa',
    'Glow flower',
    { light: 2, sweet: 1 },
    'star',
    ['#ffe45e', '#fffbd0', '#d1a01c'],
    { density: 0.5, radius: 3, value: 4 },
  ),
  item(
    'naranja',
    'Naranja',
    'Orange',
    { sweet: 2, wet: 1 },
    'round',
    ['#ff9f1c', '#ffd08a', '#c96a00'],
    { density: 0.9, restitution: 0.35, value: 2 },
  ),
  item(
    'miel',
    'Miel',
    'Honey',
    { sweet: 3, elastic: 1 },
    'jar',
    ['#ffb627', '#ffe29a', '#b97400'],
    { density: 1.4, value: 4 },
  ),
  item('corcho', 'Corcho', 'Cork', { air: 1 }, 'square', ['#c08a52', '#e6bb87', '#7d5530'], {
    density: 0.25,
    radius: 4,
    value: 2,
  }),
  item(
    'arcilla',
    'Arcilla',
    'Clay',
    { earth: 2, wet: 1 },
    'round',
    ['#b5654a', '#d99a7f', '#7a3b28'],
    { density: 2, value: 1 },
  ),
  item(
    'ramita',
    'Ramita',
    'Twig',
    { fiber: 1, earth: 1 },
    'stick',
    ['#8a5a32', '#b9875a', '#5c3a1e'],
    { density: 0.6, radius: 4, value: 1 },
  ),
  item('sal', 'Sal', 'Salt', { earth: 1, light: 1 }, 'jar', ['#e8f1ff', '#ffffff', '#9fb2cc'], {
    density: 1.6,
    value: 2,
  }),
  item(
    'chipa',
    'Chipa',
    'Chipa',
    { sweet: 1, heat: 1, earth: 1 },
    'round',
    ['#f3c76b', '#ffe8b0', '#b98a2c'],
    { density: 0.8, restitution: 0.3, value: 3 },
  ),
  item('leche', 'Leche', 'Milk', { wet: 1, sweet: 1 }, 'jar', ['#fbfbff', '#ffffff', '#b8bfd6'], {
    density: 1.1,
    value: 2,
  }),
  item('frasco', 'Frasco', 'Jar', { earth: 1 }, 'jar', ['#bfe8e4', '#ffffff', '#6fa9a3'], {
    density: 1.3,
    value: 2,
  }),
];

const crafted: ItemDef[] = [
  item(
    'vapor',
    'Vapor',
    'Steam',
    { air: 2, wet: 1, heat: 1 },
    'cloud',
    ['#e9f3ff', '#ffffff', '#a9bcd6'],
    { density: 0.2, lift: 0.85, value: 3 },
    'crafted',
  ),
  item(
    'goma',
    'Goma',
    'Rubber',
    { elastic: 3 },
    'round',
    ['#7a5cff', '#b9a8ff', '#4a2fc0'],
    { density: 0.9, restitution: 0.92, value: 4 },
    'crafted',
  ),
  item(
    'cuerda',
    'Cuerda',
    'Rope',
    { fiber: 2, elastic: 1 },
    'coil',
    ['#d6a463', '#f3d3a1', '#8f6332'],
    { density: 0.8, value: 4 },
    'crafted',
  ),
  item(
    'cuerda_reforzada',
    'Cuerda reforzada',
    'Sturdy rope',
    { fiber: 3, elastic: 2 },
    'coil',
    ['#9f6b3a', '#d6a463', '#5f3a1a'],
    { density: 0.9, value: 7 },
    'crafted',
  ),
  item(
    'tinte_rosa',
    'Tinte rosa',
    'Pink dye',
    { wet: 1, light: 1 },
    'drop',
    ['#ff4f9a', '#ffb0d3', '#b3205f'],
    { value: 3 },
    'crafted',
  ),
  item(
    'tinte_naranja',
    'Tinte naranja',
    'Orange dye',
    { wet: 1, sweet: 1 },
    'drop',
    ['#ff8a00', '#ffc680', '#b35a00'],
    { value: 3 },
    'crafted',
  ),
  item(
    'tinte_brillante',
    'Tinte brillante',
    'Bright dye',
    { wet: 1, light: 2 },
    'drop',
    ['#ffe600', '#fff7a8', '#b8a100'],
    { value: 6 },
    'crafted',
  ),
  item(
    'farol',
    'Farol',
    'Lantern',
    { light: 3, heat: 1 },
    'jar',
    ['#ffcf3a', '#fff3b8', '#c98a00'],
    { density: 1, value: 6 },
    'crafted',
  ),
  item(
    'farol_suave',
    'Farol suave',
    'Soft lantern',
    { light: 3 },
    'jar',
    ['#c8ff7a', '#f2ffd6', '#7fb33a'],
    { density: 1, value: 7 },
    'crafted',
  ),
  item(
    'aire_dulce',
    'Aire dulce',
    'Sweet air',
    { air: 4, sweet: 1 },
    'cloud',
    ['#ffd6f0', '#ffffff', '#d48bb8'],
    { density: 0.1, lift: 1.2, value: 9 },
    'crafted',
  ),
  item(
    'tela_encerada',
    'Tela encerada',
    'Waxed cloth',
    { fiber: 3, air: 1 },
    'cloth',
    ['#ffe2a6', '#fff5dc', '#c9a35a'],
    { density: 0.5, value: 8 },
    'crafted',
  ),
  item(
    'tela_elastica',
    'Tela elástica',
    'Stretch cloth',
    { fiber: 2, elastic: 2 },
    'cloth',
    ['#b9a8ff', '#e6dfff', '#7a5cff'],
    { density: 0.6, value: 8 },
    'crafted',
  ),
  item(
    'burbujas',
    'Burbujas',
    'Bubbles',
    { air: 2, wet: 1, sweet: 1 },
    'cloud',
    ['#c9f3ff', '#ffffff', '#7fc3dc'],
    { density: 0.15, lift: 0.9, value: 4 },
    'crafted',
  ),
  item(
    'ladrillo',
    'Ladrillo',
    'Brick',
    { earth: 3 },
    'square',
    ['#c2553a', '#e08a6e', '#7d2f1c'],
    { density: 3, value: 2 },
    'crafted',
  ),
  item(
    'balsa',
    'Balsita',
    'Little raft',
    { air: 2, fiber: 1 },
    'stick',
    ['#c99a5a', '#efc890', '#82582a'],
    { density: 0.12, radius: 9, value: 4 },
    'crafted',
  ),
  item(
    'mermelada',
    'Mermelada',
    'Marmalade',
    { sweet: 4 },
    'jar',
    ['#ff7b1c', '#ffc08a', '#b84c00'],
    { density: 1.3, value: 7 },
    'crafted',
  ),
  item(
    'dulce_de_leche',
    'Dulce de leche',
    'Dulce de leche',
    { sweet: 4, elastic: 1 },
    'jar',
    ['#b8742e', '#e3b07a', '#7a4612'],
    { density: 1.3, value: 8 },
    'crafted',
  ),
];

const rules: ItemDef[] = [
  item(
    'vapor_denso',
    'Vapor denso',
    'Thick steam',
    { air: 3, wet: 1 },
    'cloud',
    ['#d7e6ff', '#ffffff', '#8ea8d6'],
    { density: 0.15, lift: 1, value: 5 },
    'rule',
  ),
  item(
    'burbuja_flotante',
    'Burbuja flotante',
    'Floating bubble',
    { air: 3, elastic: 1 },
    'cloud',
    ['#aef0ff', '#ffffff', '#59b9d6'],
    { density: 0.1, lift: 1.05, value: 6 },
    'rule',
  ),
  item(
    'pelota_saltarina',
    'Pelota saltarina',
    'Bouncy ball',
    { elastic: 3 },
    'round',
    ['#ff5d8f', '#ffb3c9', '#b3204e'],
    { density: 0.8, restitution: 0.95, value: 4 },
    'rule',
  ),
  item(
    'chispa',
    'Chispa de luz',
    'Light spark',
    { light: 2 },
    'star',
    ['#fff36b', '#ffffff', '#d6c21c'],
    { density: 0.3, lift: 0.5, value: 5 },
    'rule',
  ),
  item(
    'golosina',
    'Golosina',
    'Treat',
    { sweet: 3 },
    'round',
    ['#ff8fd1', '#ffd6ef', '#c2408a'],
    { value: 5 },
    'rule',
  ),
  item(
    'trenza',
    'Trenza',
    'Braid',
    { fiber: 3, elastic: 1 },
    'coil',
    ['#e8b86a', '#ffe0a8', '#a3742a'],
    { density: 0.8, value: 5 },
    'rule',
  ),
  item(
    'lastre',
    'Lastre',
    'Ballast',
    { earth: 3 },
    'square',
    ['#6f7480', '#a3a8b3', '#40444d'],
    { density: 3.5, value: 1 },
    'rule',
  ),
  item(
    'gota_gigante',
    'Gota gigante',
    'Giant drop',
    { wet: 3 },
    'drop',
    ['#2f8cff', '#a9d2ff', '#1a4fb3'],
    { density: 1, radius: 6, value: 2 },
    'rule',
  ),
];

const rares: ItemDef[] = [
  item(
    'confeti',
    'Confeti brillante',
    'Shiny confetti',
    { light: 1, air: 1 },
    'star',
    ['#ff6bd6', '#7af0ff', '#ffe45e'],
    { density: 0.2, lift: 0.7, value: 6 },
    'rare',
  ),
  item(
    'piedra_tarareante',
    'Piedra tarareante',
    'Humming stone',
    { earth: 2, light: 1 },
    'round',
    ['#8b95c9', '#c3cbf0', '#565f99'],
    { density: 2.2, value: 6 },
    'rare',
  ),
  item(
    'espuma_timida',
    'Espuma tímida',
    'Shy foam',
    { air: 1, wet: 1 },
    'cloud',
    ['#f3fff9', '#ffffff', '#a6d9c4'],
    { density: 0.3, lift: 0.6, value: 4 },
    'rare',
  ),
  item(
    'nube_bolsillo',
    'Nube de bolsillo',
    'Pocket cloud',
    { air: 3 },
    'cloud',
    ['#ffffff', '#ffffff', '#b6c4dd'],
    { density: 0.1, lift: 1.1, value: 9 },
    'rare',
  ),
  item(
    'semilla_saltarina',
    'Semilla saltarina',
    'Jumping seed',
    { elastic: 2, earth: 1 },
    'leaf',
    ['#7bd389', '#c7f5cf', '#3f8f4c'],
    { density: 0.7, restitution: 0.85, value: 5 },
    'rare',
  ),
  item(
    'cristal_azucar',
    'Cristal de azúcar',
    'Sugar crystal',
    { sweet: 2, light: 1 },
    'star',
    ['#ffe0f4', '#ffffff', '#d69ac0'],
    { density: 1.2, value: 6 },
    'rare',
  ),
  item(
    'boton_doble',
    'Botón doble',
    'Double button',
    { earth: 1 },
    'round',
    ['#ffd34d', '#fff0b0', '#b38a00'],
    { density: 1.5, radius: 3, value: 8 },
    'rare',
  ),
  item(
    'eco_frasco',
    'Eco en frasco',
    'Bottled echo',
    { air: 1, light: 1 },
    'jar',
    ['#cdb8ff', '#f0e8ff', '#7d62d6'],
    { density: 0.6, value: 7 },
    'rare',
  ),
];

export const ITEMS: Record<string, ItemDef> = Object.fromEntries(
  [...base, ...crafted, ...rules, ...rares].map((def) => [def.id, def]),
);
export const RARE_POOL = rares.map((def) => def.id);
export const getItem = (id: string) => ITEMS[id];

export function sumTags(ids: readonly string[]): Record<Tag, number> {
  const total = Object.fromEntries(TAGS.map((tag) => [tag, 0])) as Record<Tag, number>;
  for (const id of ids) {
    const def = ITEMS[id];
    if (!def) continue;
    for (const tag of TAGS) total[tag] += def.tags[tag] ?? 0;
  }
  return total;
}
