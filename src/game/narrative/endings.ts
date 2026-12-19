import { ITEMS } from '../alchemy/items.ts';
import type { Artifact } from '../alchemy/artifact.ts';
import { CAST } from '../npcs/cast.ts';
import { tierOf, type NpcState } from '../npcs/npcSystem.ts';
import { ZONE_ORDER, type ZoneId } from '../world/zones.ts';
import { fill, tr, tx, type Lang, type Text } from './i18n.ts';
import { encodeEnding, type EndingAxes } from './state.ts';

/** A decision worth telling: the epilogue keeps the heaviest few. */
export interface Decision {
  key: string;
  hour: number;
  weight: number;
  npc?: string;
  item?: string;
}

export type StyleScores = { ingenuity: number; community: number; improvisation: number };

export interface EndingInput {
  npcs: NpcState[];
  artifact: Artifact | null;
  presented: boolean;
  presentedAt: number | null;
  chaos: Record<ZoneId, number>;
  buttons: number;
  style: StyleScores;
  decisions: Decision[];
  /** Height reached in the launch, in pixels (0 if not presented). */
  altitude: number;
}

export const chaosTier = (value: number) => (value < 1.5 ? 0 : value < 3.5 ? 1 : 2);
export const economyTier = (buttons: number) => (buttons < 5 ? 0 : buttons < 15 ? 1 : 2);

/** The dominant score wins; near ties (within 20 %) count as balance. */
export function styleOf(scores: StyleScores) {
  const values = [scores.ingenuity, scores.community, scores.improvisation];
  const best = Math.max(...values);
  if (best === 0) return 3;
  const close = values.filter((value) => value >= best * 0.8).length;
  return close > 1 ? 3 : values.indexOf(best);
}

export function axesFrom(input: EndingInput): EndingAxes {
  const art = input.presented ? input.artifact : null;
  const timing = !input.presented ? 2 : (input.presentedAt ?? 19) < 18.5 ? 0 : 1;
  return {
    npcTiers: CAST.map((def) => tierOf(input.npcs.find((npc) => npc.id === def.id)?.rel ?? 0)),
    presented: input.presented && input.artifact ? 1 : 0,
    lift: art?.lift ?? 0,
    stability: art?.stability ?? 0,
    light: art?.light ?? 0,
    colour: art?.colour ?? 0,
    chaos: ZONE_ORDER.map((zone) => chaosTier(input.chaos[zone])),
    economy: economyTier(input.buttons),
    style: styleOf(input.style),
    timing,
  };
}

const LIFT_WORDS = [
  tx('Terco', 'Stubborn'),
  tx('Saltarín', 'Hopping'),
  tx('Viajero', 'Wandering'),
  tx('Estelar', 'Starbound'),
];
const COLOUR_WORDS = [
  tx('Gris', 'Grey'),
  tx('Rosado', 'Pink'),
  tx('Mandarina', 'Tangerine'),
  tx('Brillante', 'Dazzling'),
  tx('Arcoíris', 'Rainbow'),
];
const LIGHT_WORDS = [
  tx('', ''),
  tx(' con farolito', ' with a little lantern'),
  tx(' de luz suave', ' of soft light'),
];

export const STYLE_NAMES = [
  tx('Ingenio', 'Ingenuity'),
  tx('Comunidad', 'Community'),
  tx('Improvisación', 'Improvisation'),
  tx('Equilibrio', 'Balance'),
];

