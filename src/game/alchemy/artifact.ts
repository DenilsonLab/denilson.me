/**
 * The fair balloon. Parts come from the inventory; each slot accepts a family of
 * items and maps it to a tier. Tiers feed both the launch physics and the ending.
 */
export type SlotId = 'envelope' | 'gas' | 'rope' | 'light' | 'colour';

export const SLOT_ITEMS: Record<SlotId, Record<string, number>> = {
  envelope: { tela: 0, tela_encerada: 1, tela_elastica: 2 },
  gas: {
    vapor: 1,
    burbujas: 1,
    espuma_timida: 1,
    vapor_denso: 2,
    burbuja_flotante: 2,
    aire_dulce: 3,
    nube_bolsillo: 3,
  },
  rope: { hilo: 0, cuerda: 1, cuerda_reforzada: 2, trenza: 2 },
  light: { chispa: 1, farol: 1, confeti: 1, farol_suave: 2, eco_frasco: 1 },
  colour: { tinte_rosa: 1, tinte_naranja: 2, tinte_brillante: 3, confeti: 4, cristal_azucar: 4 },
};

export const REQUIRED: SlotId[] = ['envelope', 'gas', 'rope'];

export type Parts = Partial<Record<SlotId, string>>;

export interface Artifact {
  parts: Parts;
  /** 0–3 */
  lift: number;
  /** 0–2 */
  stability: number;
  /** 0–2 */
  light: number;
  /** 0–4 */
  colour: number;
}

export const fitsSlot = (slot: SlotId, item: string) => item in SLOT_ITEMS[slot];

export function assemble(parts: Parts): Artifact | null {
  for (const slot of REQUIRED) if (!parts[slot] || !fitsSlot(slot, parts[slot]!)) return null;
  const tier = (slot: SlotId) => (parts[slot] ? (SLOT_ITEMS[slot][parts[slot]!] ?? 0) : 0);
  const envelope = parts.envelope!;
  // Waxed cloth keeps the gas in; stretch cloth absorbs gusts.
  const lift = Math.min(3, tier('gas') + (envelope === 'tela_encerada' ? 1 : 0));
  const stability = Math.min(2, tier('rope') + (envelope === 'tela_elastica' ? 1 : 0));
  return { parts, lift, stability, light: tier('light'), colour: tier('colour') };
}
