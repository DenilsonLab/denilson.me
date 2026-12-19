import { useEffect, useRef, useState, useSyncExternalStore, type PointerEvent } from 'react';
import {
  ArrowUpRight,
  ChatsCircle,
  EnvelopeSimple,
  GameController,
  GithubLogo,
  LinkedinLogo,
  LockSimple,
  Receipt,
  Wallet,
  type Icon,
} from '@phosphor-icons/react';
import { SiteLayout } from './layout/SiteLayout';
import { ContactSection } from './components/sections/ContactSection';
import { projects } from './data/projects';
import { site } from './config/site';
import { translations } from './utils/translations';
import { gamePath, profilePath, projectPath, type Page } from './utils/routes';

const copy = {
  es: {
    intro:
      'Desarrollo web desde Paraguay. Sitios WordPress y herramientas a medida con PHP, React y Node.js.',
    projects: 'Proyectos',
    private: 'privado',
    write: 'Escribirme',
    email: 'Correo',
    game: 'Jugar Globo de Feria',
    profile: 'Perfil completo',
    clock: 'en Asunción',
    portrait: 'Denilson Arguello',
  },
  en: {
    intro:
      'Web development from Paraguay. WordPress sites and custom tools built with PHP, React and Node.js.',
    projects: 'Projects',
    private: 'private',
    write: 'Write to me',
    email: 'Email',
    game: 'Play Fair Balloon',
    profile: 'Full profile',
    clock: 'in Asunción',
    portrait: 'Denilson Arguello',
  },
};
const privateIcons: Record<string, Icon> = { accounty: Wallet, 'invoicegen-pro': Receipt };

const subscribeClock = (notify: () => void) => {
  const timer = window.setInterval(notify, 15000);
  return () => window.clearInterval(timer);
};
const asuncion = new Intl.DateTimeFormat('es-PY', {
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
  timeZone: 'America/Asuncion',
});
const clientTime = () => asuncion.format(new Date());
const serverTime = () => '';

function LocalClock({ label }: { label: string }) {
  const time = useSyncExternalStore(subscribeClock, clientTime, serverTime);
  const [hours, minutes] = time.split(':');
  return (
    <p className="home-clock">
      <span className="clock-dot" aria-hidden="true" />
      {time ? (
        <>
          <time>
            {hours}
            <span className="clock-colon">:</span>
            {minutes}
          </time>{' '}
          {label}
        </>
      ) : (
        'Paraguay'
      )}
    </p>
  );
}

function Name() {
  const words = ['Denilson', 'Arguello'];
  let index = 0;
  return (
    <h1 className="home-name">
      <span className="visually-hidden">Denilson Arguello</span>
      <span aria-hidden="true">
        {words.map((word) => (
          <span className="name-word" key={word}>
            {[...word].map((letter) => (
              <span className="name-letter" style={{ '--i': index++ } as never} key={index}>
                {letter}
              </span>
            ))}
          </span>
        ))}
      </span>
    </h1>
  );
}