const CAUSES: Record<string, Text> = {
  favour_rosa: tx(
    'Porque llevaste mermelada a Doña Rosa, hubo chipa para toda la colina.',
    'Because you brought Doña Rosa marmalade, the whole hill had chipa.',
  ),
  favour_tito: tx(
    'Porque reparaste la cometa de Tito, él sujetó tu globo en la ráfaga.',
    'Because you fixed Tito’s kite, he steadied your balloon in the gust.',
  ),
  favour_aurelio: tx(
    'Porque iluminaste el escenario, Don Aurelio pudo ver cada detalle.',
    'Because you lit the stage, Don Aurelio could see every detail.',
  ),
  favour_mara: tx(
    'Porque alimentaste a Mara, el arroyo dejó de ser un problema.',
    'Because you fed Mara, the creek stopped being a problem.',
  ),
  favour_lalo: tx(
    'Porque le diste un frasco a Lalo, la miel endulzó tu viaje.',
    'Because you gave Lalo a jar, honey sweetened your journey.',
  ),
  favour_nidia: tx(
    'Porque sorprendiste a la Profe Nidia, el recetario se llenó de pistas.',
    'Because you amazed Profe Nidia, your recipe book filled with hints.',
  ),
  favour_bruno: tx(
    'Porque arreglaste el bombo de Bruno, la plaza bailó en vez de discutir.',
    'Because you fixed Bruno’s drum, the square danced instead of squabbling.',
  ),
  favour_sol: tx(
    'Porque compartiste color con Sol, tu globo llevó su firma.',
    'Because you shared colour with Sol, your balloon carried her signature.',
  ),
  favour_michi: tx(
    'Porque le diste leche a Michi, volvió todo lo perdido (y algo más).',
    'Because you gave Michi milk, everything lost came back (and then some).',
  ),
  bridge: tx(
    'Porque tendiste un puente de cuerda, medio pueblo cruzó el arroyo por primera vez.',
    'Because you strung a rope bridge, half the town crossed the creek for the first time.',
  ),
  raft: tx(
    'Porque improvisaste una balsita, el arroyo se volvió un juego.',
    'Because you improvised a little raft, the creek became a game.',
  ),
  trampoline: tx(
    'Porque armaste un trampolín, los chicos del pueblo no paran de saltar.',
    'Because you built a trampoline, the town kids won’t stop bouncing.',
  ),
  rare: tx(
    'Porque mezclaste lo imposible, apareció {item} y nadie supo explicarlo.',
    'Because you mixed the impossible, {item} appeared and nobody could explain it.',
  ),
  splash: tx(
    'Porque te caíste al arroyo, Mara todavía se ríe del chapuzón.',
    'Because you fell into the creek, Mara still laughs about the splash.',
  ),
  theft: tx(
    'Porque Michi se llevó tu {item}, la tarde tuvo una persecución de más.',
    'Because Michi took your {item}, the afternoon had one chase too many.',
  ),
  cart: tx(
    'Porque subiste en la carreta de Don Aurelio, llegaste a tiempo con estilo.',
    'Because you rode Don Aurelio’s cart, you arrived on time and in style.',
  ),
  ferry: tx(
    'Porque cruzaste con Mara, conociste cada piedra del arroyo.',
    'Because you crossed with Mara, you learned every stone in the creek.',
  ),
  early: tx(
    'Porque presentaste temprano, el jurado tuvo tiempo de soñar.',
    'Because you presented early, the judges had time to dream.',
  ),
  late: tx(
    'Porque el globo no llegó a la exhibición, la feria terminó mirando el cielo vacío.',
    'Because the balloon never reached the show, the fair ended staring at an empty sky.',
  ),
};

const CHAOS_LINES = [
  tx(
    'El pueblo quedó tranquilo, como si nada hubiera pasado.',
    'The town stayed calm, as if nothing had happened.',
  ),
  tx(
    'El pueblo quedó animado y lleno de historias.',
    'The town was left lively and full of stories.',
  ),
  tx('El pueblo quedó patas arriba, pero sonriendo.', 'The town ended upside down, but smiling.'),
];

const CAMEOS: Record<string, Text> = {
  rosa: tx('Doña Rosa repartió chipa caliente.', 'Doña Rosa handed out warm chipa.'),
  tito: tx('Tito corrió detrás del globo con su cometa.', 'Tito chased the balloon with his kite.'),
  aurelio: tx(
    'Don Aurelio aplaudió sin soltar el sombrero.',
    'Don Aurelio applauded without letting go of his hat.',
  ),
  mara: tx('Mara silbó desde la orilla.', 'Mara whistled from the bank.'),
  lalo: tx('Lalo juró que las abejas también miraban.', 'Lalo swore the bees were watching too.'),
  nidia: tx(
    'La Profe Nidia tomó notas para la próxima clase.',
    'Profe Nidia took notes for her next class.',
  ),
  bruno: tx(
    'Bruno tocó un redoble en el momento justo.',
    'Bruno played a drumroll at just the right moment.',
  ),
  sol: tx(
    'Sol pintó el globo en su próximo mural.',
    'Sol painted the balloon into her next mural.',
  ),
  michi: tx('Michi viajó en la canasta, muy digna.', 'Michi rode in the basket, very dignified.'),
};

