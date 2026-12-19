import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type PointerEvent,
} from 'react';
import {
  ArrowFatLeft,
  ArrowFatRight,
  ArrowFatUp,
  ArrowsOut,
  BookOpen,
  Bug,
  Copy as CopyIcon,
  HandGrabbing,
  HandPointing,
  Pause,
  Play,
  X,
} from '@phosphor-icons/react';
import { SLOT_ITEMS, assemble, type Parts, type SlotId } from '../alchemy/artifact.ts';
import { ITEMS } from '../alchemy/items.ts';
import { createLoop } from '../engine/loop.ts';
import { Game, MAX_STACKS, VIEW } from '../game/Game.ts';
import { tr, UI, type Lang } from '../narrative/i18n.ts';
import { CAST } from '../npcs/cast.ts';
import { tierOf } from '../npcs/npcSystem.ts';
import { Renderer } from '../render/renderer.ts';
import { itemSprite } from '../render/sprites.ts';
import { TOTAL_COMBINATIONS } from '../narrative/state.ts';
import './game.css';

const copy = {
  es: {
    screen:
      'Juego Globo de Feria. Usá el teclado: A y D para caminar, W o Espacio para saltar, E para interactuar.',
    buttons: 'botones',
    inventory: 'Mochila',
    empty: 'vacío',
    pause: 'Pausa',
    paused: 'Juego en pausa',
    resume: 'Seguir jugando',
    close: 'Cerrar',
    debug: 'Modo debug',
    fullscreen: 'Pantalla completa',
    mixer: 'Mesa de mezclas',
    mixHelp: 'Elegí 2 o 3 cosas de tu mochila.',
    mix: 'Mezclar',
    clear: 'Vaciar',
    book: 'Recetario',
    bookShort: 'Recetas',
    title: 'Globo de Feria',
    bookEmpty: 'Todavía no descubriste recetas. ¡Probá!',
    hidden: '???',
    methods: { recipe: 'Receta', rule: 'Reacción por elementos', rare: '¡Rareza única!' },
    fresh: 'Nuevo',
    bench: 'Banco de armado',
    benchHelp: 'Tela, gas y cuerda son obligatorios. Luz y color suman puntos.',
    slots: {
      envelope: 'Envoltura',
      gas: 'Gas',
      rope: 'Amarre',
      light: 'Luz',
      colour: 'Color',
    } as Record<SlotId, string>,
    none: '— nada —',
    assemble: 'Armar globo',
    stats: { lift: 'Elevación', stability: 'Estabilidad', light: 'Luz', colour: 'Color' },
    present: '¿Presentar el globo ahora?',
    presentHelp:
      'Si esperás a las 19:00 llegan más amistades, pero presentar temprano también suma.',
    presentNow: 'Presentar ahora',
    keep: 'Seguir mejorando',
    deflate: 'Desinflar y llevar al taller',
    relation: ['Distante', 'Amable', 'Íntimo'],
    ending: 'Final',
    code: 'Código de final',
    copy: 'Copiar código',
    copied: '¡Copiado!',
    style: 'Estilo',
    found: 'Finales descubiertos en este dispositivo: {n} de {total} posibles',
    again: 'Jugar otra vez',
    because: 'Lo que pasó',
    cameos: 'En la colina',
    debugNpcs: 'NPCs',
    debugZones: 'Zonas',
    skip: '+1 hora',
    touchControls:
      'Flechas para caminar · Saltar · E para usar o hablar · Tomar y Soltar objetos · Tocá una casilla para elegir · Arrastrá objetos con el dedo',
    controls:
      'E interactuar · Q recoger · G soltar · F lanzar · 1–8 elegir · B recetario · Ratón: arrastrar',
    use: 'Usar',
    jump: 'Saltar',
    left: 'Izquierda',
    right: 'Derecha',
    grabShort: 'Tomar',
    drop: 'Soltar',
    arcade: 'Modo arcade (pantalla completa)',
    exit: 'Salir del modo arcade',
  },
  en: {
    screen:
      'Fair Balloon game. Use the keyboard: A and D to walk, W or Space to jump, E to interact.',
    buttons: 'buttons',
    inventory: 'Bag',
    empty: 'empty',
    pause: 'Pause',
    paused: 'Game paused',
    resume: 'Keep playing',
    close: 'Close',
    debug: 'Debug mode',
    fullscreen: 'Full screen',
    mixer: 'Mixing table',
    mixHelp: 'Pick 2 or 3 things from your bag.',
    mix: 'Mix',
    clear: 'Clear',
    book: 'Recipe book',
    bookShort: 'Recipes',
    title: 'Fair Balloon',
    bookEmpty: 'No recipes discovered yet. Experiment!',
    hidden: '???',
    methods: { recipe: 'Recipe', rule: 'Elemental reaction', rare: 'One-of-a-kind oddity!' },
    fresh: 'New',
    bench: 'Assembly bench',
    benchHelp: 'Cloth, gas and rope are required. Light and colour add points.',
    slots: {
      envelope: 'Envelope',
      gas: 'Gas',
      rope: 'Tether',
      light: 'Light',
      colour: 'Colour',
    } as Record<SlotId, string>,
    none: '— nothing —',
    assemble: 'Assemble balloon',
    stats: { lift: 'Lift', stability: 'Stability', light: 'Light', colour: 'Colour' },
    present: 'Present the balloon now?',
    presentHelp: 'Waiting until 19:00 brings more friends, but presenting early also counts.',
    presentNow: 'Present now',
    keep: 'Keep improving',
    deflate: 'Deflate and take it to the workshop',
    relation: ['Distant', 'Friendly', 'Close'],
    ending: 'Ending',
    code: 'Ending code',
    copy: 'Copy code',
    copied: 'Copied!',
    style: 'Style',
    found: 'Endings discovered on this device: {n} of {total} possible',
    again: 'Play again',
    because: 'What happened',
    cameos: 'On the hill',
    debugNpcs: 'NPCs',
    debugZones: 'Zones',
    skip: '+1 hour',
    touchControls:
      'Arrows to walk · Jump · E to use or talk · Grab and Drop items · Tap a slot to select · Drag items with your finger',
    controls: 'E interact · Q pick up · G drop · F toss · 1–8 select · B recipes · Mouse: drag',
    use: 'Use',
    jump: 'Jump',
    left: 'Left',
    right: 'Right',
    grabShort: 'Grab',
    drop: 'Drop',
    arcade: 'Arcade mode (full screen)',
    exit: 'Leave arcade mode',
  },
};