export function HomeSite({ page }: { page: Page }) {
  const language = page.language;
  const c = copy[language];
  const t = translations[language];
  const [active, setActive] = useState<string | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const frame = useRef(0);

  useEffect(() => {
    function closeContact(event: KeyboardEvent) {
      if (event.key === 'Escape' && window.location.hash === '#contacto') {
        window.location.hash = '';
        document.querySelector<HTMLElement>('.home-write')?.focus();
      }
    }
    document.addEventListener('keydown', closeContact);
    return () => document.removeEventListener('keydown', closeContact);
  }, []);

  function follow(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType !== 'mouse') return;
    const { clientX, clientY } = event;
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => {
      const element = root.current;
      if (!element) return;
      const x = clientX / window.innerWidth - 0.5;
      const y = clientY / window.innerHeight - 0.5;
      element.style.setProperty('--mx', clientX + 'px');
      element.style.setProperty('--my', clientY + 'px');
      element.style.setProperty('--tx', x.toFixed(3));
      element.style.setProperty('--ty', y.toFixed(3));
    });
  }

  const links: { href: string; label: string; icon: Icon; external?: boolean }[] = [
    { href: 'mailto:' + site.email, label: c.email, icon: EnvelopeSimple },
    { href: site.github, label: 'GitHub', icon: GithubLogo, external: true },
    { href: site.linkedin, label: 'LinkedIn', icon: LinkedinLogo, external: true },
    { href: gamePath(language), label: c.game, icon: GameController },
  ];

  return (
    <SiteLayout page={page} footer={false}>
      <div className="home" ref={root} onPointerMove={follow} data-active={active ?? undefined}>
        <div className="home-glow" aria-hidden="true" />
        <div className="home-stage">
          <figure className={'home-portrait' + (active ? ' is-away' : '')}>
            <img
              className="portrait-duo"
              src="/profile-duo-448.webp"
              srcSet="/profile-duo-224.webp 224w, /profile-duo-448.webp 448w"
              sizes="(min-width: 900px) 360px, 40vw"
              width="448"
              height="448"
              alt={c.portrait}
            />
            <img
              className="portrait-color"
              src="/profile-448.webp"
              srcSet="/profile-224.webp 224w, /profile-448.webp 448w"
              sizes="(min-width: 900px) 360px, 40vw"
              width="448"
              height="448"
              alt=""
              aria-hidden="true"
            />
          </figure>
          {projects.map((project) => {
            const PrivateIcon = privateIcons[project.id] ?? LockSimple;
            return (
              <div
                key={project.id}
                className={'home-preview' + (active === project.id ? ' is-shown' : '')}
                aria-hidden="true"
              >
                {project.image ? (
                  <img
                    src={`/projects/${project.slug}-cover-480.webp`}
                    width="480"
                    height="280"
                    alt=""
                    loading="lazy"
                  />
                ) : (
                  <div className="preview-private">
                    <PrivateIcon size={64} weight="duotone" />
                    <span>
                      <LockSimple size={14} weight="bold" />
                      {t.projects.private}
                    </span>
                  </div>
                )}
                <p>{project.tagline[language]}</p>
              </div>
            );
          })}
        </div>

        <div className="home-text">
          <Name />
          <p className="home-intro">{c.intro}</p>

          <nav className="home-projects" aria-labelledby="home-projects-title">
            <h2 id="home-projects-title">{c.projects}</h2>
            <ul>
              {projects.map((project, index) => (
                <li key={project.id} style={{ '--i': index } as never}>
                  <a
                    href={projectPath(project.slug, language)}
                    onPointerEnter={() => setActive(project.id)}
                    onPointerLeave={() => setActive(null)}
                    onFocus={() => setActive(project.id)}
                    onBlur={() => setActive(null)}
                  >
                    <span className="project-name">{project.name}</span>
                    {project.visibility === 'private' ? (
                      <span className="project-flag">{c.private}</span>
                    ) : null}
                    <ArrowUpRight
                      className="project-arrow"
                      size={18}
                      weight="bold"
                      aria-hidden="true"
                    />
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          <div className="home-actions">
            <a className="home-write" href="#contacto">
              <ChatsCircle size={22} weight="duotone" aria-hidden="true" />
              {c.write}
            </a>
            <ul className="home-links">
              {links.map(({ href, label, icon: LinkIcon, external }) => (
                <li key={label}>
                  <a
                    href={href}
                    aria-label={label}
                    data-label={label}
                    {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
                  >
                    <LinkIcon size={22} weight="duotone" aria-hidden="true" />
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <div className="home-meta">
            <LocalClock label={c.clock} />
            <a href={profilePath(language)}>{c.profile}</a>
          </div>
        </div>
      </div>
      <ContactSection t={t} closeHref="#" />
    </SiteLayout>
  );
}
