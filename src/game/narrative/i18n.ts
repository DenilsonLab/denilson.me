export type Lang = 'es' | 'en';
export interface Text {
  es: string;
  en: string;
}
export const tx = (es: string, en: string): Text => ({ es, en });
export const tr = (text: Text, lang: Lang) => text[lang];

/** Fills {name} placeholders. */
export const fill = (text: string, values: Record<string, string | number>) =>
  text.replace(/\{(\w+)\}/g, (_, key: string) => String(values[key] ?? ''));

export const UI = {
  zones: {
    huerta: tx('Huerta', 'Orchard'),
    arroyo: tx('Arroyo', 'Creek'),
    taller: tx('Taller', 'Workshop'),
    plaza: tx('Plaza', 'Square'),
    colina: tx('Colina', 'Hill'),
  },
  stations: {
    barril: tx('Barril de agua', 'Water barrel'),
    fogon: tx('Fogón', 'Hearth'),
    mesa: tx('Mesa de mezclas', 'Mixing table'),
    banco: tx('Banco de armado', 'Assembly bench'),
    naranjo: tx('Naranjo', 'Orange tree'),
    flores: tx('Flores', 'Flowers'),
    pino: tx('Pino resinoso', 'Resin pine'),
    fuente: tx('Fuente', 'Fountain'),
    postes: tx('Postes del puente', 'Bridge posts'),
    marco: tx('Marco de ramas', 'Branch frame'),
    plataforma: tx('Plataforma de lanzamiento', 'Launch pad'),
    arcilla: tx('Barranco de arcilla', 'Clay bank'),
    carrete: tx('Carrete de hilo', 'Thread spool'),
  },
  verbs: {
    talk: tx('Hablar con {name}', 'Talk to {name}'),
    use: tx('Usar: {name}', 'Use: {name}'),
    take: tx('Tomar {item} · {name}', 'Take {item} · {name}'),
    pick: tx('Recoger {name}', 'Pick up {name}'),
  },
};