type Copy = (typeof copy)['es'];
const SLOTS: SlotId[] = ['envelope', 'gas', 'rope', 'light', 'colour'];

function ItemIcon({ item, size = 28 }: { item: string; size?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const sprite = itemSprite(item);
    canvas.width = sprite.width;
    canvas.height = sprite.height;
    const ctx = canvas.getContext('2d')!;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(sprite, 0, 0);
  }, [item]);
  return (
    <canvas
      ref={ref}
      className="game-item-icon"
      style={{ width: size, height: size }}
      aria-hidden="true"
    />
  );
}

function createGame(lang: Lang) {
  const game = new Game({
    lang,
    reducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  });
  // The page intro already explains the game, so play starts right away.
  game.start();
  return game;
}

/** Phones and small screens play in a full-viewport arcade cabinet with big touch buttons. */
const ARCADE_QUERY = '(pointer: coarse), (max-width: 760px)';

export default function GameView({ lang }: { lang: Lang }) {
  const c = copy[lang];
  const shell = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const screen = useRef<HTMLDivElement>(null);
  const [arcade, setArcade] = useState(() => window.matchMedia(ARCADE_QUERY).matches);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [game, setGame] = useState(() => createGame(lang));
  const [scale, setScale] = useState(1);
  // The canvas runs every frame; React re-renders only when the game flushes (events or ~8 fps).
  useSyncExternalStore(game.subscribe, game.getVersion, game.getVersion);

  useEffect(() => {
    const renderer = new Renderer(canvas.current!);
    game.input.attach(shell.current!, canvas.current!, VIEW.w, VIEW.h);
    let sinceUi = 0;
    const loop = createLoop(
      {
        frame: () => game.frame(),
        update: (dt) => game.update(dt),
        render: (alpha, frameMs) => {
          renderer.draw(game, alpha, frameMs);
          game.fps = renderer.fps;
          sinceUi += frameMs;
          game.flush(sinceUi > 120);
          if (sinceUi > 120) sinceUi = 0;
        },
      },
      VIEW.step,
    );
    loop.start();
    (window as unknown as { __game?: Game }).__game = game;
    const onVisibility = () => {
      if (document.hidden) game.pause();
    };
    document.addEventListener('visibilitychange', onVisibility);
    shell.current!.focus({ preventScroll: true });
    if (!window.matchMedia(ARCADE_QUERY).matches)
      shell.current!.scrollIntoView({ block: 'center' });
    return () => {
      loop.stop();
      game.input.detach();
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [game]);

  // Inline: integer scaling keeps pixels crisp. Arcade: fill the stage as much as possible.
  useEffect(() => {
    const element = stage.current;
    if (!element) return;
    const fit = () => {
      const fitWidth = element.clientWidth / VIEW.w;
      if (arcade) {
        const best = Math.min(fitWidth, element.clientHeight / VIEW.h);
        setScale(Math.max(0.5, Math.floor(best * 100) / 100));
        return;
      }
      // Leave room for the inventory and toolbar below the screen.
      const fitHeight = (window.innerHeight - 150) / VIEW.h;
      const best = Math.min(fitWidth, Math.max(1, fitHeight));
      setScale(best >= 1 ? Math.floor(best) : fitWidth);
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(element);
    window.addEventListener('resize', fit);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', fit);
    };
  }, [arcade]);

  // The arcade cabinet covers the page: lock the page scroll underneath it.
  useEffect(() => {
    if (!arcade) return;
    const root = document.documentElement;
    root.classList.add('game-arcade-lock');
    return () => root.classList.remove('game-arcade-lock');
  }, [arcade]);

  const enterArcade = () => {
    setArcade(true);
    // The real Fullscreen API is a bonus: iOS Safari ignores it and the cabinet still covers the page.
    void shell.current?.requestFullscreen?.().catch(() => undefined);
    shell.current?.focus({ preventScroll: true });
  };
  const leaveArcade = () => {
    setArcade(false);
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
    game.pause();
    requestAnimationFrame(() => shell.current?.scrollIntoView({ block: 'center' }));
  };

  const refocus = useCallback(() => shell.current?.focus({ preventScroll: true }), []);
  const modal = game.modal;
  const modalType = modal?.type;

  // Escape closes dialogs; the modal's first control gets focus.
  useEffect(() => {
    if (!modalType) return;
    const dialog = screen.current?.querySelector<HTMLElement>('[role="dialog"]');
    dialog?.querySelector<HTMLElement>('button, a, select')?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && game.modal?.type !== 'ending') {
        game.closeModal();
        refocus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [modalType, game, refocus]);

  const close = () => {
    game.closeModal();
    refocus();
  };

  return (
    <div
      className={'game-shell' + (arcade ? ' is-arcade' : '')}
      ref={shell}
      // The play surface must take keyboard focus to receive controls.
      // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
      tabIndex={0}
      role="application"
      aria-label={c.screen}
      onPointerDown={(event) => {
        if ((event.target as HTMLElement).closest('button, select, a, [role="dialog"]')) return;
        refocus();
      }}
    >
      <div className="game-stage" ref={stage}>
        <div
          className="game-screen"
          ref={screen}
          style={{ width: VIEW.w * scale, height: VIEW.h * scale }}
        >
          <canvas ref={canvas} className="game-canvas" />
          <Hud game={game} c={c} lang={lang} />
          {modal ? (
            <div className="game-modal-layer">
              {modal.type === 'pause' || modal.type === 'intro' ? (
                <section
                  className="game-modal is-small"
                  role="dialog"
                  aria-modal="true"
                  aria-label={c.paused}
                >
                  <h2>{c.paused}</h2>
                  <p className="game-muted">{arcade ? c.touchControls : c.controls}</p>
                  <button type="button" className="game-button is-primary" onClick={close}>
                    <Play weight="fill" aria-hidden="true" />
                    {c.resume}
                  </button>
                </section>
              ) : null}
              {modal.type === 'dialog' ? (
                <Dialog game={game} c={c} lang={lang} onClose={close} />
              ) : null}
              {modal.type === 'mixer' ? (
                <Mixer game={game} c={c} lang={lang} onClose={close} />
              ) : null}
              {modal.type === 'bench' ? (
                <Bench game={game} c={c} lang={lang} onClose={close} />
              ) : null}
              {modal.type === 'present' ? (
                <section
                  className="game-modal is-small"
                  role="dialog"
                  aria-modal="true"
                  aria-label={c.present}
                >
                  <h2>{c.present}</h2>
                  <p className="game-muted">{c.presentHelp}</p>
                  <div className="game-actions">
                    <button
                      type="button"
                      className="game-button is-primary"
                      onClick={() => game.confirmPresent()}
                    >
                      {c.presentNow}
                    </button>
                    <button type="button" className="game-button" onClick={close}>
                      {c.keep}
                    </button>
                    <button
                      type="button"
                      className="game-button"
                      onClick={() => {
                        game.deflate();
                        refocus();
                      }}
                    >
                      {c.deflate}
                    </button>
                  </div>
                </section>
              ) : null}
              {modal.type === 'ending' ? (
                <Ending game={game} c={c} lang={lang} onAgain={() => setGame(createGame(lang))} />
              ) : null}
            </div>
          ) : null}
        </div>
      </div>
      <Inventory game={game} c={c} lang={lang} />
      <Touch game={game} c={c} />
      <div className="game-toolbar">
        <p className="game-muted">{c.controls}</p>
        <div>
          {arcade ? (
            <button
              type="button"
              className="game-icon-button is-exit"
              aria-label={c.exit}
              title={c.exit}
              onClick={leaveArcade}
            >
              <X weight="bold" aria-hidden="true" />
            </button>
          ) : null}
          {arcade ? (
            <span className="game-marquee" aria-hidden="true">
              {c.title}
            </span>
          ) : null}
          <button
            type="button"
            className="game-icon-button"
            aria-label={c.pause}
            title={c.pause}
            onClick={() => game.pause()}
          >
            <Pause weight="duotone" aria-hidden="true" />
          </button>
          <button
            type="button"
            className="game-icon-button"
            aria-label={c.debug}
            aria-pressed={game.debug}
            title={c.debug + ' (F3)'}
            onClick={() => {
              game.toggleDebug();
              refocus();
            }}
          >
            <Bug weight="duotone" aria-hidden="true" />
          </button>
          {arcade ? null : (
            <button
              type="button"
              className="game-icon-button"
              aria-label={c.arcade}
              title={c.arcade}
              onClick={enterArcade}
            >
              <ArrowsOut weight="duotone" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
      {game.debug ? <Debug game={game} c={c} /> : null}
    </div>
  );
}

function Hud({ game, c, lang }: { game: Game; c: Copy; lang: Lang }) {
  const prompt = game.prompt && !game.modal && !game.ride ? game.prompt.label : null;
  return (
    <>
      <div className="game-hud">
        <span className="game-chip is-clock">{game.clockText}</span>
        <span className="game-chip">{tr(UI.zones[game.zone], lang)}</span>
        <span className="game-chip">
          {game.buttons} {c.buttons}
        </span>
        <span className="game-objective">{game.objective()}</span>
      </div>
      <div className="game-toasts" aria-live="polite">
        {game.toasts.map((toast) => (
          <p key={toast.id}>{toast.text}</p>
        ))}
      </div>
      {prompt ? (
        <p className="game-prompt">
          <kbd>E</kbd> {prompt}
        </p>
      ) : null}
    </>
  );
}

function Inventory({ game, c, lang }: { game: Game; c: Copy; lang: Lang }) {
  return (
    <ol className="game-inventory" aria-label={c.inventory}>
      {Array.from({ length: MAX_STACKS }, (_, index) => {
        const stack = game.inventory[index];
        const name = stack ? tr(ITEMS[stack.item].name, lang) : c.empty;
        return (
          <li key={index}>
            <button
              type="button"
              className={'game-slot' + (index === game.selected && stack ? ' is-selected' : '')}
              disabled={!stack}
              aria-label={
                index + 1 + ': ' + name + (stack && stack.count > 1 ? ' ×' + stack.count : '')
              }
              aria-pressed={index === game.selected && !!stack}
              title={name}
              onClick={() => game.select(index)}
            >
              <span className="game-slot-key">{index + 1}</span>
              {stack ? <ItemIcon item={stack.item} /> : null}
              {stack && stack.count > 1 ? (
                <span className="game-slot-count">{stack.count}</span>
              ) : null}
            </button>
          </li>
        );
      })}
    </ol>
  );
}

function Touch({ game, c }: { game: Game; c: Copy }) {
  const hold = (code: string) => ({
    onPointerDown: (event: PointerEvent) => {
      event.preventDefault();
      game.input.setVirtual(code, true);
    },
    onPointerUp: () => game.input.setVirtual(code, false),
    onPointerLeave: () => game.input.setVirtual(code, false),
    onPointerCancel: () => game.input.setVirtual(code, false),
  });
  return (
    // Hidden from assistive tech: keyboard players already have every action.
    <div className="game-touch" aria-hidden="true">
      <div className="game-touch-pad">
        <button type="button" tabIndex={-1} className="is-move" {...hold('KeyA')}>
          <ArrowFatLeft weight="fill" />
          <span>{c.left}</span>
        </button>
        <button type="button" tabIndex={-1} className="is-move" {...hold('KeyD')}>
          <ArrowFatRight weight="fill" />
          <span>{c.right}</span>
        </button>
      </div>
      <div className="game-touch-actions">
        <button type="button" tabIndex={-1} className="is-small" {...hold('KeyB')}>
          <BookOpen weight="duotone" />
          <span>{c.bookShort}</span>
        </button>
        <button type="button" tabIndex={-1} className="is-small" {...hold('KeyG')}>
          <HandPointing weight="duotone" />
          <span>{c.drop}</span>
        </button>
        <button type="button" tabIndex={-1} {...hold('KeyQ')}>
          <HandGrabbing weight="duotone" />
          <span>{c.grabShort}</span>
        </button>
        <button type="button" tabIndex={-1} className="is-use" {...hold('KeyE')}>
          <b>E</b>
          <span>{c.use}</span>
        </button>
        <button type="button" tabIndex={-1} className="is-jump" {...hold('Space')}>
          <ArrowFatUp weight="fill" />
          <span>{c.jump}</span>
        </button>
      </div>
    </div>
  );
}

function Dialog({
  game,
  c,
  lang,
  onClose,
}: {
  game: Game;
  c: Copy;
  lang: Lang;
  onClose: () => void;
}) {
  const modal = game.modal;
  if (modal?.type !== 'dialog') return null;
  const npc = game.npcs.get(modal.npc);
  const tier = tierOf(npc.rel);
  return (
    <section
      className="game-modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="game-dialog-title"
    >
      <header className="game-dialog-head">
        <div>
          <h2 id="game-dialog-title">{npc.def.name}</h2>
          <p className="game-muted">{tr(npc.def.role, lang)}</p>
        </div>
        <span className={'game-relation is-' + tier}>
          <meter min={0} max={100} value={npc.rel} aria-label={c.relation[tier]} />
          {c.relation[tier]}
        </span>
      </header>
      <p className="game-line">{modal.line}</p>
      <div className="game-actions">
        {game.dialogActions(npc).map((action) => (
          <button
            key={action.id}
            type="button"
            className="game-button"
            disabled={!action.enabled}
            onClick={() => game.dialogAction(action.id)}
          >
            {action.label}
          </button>
        ))}
        <button type="button" className="game-button is-ghost" onClick={onClose}>
          {c.close}
        </button>
      </div>
    </section>
  );
}

function Mixer({
  game,
  c,
  lang,
  onClose,
}: {
  game: Game;
  c: Copy;
  lang: Lang;
  onClose: () => void;
}) {
  const [picked, setPicked] = useState<string[]>([]);
  const modal = game.modal;
  if (modal?.type !== 'mixer') return null;
  const atTable = modal.table;
  const available = (item: string) =>
    game.count(item) - picked.filter((entry) => entry === item).length;
  const name = (item: string) => tr(ITEMS[item].name, lang);
  const book = game.recipeBook();
  return (
    <section
      className="game-modal is-wide"
      role="dialog"
      aria-modal="true"
      aria-labelledby="game-mixer-title"
    >
      <h2 id="game-mixer-title">{atTable ? c.mixer : c.book}</h2>
      {atTable ? (
        <>
          <p className="game-muted">{c.mixHelp}</p>
          <div className="game-picker">
            {game.inventory.map((stack) => (
              <button
                key={stack.item}
                type="button"
                className="game-pick"
                disabled={available(stack.item) < 1 || picked.length >= 3}
                onClick={() => setPicked([...picked, stack.item])}
              >
                <ItemIcon item={stack.item} size={22} />
                {name(stack.item)} ×{available(stack.item)}
              </button>
            ))}
          </div>
          <div className="game-mix-row">
            <div className="game-mix-slots" aria-live="polite">
              {[0, 1, 2].map((index) => (
                <span key={index} className="game-mix-slot">
                  {picked[index] ? <ItemIcon item={picked[index]} size={26} /> : '+'}
                </span>
              ))}
            </div>
            <button
              type="button"
              className="game-button is-primary"
              disabled={picked.length < 2}
              onClick={() => {
                game.mixItems(picked);
                setPicked([]);
              }}
            >
              {c.mix}
            </button>
            <button
              type="button"
              className="game-button is-ghost"
              disabled={!picked.length}
              onClick={() => setPicked([])}
            >
              {c.clear}
            </button>
          </div>
          {modal.last ? (
            <p className={'game-mix-result is-' + modal.last.method}>
              <ItemIcon item={modal.last.result} size={30} />
              <strong>{name(modal.last.result)}</strong>
              <span>{c.methods[modal.last.method]}</span>
              {modal.last.fresh ? <em>{c.fresh}</em> : null}
            </p>
          ) : null}
        </>
      ) : null}
      <h3>{c.book}</h3>
      {book.length ? (
        <ul className="game-book">
          {book.map((entry) => (
            <li key={entry.key}>
              {entry.ingredients
                .map((item, index) => (entry.known || index === 0 ? name(item) : c.hidden))
                .join(' + ')}{' '}
              → {entry.known ? name(entry.result) : c.hidden}
            </li>
          ))}
        </ul>
      ) : (
        <p className="game-muted">{c.bookEmpty}</p>
      )}
      <div className="game-actions">
        <button type="button" className="game-button is-ghost" onClick={onClose}>
          {c.close}
        </button>
      </div>
    </section>
  );
}

function Bench({
  game,
  c,
  lang,
  onClose,
}: {
  game: Game;
  c: Copy;
  lang: Lang;
  onClose: () => void;
}) {
  const [parts, setParts] = useState<Parts>({});
  const preview = assemble(parts);
  const name = (item: string) => tr(ITEMS[item].name, lang);
  const reserved = (item: string, slot: SlotId) =>
    Object.entries(parts).filter(([key, value]) => key !== slot && value === item).length;
  return (
    <section
      className="game-modal is-wide"
      role="dialog"
      aria-modal="true"
      aria-labelledby="game-bench-title"
    >
      <h2 id="game-bench-title">{c.bench}</h2>
      <p className="game-muted">{c.benchHelp}</p>
      <div className="game-bench">
        {SLOTS.map((slot) => {
          const options = game.inventory.filter(
            (stack) =>
              stack.item in SLOT_ITEMS[slot] && stack.count - reserved(stack.item, slot) > 0,
          );
          return (
            <label key={slot} className="game-bench-slot">
              <span>{c.slots[slot]}</span>
              <select
                value={parts[slot] ?? ''}
                onChange={(event) =>
                  setParts({ ...parts, [slot]: event.target.value || undefined })
                }
              >
                <option value="">{c.none}</option>
                {options.map((stack) => (
                  <option key={stack.item} value={stack.item}>
                    {name(stack.item)}
                  </option>
                ))}
              </select>
            </label>
          );
        })}
      </div>
      <dl className="game-stats">
        {(['lift', 'stability', 'light', 'colour'] as const).map((stat) => {
          const max = stat === 'lift' ? 3 : stat === 'colour' ? 4 : 2;
          const value = preview?.[stat] ?? 0;
          return (
            <div key={stat}>
              <dt>{c.stats[stat]}</dt>
              <dd>
                {'●'.repeat(value)}
                <span className="game-muted">{'○'.repeat(max - value)}</span>
              </dd>
            </div>
          );
        })}
      </dl>
      <div className="game-actions">
        <button
          type="button"
          className="game-button is-primary"
          disabled={!preview}
          onClick={() => game.assembleArtifact(parts)}
        >
          {c.assemble}
        </button>
        <button type="button" className="game-button is-ghost" onClick={onClose}>
          {c.close}
        </button>
      </div>
    </section>
  );
}

function Ending({
  game,
  c,
  lang,
  onAgain,
}: {
  game: Game;
  c: Copy;
  lang: Lang;
  onAgain: () => void;
}) {
  const modal = game.modal;
  const [copied, setCopied] = useState(false);
  if (modal?.type !== 'ending') return null;
  const epilogue = modal.epilogue;
  return (
    <section
      className="game-modal is-wide is-ending"
      role="dialog"
      aria-modal="true"
      aria-labelledby="game-ending-title"
    >
      <p className="game-eyebrow">{c.ending}</p>
      <h2 id="game-ending-title">{epilogue.title}</h2>
      <p className="game-line">{epilogue.verdict}</p>
      {epilogue.causes.length ? (
        <>
          <h3>{c.because}</h3>
          <ul className="game-causes">
            {epilogue.causes.map((cause) => (
              <li key={cause}>{cause}</li>
            ))}
          </ul>
        </>
      ) : null}
      {epilogue.cameos.length ? (
        <>
          <h3>{c.cameos}</h3>
          <p>{epilogue.cameos.join(' ')}</p>
        </>
      ) : null}
      <p>{epilogue.chaosLine}</p>
      <div className="game-ending-meta">
        <span className="game-chip">
          {c.style}: {epilogue.style}
        </span>
        <span className="game-code" aria-label={c.code}>
          {epilogue.code}
        </span>
        <button
          type="button"
          className="game-icon-button"
          aria-label={c.copy}
          title={copied ? c.copied : c.copy}
          onClick={() => {
            void navigator.clipboard?.writeText(epilogue.code).then(() => setCopied(true));
          }}
        >
          <CopyIcon weight="duotone" aria-hidden="true" />
        </button>
        {copied ? <span className="game-muted">{c.copied}</span> : null}
      </div>
      <p className="game-muted">
        {c.found
          .replace('{n}', String(game.endingsFound))
          .replace('{total}', TOTAL_COMBINATIONS.toLocaleString(lang === 'es' ? 'es-PY' : 'en-US'))}
      </p>
      <div className="game-actions">
        <button type="button" className="game-button is-primary" onClick={onAgain}>
          {c.again}
        </button>
      </div>
    </section>
  );
}

function Debug({ game, c }: { game: Game; c: Copy }) {
  const info = game.debugInfo();
  return (
    <aside className="game-debug" aria-label={c.debug}>
      <p>
        FPS {game.fps} · step {info.stats.ms.toFixed(2)} ms · bodies {info.bodies} (awake{' '}
        {info.stats.awake}, sleeping {info.stats.sleeping}) · pairs {info.stats.pairs} · contacts{' '}
        {info.stats.contacts} · constraints {info.constraints}
      </p>
      <p>flags: {info.flags.join(', ') || '—'}</p>
      <button type="button" className="game-button" onClick={() => game.skipHours(1)}>
        {c.skip}
      </button>
      <h3>{c.debugZones}</h3>
      <table>
        <tbody>
          {info.zones.map((zone) => (
            <tr key={zone.id} className={zone.active ? 'is-active' : undefined}>
              <td>{zone.id}</td>
              <td>chaos {zone.chaos.toFixed(2)}</td>
              <td>items {zone.items}</td>
              <td>{zone.active ? 'physics' : 'abstract'}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <h3>{c.debugNpcs}</h3>
      <table>
        <tbody>
          {info.npcs.map((npc) => (
            <tr key={npc.id}>
              <td>{npc.name}</td>
              <td>
                {npc.zone}
                {npc.zone !== npc.target ? ' → ' + npc.target : ''}
              </td>
              <td>x {npc.x}</td>
              <td>
                rel {npc.rel} (T{npc.tier})
              </td>
              <td>{npc.satisfied ? '✔' : '…'}</td>
              <td>mem {npc.memory}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="game-muted">{CAST.length} NPCs</p>
    </aside>
  );
}
