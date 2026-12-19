import { hashString } from '../engine/rng.ts';
import { ITEMS, RARE_POOL, sumTags, type Tag } from './items.ts';

/**
 * Mixing resolves in three layers, always deterministically:
 * 1. explicit recipes (exact multiset of ingredients),
 * 2. tag rules evaluated in priority order on the summed elemental tags,
 * 3. a hash of the sorted ingredients that picks a rare curiosity.
 */
export type MixMethod = 'recipe' | 'rule' | 'rare';
export interface MixResult {
  result: string;
  method: MixMethod;
  key: string;
}

export const recipeKey = (ids: readonly string[]) => [...ids].sort().join('+');

export const RECIPES: Record<string, string> = Object.fromEntries(
  (
    [
      [['agua', 'brasa'], 'vapor'],
      [['resina', 'brasa'], 'goma'],
      [['hilo', 'hilo'], 'cuerda'],
      [['cuerda', 'goma'], 'cuerda_reforzada'],
      [['hilo', 'resina'], 'cuerda'],
      [['flor', 'agua'], 'tinte_rosa'],
      [['naranja', 'agua'], 'tinte_naranja'],
      [['flor_luz', 'agua'], 'tinte_brillante'],
      [['flor', 'sal'], 'tinte_brillante'],
      [['frasco', 'brasa'], 'farol'],
      [['frasco', 'flor_luz'], 'farol_suave'],
      [['miel', 'vapor'], 'aire_dulce'],
      [['tela', 'resina'], 'tela_encerada'],
      [['tela', 'goma'], 'tela_elastica'],
      [['agua', 'miel'], 'burbujas'],
      [['arcilla', 'brasa'], 'ladrillo'],
      [['ramita', 'corcho'], 'balsa'],
      [['ramita', 'ramita', 'corcho'], 'balsa'],
      [['naranja', 'miel'], 'mermelada'],
      [['leche', 'miel'], 'dulce_de_leche'],
    ] as [string[], string][]
  ).map(([ids, result]) => [recipeKey(ids), result]),
);

interface Rule {
  result: string;
  test: (tags: Record<Tag, number>) => boolean;
}

/** Priority-ordered tag rules: the first match wins. */
export const RULES: Rule[] = [
  { result: 'vapor_denso', test: (t) => t.heat >= 2 && t.wet >= 2 },
  { result: 'burbuja_flotante', test: (t) => t.air >= 2 && t.elastic >= 1 },
  { result: 'pelota_saltarina', test: (t) => t.elastic >= 2 },
  { result: 'chispa', test: (t) => t.light >= 2 },
  { result: 'golosina', test: (t) => t.sweet >= 3 },
  { result: 'trenza', test: (t) => t.fiber >= 3 },
  { result: 'lastre', test: (t) => t.earth >= 3 },
  { result: 'gota_gigante', test: (t) => t.wet >= 3 },
];

export function mix(ids: readonly string[]): MixResult {
  if (ids.length < 2 || ids.length > 3) throw new Error('Mix needs two or three ingredients');
  for (const id of ids) if (!ITEMS[id]) throw new Error('Unknown item ' + id);
  const key = recipeKey(ids);
  const recipe = RECIPES[key];
  if (recipe) return { result: recipe, method: 'recipe', key };
  const tags = sumTags(ids);
  const rule = RULES.find((candidate) => candidate.test(tags));
  if (rule) return { result: rule.result, method: 'rule', key };
  return { result: RARE_POOL[hashString(key) % RARE_POOL.length], method: 'rare', key };
}

/** Recipes worth hinting about, as [ingredients, result]. */
export function recipeList() {
  return Object.entries(RECIPES).map(([key, result]) => [key.split('+'), result] as const);
}
