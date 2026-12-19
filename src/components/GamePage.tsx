import { lazy, Suspense, useState } from 'react';
import { GameController, Keyboard, Mouse, Sparkle } from '@phosphor-icons/react';
import type { Language } from '@/utils/translations';

// The game bundle only loads after the visitor chooses to play.
const GameView = lazy(() => import('@/game/ui/GameView'));

const copy = {
  es: {
    eyebrow: 'Un juego corto · 15 minutos',
    title: 'Globo de Feria',
    lede: 'Hoy es la feria del pueblo y a las 19:00 se presentan los globos. Recorré la huerta, el arroyo, el taller, la plaza y la colina; mezclá elementos, ayudá a tus vecinos y armá un globo que vuele. Sin violencia: solo ingenio, física y buena onda.',
    play: 'Jugar',
    loading: 'Cargando el pueblo…',
    howTitle: 'Cómo se juega',
    how: [
      'Juntá materiales: agua del barril, brasas del fogón, hilo, flores, resina…',
      'Mezclalos en la mesa del taller. Hay recetas, reacciones por elementos y rarezas.',
      'Cada vecino tiene rutina, necesidades y memoria: lo que hacés cambia precios, atajos y el final.',
      'Armá el globo en el banco y presentalo en la colina. Cada partida genera un código de final distinto.',
    ],
    controlsTitle: 'Controles',
    keyboard:
      'A/D o flechas para caminar · W, ↑ o Espacio para saltar · E interactuar · Q recoger · G soltar · F lanzar · 1–8 elegir objeto · B recetario',
    mouse: 'Arrastrá objetos y el globo con el ratón (o el dedo).',
    debug: 'F3 o ` activa el modo debug: zonas, FPS y estado de cada NPC.',
  },
  en: {
    eyebrow: 'A short game · 15 minutes',
    title: 'Fair Balloon',
    lede: 'It’s the town fair, and balloons are presented at 19:00. Explore the orchard, the creek, the workshop, the square and the hill; mix elements, help your neighbours and build a balloon that flies. No violence: just wit, physics and good vibes.',
    play: 'Play',
    loading: 'Loading the town…',
    howTitle: 'How to play',
    how: [
      'Gather materials: water from the barrel, embers from the hearth, thread, flowers, resin…',
      'Mix them at the workshop table. There are recipes, elemental reactions and oddities.',
      'Every neighbour has a routine, needs and memory: what you do changes prices, shortcuts and the ending.',
      'Assemble the balloon at the bench and present it on the hill. Every run produces a different ending code.',
    ],
    controlsTitle: 'Controls',
    keyboard:
      'A/D or arrows to walk · W, ↑ or Space to jump · E interact · Q pick up · G drop · F toss · 1–8 select item · B recipe book',
    mouse: 'Drag items and the balloon with the mouse (or your finger).',
    debug: 'F3 or ` toggles debug mode: zones, FPS and every NPC’s state.',
  },
};

export function GamePage({ language }: { language: Language }) {
  const c = copy[language];
  const [playing, setPlaying] = useState(false);
  return (
    <article className="section game-page">
      <div className="content">
        <p className="game-page-eyebrow">
          <Sparkle size={18} weight="duotone" aria-hidden="true" />
          {c.eyebrow}
        </p>
        <h1>{c.title}</h1>
        <p className="game-page-lede">{c.lede}</p>
        {playing ? (
          <Suspense fallback={<p className="game-page-loading">{c.loading}</p>}>
            <GameView lang={language} />
          </Suspense>
        ) : (
          <button type="button" className="button game-page-play" onClick={() => setPlaying(true)}>
            <GameController size={24} weight="duotone" aria-hidden="true" />
            {c.play}
          </button>
        )}
        <div className="game-page-info">
          <section>
            <h2>{c.howTitle}</h2>
            <ol>
              {c.how.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ol>
          </section>
          <section>
            <h2>{c.controlsTitle}</h2>
            <p>
              <Keyboard size={20} weight="duotone" aria-hidden="true" /> {c.keyboard}
            </p>
            <p>
              <Mouse size={20} weight="duotone" aria-hidden="true" /> {c.mouse}
            </p>
            <p>{c.debug}</p>
          </section>
        </div>
      </div>
    </article>
  );
}