export interface Epilogue {
  code: string;
  axes: EndingAxes;
  title: string;
  verdict: string;
  causes: string[];
  cameos: string[];
  chaosLine: string;
  style: string;
}

export function artifactTitle(artifact: Artifact | null, lang: Lang) {
  if (!artifact) return tr(tx('La feria sin globo', 'The fair without a balloon'), lang);
  const name = lang === 'es' ? 'El Globo ' : 'The ';
  const lift = tr(LIFT_WORDS[artifact.lift], lang);
  const colour = tr(COLOUR_WORDS[artifact.colour], lang);
  const light = tr(LIGHT_WORDS[artifact.light], lang);
  return lang === 'es'
    ? name + lift + ' ' + colour + light
    : name + lift + ' ' + colour + ' Balloon' + light;
}

function verdictFor(input: EndingInput, axes: EndingAxes, lang: Lang) {
  if (!axes.presented)
    return tr(
      tx(
        'Nadie voló hoy… pero el pueblo ya habla del año que viene.',
        'Nothing flew today… but the town is already talking about next year.',
      ),
      lang,
    );
  const height = Math.round(input.altitude / 8);
  const score = axes.lift * 2 + axes.stability + axes.light + Math.min(axes.colour, 3);
  const line =
    score >= 9
      ? tx(
          'El jurado se quedó sin palabras: primer premio.',
          'The judges were speechless: first prize.',
        )
      : score >= 5
        ? tx(
            'Un vuelo hermoso: mención especial del jurado.',
            'A lovely flight: special mention from the judges.',
          )
        : tx(
            'Voló poquito, pero voló: aplausos de corazón.',
            'It barely flew, but it flew: heartfelt applause.',
          );
  return (
    fill(tr(tx('Subió {h} metros. ', 'It rose {h} metres. '), lang), { h: height }) + tr(line, lang)
  );
}

export function assembleEpilogue(input: EndingInput, lang: Lang): Epilogue {
  const axes = axesFrom(input);
  const decisions = [...input.decisions];
  if (axes.timing === 0) decisions.push({ key: 'early', hour: input.presentedAt ?? 0, weight: 5 });
  if (axes.timing === 2) decisions.push({ key: 'late', hour: 20, weight: 9 });
  // Strongest decisions first; ties go to the earliest (the cause precedes the effect).
  const seen = new Set<string>();
  const causes = decisions
    .sort((a, b) => b.weight - a.weight || a.hour - b.hour)
    .filter((decision) => CAUSES[decision.key] && !seen.has(decision.key) && seen.add(decision.key))
    .slice(0, 4)
    .map((decision) =>
      fill(tr(CAUSES[decision.key], lang), {
        item: decision.item ? tr(ITEMS[decision.item]?.name ?? tx('algo', 'something'), lang) : '',
      }),
    );
  const cameos = input.presented
    ? input.npcs
        .filter((npc) => tierOf(npc.rel) === 2 || (tierOf(npc.rel) === 1 && npc.zone === 'colina'))
        .map((npc) => tr(CAMEOS[npc.id], lang))
        .slice(0, 4)
    : [];
  const overall = Math.round(axes.chaos.reduce((sum, value) => sum + value, 0) / axes.chaos.length);
  return {
    code: encodeEnding(axes),
    axes,
    title: artifactTitle(input.presented ? input.artifact : null, lang),
    verdict: verdictFor(input, axes, lang),
    causes,
    cameos,
    chaosLine: tr(CHAOS_LINES[overall], lang),
    style: tr(STYLE_NAMES[axes.style], lang),
  };
}
