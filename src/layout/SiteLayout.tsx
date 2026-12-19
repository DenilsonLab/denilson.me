import { useEffect, useRef, type ReactNode } from 'react';
import { List } from '@phosphor-icons/react';
import '@fontsource-variable/geologica/full.css';
import { gamePath, homePath, profilePath, projectsPath, type Page } from '@/utils/routes';
import { translations } from '@/utils/translations';
import { BrandMark } from '@/components/common/BrandMark';
import './site.css';

export function SiteLayout({
  page,
  children,
  footer = true,
}: {
  page: Page;
  children: ReactNode;
  footer?: boolean;
}) {
  const menu = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === 'Escape' && menu.current?.open) {
        menu.current.open = false;
        menu.current.querySelector('summary')?.focus();
      }
    }
    document.addEventListener('keydown', closeOnEscape);
    return () => document.removeEventListener('keydown', closeOnEscape);
  }, []);
  const es = page.language === 'es';
  const t = translations[page.language];
  const home = homePath(page.language);
  const links = [
    {
      href: projectsPath(page.language),
      label: t.nav.projects,
      current: page.kind === 'projects' || page.kind === 'project',
    },
    {
      href: profilePath(page.language),
      label: es ? 'Perfil' : 'Profile',
      current: page.kind === 'profile',
    },
    { href: gamePath(page.language), label: es ? 'Juego' : 'Game', current: page.kind === 'game' },
    { href: home + '#contacto', label: t.nav.contact, current: false },
  ];
  const navigation = links.map((link) => (
    <a
      key={link.href}
      href={link.href}
      aria-current={link.current ? 'page' : undefined}
      onClick={() => menu.current?.removeAttribute('open')}
    >
      {link.label}
    </a>
  ));
  return (
    <div className={'portfolio-site' + (page.kind === 'home' ? ' is-home' : '')}>
      <a className="skip-link" href="#main">
        {t.skip}
      </a>
      <header className="site-header">
        <a className="site-brand" href={home} aria-label="Denilson Arguello">
          <BrandMark />
          <span>denilson</span>
        </a>
        <nav className="site-nav" aria-label={es ? 'Navegación principal' : 'Main navigation'}>
          {navigation}
        </nav>
        <div className="site-tools">
          {page.alternate ? (
            <a
              className="site-language"
              href={page.alternate}
              hrefLang={es ? 'en' : 'es'}
              lang={es ? 'en' : 'es'}
            >
              {t.language}
            </a>
          ) : null}
          <details className="site-menu" ref={menu}>
            <summary aria-label={es ? 'Abrir navegación' : 'Open navigation'}>
              <List size={22} weight="bold" aria-hidden="true" />
            </summary>
            <nav className="mobile-menu" aria-label={es ? 'Navegación móvil' : 'Mobile navigation'}>
              {navigation}
            </nav>
          </details>
        </div>
      </header>
      <main id="main" tabIndex={-1}>
        {children}
      </main>
      {footer ? (
        <footer className="site-footer">
          <p>{es ? 'Desarrollo web desde Paraguay.' : 'Web development from Paraguay.'}</p>
          <a href={home}>{es ? 'Volver al inicio' : 'Back to home'}</a>
        </footer>
      ) : null}
    </div>
  );
}
