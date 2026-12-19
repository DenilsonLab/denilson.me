import { tx, type Text } from '../narrative/i18n.ts';
import type { Tag } from '../alchemy/items.ts';
import type { ZoneId } from '../world/zones.ts';

/** One stop of an hourly routine: from `hour` on, the NPC heads to zone/x. */
export interface RoutineStop {
  hour: number;
  zone: ZoneId;
  x: number;
  y?: number;
}

export interface Reward {
  items?: string[];
  buttons?: number;
  flag?: string;
}

export type Look =
  | 'apron'
  | 'cap'
  | 'hat'
  | 'scarf'
  | 'veil'
  | 'glasses'
  | 'beret'
  | 'paint'
  | 'cat';

export interface NpcDef {
  id: string;
  name: string;
  role: Text;
  look: Look;
  colors: { skin: string; shirt: string; accent: string; hair: string };
  routine: RoutineStop[];
  /** First entry is the ideal gift; the others are accepted too. */
  needs: string[];
  likes: Tag[];
  dislikes: Tag[];
  sells: { item: string; base: number }[];
  buys: { item: string; base: number }[];
  reward: Reward;
  lines: {
    greet: [Text, Text, Text];
    hint: Text;
    thanks: Text;
    after: Text;
  };
}

export const CAST: NpcDef[] = [
  {
    id: 'rosa',
    name: 'Doña Rosa',
    role: tx('vende chipa en la plaza', 'sells chipa at the square'),
    look: 'apron',
    colors: { skin: '#c98b5e', shirt: '#ff7a59', accent: '#fff3e0', hair: '#3b2a2a' },
    routine: [{ hour: 8, zone: 'plaza', x: 70 }],
    needs: ['mermelada', 'dulce_de_leche'],
    likes: ['sweet'],
    dislikes: ['earth'],
    sells: [
      { item: 'chipa', base: 3 },
      { item: 'leche', base: 2 },
    ],
    buys: [
      { item: 'naranja', base: 2 },
      { item: 'mermelada', base: 7 },
    ],
    reward: { items: ['chipa', 'chipa'], flag: 'rosaChipas' },
    lines: {
      greet: [
        tx(
          'Mm. Las chipas no se venden solas, ¿eh?',
          'Hm. Chipas don’t sell themselves, you know.',
        ),
        tx('¡Buen día! Hoy huele a feria.', 'Good morning! It smells like fair day.'),
        tx(
          '¡Mi cliente favorito! Siempre hay chipa para vos.',
          'My favourite customer! There’s always chipa for you.',
        ),
      ],
      hint: tx(
        'Si tuviera algo dulce de naranja para rellenar…',
        'If only I had something sweet and orange for filling…',
      ),
      thanks: tx(
        '¡Mermelada! Esta noche llevo chipas para todos.',
        'Marmalade! Tonight I’m bringing chipas for everyone.',
      ),
      after: tx(
        'La canasta de chipas ya está lista para la colina.',
        'The chipa basket is ready for the hill.',
      ),
    },
  },
  {
    id: 'tito',
    name: 'Tito',
    role: tx('vuela su cometa en la colina', 'flies his kite on the hill'),
    look: 'cap',
    colors: { skin: '#e0a878', shirt: '#4fb0ff', accent: '#ffd23f', hair: '#2b1d14' },
    routine: [
      { hour: 8, zone: 'colina', x: 300, y: 104 },
      { hour: 12, zone: 'plaza', x: 100 },
      { hour: 13.5, zone: 'colina', x: 300, y: 104 },
    ],
    needs: ['cuerda', 'cuerda_reforzada', 'trenza'],
    likes: ['air', 'elastic'],
    dislikes: ['wet'],
    sells: [],
    buys: [],
    reward: { items: ['tela'], flag: 'titoRope' },
    lines: {
      greet: [
        tx('Mi cometa se escapó otra vez…', 'My kite got away again…'),
        tx(
          '¿Viste cómo sopla arriba? ¡Ideal para volar cosas!',
          'Feel the wind up there? Perfect for flying things!',
        ),
        tx(
          '¡Socio! Te guardo el mejor lugar en la colina.',
          'Partner! I’ll save you the best spot on the hill.',
        ),
      ],
      hint: tx(
        'Necesito una cuerda de verdad, el hilo se corta.',
        'I need a real rope, thread just snaps.',
      ),
      thanks: tx(
        '¡Cuerda! Te dejo una escalerita y esta tela vieja de cometa.',
        'Rope! I’ll hang a little ladder for you, and take this old kite cloth.',
      ),
      after: tx(
        'Cuando sople fuerte, yo sostengo tu globo.',
        'When the wind picks up, I’ll hold your balloon.',
      ),
    },
  },
  {
    id: 'aurelio',
    name: 'Don Aurelio',
    role: tx('organiza la feria y es jurado', 'runs the fair and judges it'),
    look: 'hat',
    colors: { skin: '#b97a52', shirt: '#5b4bd6', accent: '#2d2440', hair: '#d9d9d9' },
    routine: [
      { hour: 8, zone: 'plaza', x: 286 },
      { hour: 16, zone: 'colina', x: 216, y: 104 },
    ],
    needs: ['farol', 'farol_suave', 'chispa'],
    likes: ['light'],
    dislikes: ['wet'],
    sells: [],
    buys: [],
    reward: { buttons: 6, flag: 'aurelioCart' },
    lines: {
      greet: [
        tx(
          'La exhibición es a las 19:00. Puntual, por favor.',
          'The exhibition starts at 19:00. Be on time, please.',
        ),
        tx(
          'Este año quiero ver un globo que vuele de verdad.',
          'This year I want to see a balloon that truly flies.',
        ),
        tx('Querido inventor: el escenario es tuyo.', 'Dear inventor: the stage is yours.'),
      ],
      hint: tx(
        'Al atardecer no se va a ver nada sin una luz.',
        'At dusk nobody will see a thing without a light.',
      ),
      thanks: tx(
        '¡Una luz! Tomá unos botones, y mi carreta queda a tu servicio.',
        'A light! Take a few buttons, and my cart is at your service.',
      ),
      after: tx(
        'Si querés, mi carreta te sube a la colina.',
        'If you like, my cart can take you up the hill.',
      ),
    },
  },
  {
    id: 'mara',
    name: 'Mara',
    role: tx('cruza gente por el arroyo', 'ferries people across the creek'),
    look: 'scarf',
    colors: { skin: '#8d5a3b', shirt: '#2ec4b6', accent: '#ffe066', hair: '#1a1a1a' },
    routine: [{ hour: 8, zone: 'arroyo', x: 236, y: 136 }],
    needs: ['chipa', 'mermelada', 'golosina'],
    likes: ['sweet', 'heat'],
    dislikes: ['earth'],
    sells: [],
    buys: [{ item: 'arcilla', base: 1 }],
    reward: { items: ['corcho', 'corcho'], flag: 'ferryFree' },
    lines: {
      greet: [
        tx(
          'El arroyo hoy corre fuerte. Cruzar cuesta.',
          'The creek runs strong today. Crossing costs.',
        ),
        tx('¿Vas a la huerta? Mi canoa está lista.', 'Off to the orchard? My canoe is ready.'),
        tx('¡Subí, subí! Para vos el viaje es gratis.', 'Hop in! For you the ride is free.'),
      ],
      hint: tx('Remar desde temprano da un hambre…', 'Rowing since dawn makes a person hungry…'),
      thanks: tx(
        '¡Chipa calentita! Desde ahora cruzás gratis. Tomá estos corchos.',
        'Warm chipa! From now on you ride free. Have these corks.',
      ),
      after: tx(
        'Los corchos flotan solos. Ideal para balsitas.',
        'Corks float on their own. Great for little rafts.',
      ),
    },
  },
  {
    id: 'lalo',
    name: 'Lalo',
    role: tx('cuida las abejas de la huerta', 'keeps the orchard bees'),
    look: 'veil',
    colors: { skin: '#d49a6a', shirt: '#f2c14e', accent: '#ffffff', hair: '#6b4a2b' },
    routine: [
      { hour: 8, zone: 'huerta', x: 286 },
      { hour: 14, zone: 'plaza', x: 40 },
      { hour: 16, zone: 'huerta', x: 286 },
    ],
    needs: ['frasco'],
    likes: ['sweet', 'light'],
    dislikes: ['heat'],
    sells: [{ item: 'miel', base: 4 }],
    buys: [{ item: 'flor', base: 1 }],
    reward: { items: ['miel', 'miel'], flag: 'ladder' },
    lines: {
      greet: [
        tx('Bzz. Cuidado con las abejas, son tímidas.', 'Bzz. Careful with the bees, they’re shy.'),
        tx(
          'Las flores de arriba del ceibo brillan. ¡Raro!',
          'The flowers up in the ceibo glow. Odd!',
        ),
        tx('Te dejé la escalera puesta, vecino.', 'I left the ladder up for you, neighbour.'),
      ],
      hint: tx(
        'Tengo miel de sobra y ningún frasco.',
        'I have plenty of honey and no jars at all.',
      ),
      thanks: tx(
        '¡Un frasco! Ahí tenés miel. Y te apoyo la escalera al ceibo.',
        'A jar! Here’s honey. And I’ll lean the ladder on the ceibo for you.',
      ),
      after: tx(
        'Miel con vapor hace un aire dulce que sube solito.',
        'Honey with steam makes a sweet air that rises by itself.',
      ),
    },
  },
  {
    id: 'nidia',
    name: 'Profe Nidia',
    role: tx('profesora de ciencias', 'science teacher'),
    look: 'glasses',
    colors: { skin: '#e6b48a', shirt: '#7bd389', accent: '#264653', hair: '#9b5de5' },
    routine: [
      { hour: 8, zone: 'taller', x: 108 },
      { hour: 11, zone: 'arroyo', x: 60, y: 136 },
      { hour: 14, zone: 'plaza', x: 150 },
    ],
    needs: [
      'tinte_brillante',
      'tinte_rosa',
      'tinte_naranja',
      'confeti',
      'piedra_tarareante',
      'eco_frasco',
      'nube_bolsillo',
      'cristal_azucar',
      'espuma_timida',
      'semilla_saltarina',
      'boton_doble',
    ],
    likes: ['light', 'wet'],
    dislikes: [],
    sells: [],
    buys: [],
    reward: { buttons: 4, flag: 'hints' },
    lines: {
      greet: [
        tx('Observá primero, mezclá después.', 'Observe first, mix later.'),
        tx(
          'Calor más humedad: ¿qué creés que pasa?',
          'Heat plus moisture: what do you think happens?',
        ),
        tx(
          '¡Mi mejor estudiante! Te anoté pistas en el recetario.',
          'My best student! I wrote hints in your recipe book.',
        ),
      ],
      hint: tx(
        'Para la clase me vendría bien un tinte… o algo rarísimo.',
        'For class I could use a dye… or something truly strange.',
      ),
      thanks: tx(
        '¡Fascinante! Te anoto pistas en el recetario.',
        'Fascinating! I’ll add hints to your recipe book.',
      ),
      after: tx(
        'Fijate el recetario: dejé pistas con signos de pregunta.',
        'Check the recipe book: I left hints with question marks.',
      ),
    },
  },
  {
    id: 'bruno',
    name: 'Bruno',
    role: tx('músico del escenario', 'stage musician'),
    look: 'beret',
    colors: { skin: '#7a4a2e', shirt: '#ef476f', accent: '#1b1b3a', hair: '#111111' },
    routine: [
      { hour: 8, zone: 'plaza', x: 230, y: 136 },
      { hour: 17, zone: 'colina', x: 160, y: 104 },
    ],
    needs: ['goma', 'pelota_saltarina', 'tela_elastica'],
    likes: ['elastic', 'air'],
    dislikes: ['earth'],
    sells: [],
    buys: [],
    reward: { flag: 'music' },
    lines: {
      greet: [
        tx(
          'Mi bombo se rompió. Sin ritmo, todo es caos.',
          'My drum broke. Without rhythm, everything is chaos.',
        ),
        tx('Tum, tum… falta algo que rebote.', 'Boom, boom… something bouncy is missing.'),
        tx('¡Esta canción es para vos!', 'This song is for you!'),
      ],
      hint: tx(
        'Con algo elástico arreglo el parche del bombo.',
        'Something elastic would fix my drum skin.',
      ),
      thanks: tx(
        '¡Goma! El bombo suena de nuevo. La plaza se calma.',
        'Rubber! The drum sounds again. The square calms down.',
      ),
      after: tx('Con ritmo, la gente se ordena sola.', 'With rhythm, people sort themselves out.'),
    },
  },
  {
    id: 'sol',
    name: 'Sol',
    role: tx('pinta murales', 'paints murals'),
    look: 'paint',
    colors: { skin: '#f0c19a', shirt: '#ffd23f', accent: '#ff4f9a', hair: '#ff8a3d' },
    routine: [
      { hour: 8, zone: 'plaza', x: 172 },
      { hour: 15, zone: 'arroyo', x: 30, y: 136 },
      { hour: 17.5, zone: 'plaza', x: 172 },
    ],
    needs: ['tinte_brillante', 'tinte_rosa', 'tinte_naranja'],
    likes: ['light', 'wet'],
    dislikes: ['earth'],
    sells: [{ item: 'tela', base: 5 }],
    buys: [{ item: 'flor', base: 1 }],
    reward: { items: ['tela'], flag: 'paint' },
    lines: {
      greet: [
        tx('Ese gris me pone triste.', 'That grey makes me sad.'),
        tx('Las flores hacen tintes, ¿sabías?', 'Flowers make dyes, did you know?'),
        tx(
          '¡Tu globo va a ser el más lindo del cielo!',
          'Your balloon will be the prettiest in the sky!',
        ),
      ],
      hint: tx('Se me acabó el color para el mural.', 'I ran out of colour for the mural.'),
      thanks: tx(
        '¡Color! Tomá esta tela; en la exhibición le pinto detalles a tu globo.',
        'Colour! Take this cloth; at the show I’ll paint details on your balloon.',
      ),
      after: tx(
        'Sal con flor da un tinte que brilla.',
        'Salt with a flower makes a dye that shines.',
      ),
    },
  },
  {
    id: 'michi',
    name: 'Michi',
    role: tx('gata que colecciona cosas brillantes', 'cat who collects shiny things'),
    look: 'cat',
    colors: { skin: '#f4a259', shirt: '#f4a259', accent: '#ffffff', hair: '#5b3a29' },
    routine: [
      { hour: 8, zone: 'taller', x: 262, y: 112 },
      { hour: 10, zone: 'plaza', x: 304 },
      { hour: 14, zone: 'huerta', x: 210 },
      { hour: 17, zone: 'plaza', x: 304 },
    ],
    needs: ['leche'],
    likes: ['wet', 'sweet'],
    dislikes: ['heat'],
    sells: [],
    buys: [],
    reward: { flag: 'catFriend' },
    lines: {
      greet: [
        tx('Mrrr. (Te mira con sospecha.)', 'Mrrr. (Stares at you suspiciously.)'),
        tx('Miau. (Se estira al sol.)', 'Meow. (Stretches in the sun.)'),
        tx('Prrrr. (Se frota contra tus piernas.)', 'Prrrr. (Rubs against your legs.)'),
      ],
      hint: tx(
        'Miau… (Mira fijo la jarra de leche de Doña Rosa.)',
        'Meow… (Stares at Doña Rosa’s milk jug.)',
      ),
      thanks: tx(
        '¡Prrrr! (Devuelve todo lo que se llevó.)',
        'Prrrr! (Gives back everything she took.)',
      ),
      after: tx('(Michi duerme hecha una rosquita.)', '(Michi naps, curled into a little donut.)'),
    },
  },
];

export const NPC_BY_ID = Object.fromEntries(CAST.map((npc) => [npc.id, npc])) as Record<
  string,
  NpcDef
>;
