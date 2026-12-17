import { ArrowUpRight } from 'lucide-react';
import { SiteLayout } from './layout/SiteLayout';
import { ContactSection } from './components/sections/ContactSection';
import { Nanduti } from './components/common/Nanduti';
import { ProjectArt } from './components/projects/ProjectArt';
import { projects } from './data/projects';
import { site } from './config/site';
import { translations } from './utils/translations';
import { profilePath, projectPath, type Page } from './utils/routes';

const copy = {
  es: {
    hello: 'Hola, soy Denilson.',
    intro:
      'Desarrollador web en Paraguay. Hago sitios WordPress y herramientas a medida con PHP, React y Node.js, pensadas para que el día a día sea más simple.',
    see: 'Ver proyectos',
    write: 'Escribirme',
    projectsTitle: 'Proyectos',
    projectsIntro: 'Dos sitios públicos y dos herramientas de uso personal.',
    aboutTitle: 'Sobre mí',
    based: 'Desde',
    basedValue: 'Paraguay, UTC−3',
    tools: 'Trabajo con',
    team: 'Equipo',
    study: 'Formación',
    profile: 'Ver el perfil completo',
    lace: 'El ñandutí, encaje paraguayo cuyo nombre en guaraní significa tela de araña: una web hecha a mano.',
  },
  en: {
    hello: 'Hi, I’m Denilson.',
    intro:
      'Web developer in Paraguay. I build WordPress sites and custom tools with PHP, React and Node.js, made to keep everyday work simple.',
    see: 'See projects',
    write: 'Write to me',
    projectsTitle: 'Projects',
    projectsIntro: 'Two public websites and two tools for personal use.',
    aboutTitle: 'About me',
    based: 'Based in',
    basedValue: 'Paraguay, UTC−3',
    tools: 'I work with',
    team: 'Team',
    study: 'Education',
    profile: 'See the full profile',
    lace: 'Ñandutí, a Paraguayan lace whose Guaraní name means spider web: a web made by hand.',
  },
};

export function HomeSite({ page }: { page: Page }) {
  const language = page.language;
  const c = copy[language];
  const t = translations[language];
  return (
    <SiteLayout page={page}>
      <section className="home-hero" aria-labelledby="home-title">
        <div className="home-hero-text">
          <h1 id="home-title">{c.hello}</h1>
          <p>{c.intro}</p>
          <div className="actions">
            <a className="button" href="#proyectos">
              {c.see}
            </a>
            <a className="button button-secondary" href="#contacto">
              {c.write}
            </a>
          </div>
        </div>
        <figure className="home-portrait">
          <Nanduti hole={27} className="home-lace" />
          <img
            src="/profile-448.webp"
            srcSet="/profile-224.webp 224w, /profile-448.webp 448w"
            sizes="(min-width: 900px) 240px, 45vw"
            width="448"
            height="448"
            alt="Denilson Arguello"
          />
          <figcaption>{c.lace}</figcaption>
        </figure>
      </section>

      <section id="proyectos" className="home-projects" aria-labelledby="projects-title">
        <header className="home-section-head">
          <h2 id="projects-title">{c.projectsTitle}</h2>
          <p>{c.projectsIntro}</p>
        </header>
        <ul className="project-list">
          {projects.map((project) => (
            <li key={project.id} className={'project-row is-' + project.visibility}>
              <a
                className="project-row-art"
                href={projectPath(project.slug, language)}
                tabIndex={-1}
                aria-hidden="true"
              >
                <ProjectArt project={project} language={language} />
              </a>
              <div className="project-row-text">
                <h3>
                  <a href={projectPath(project.slug, language)}>{project.name}</a>
                </h3>
                <p className="project-tagline">{project.tagline[language]}</p>
                <p>{project.description[language]}</p>
                <p className="project-stack">{project.stack.join(', ')}</p>
                {project.url ? (
                  <a
                    className="text-link"
                    href={project.url}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {t.projects.visit}
                    <ArrowUpRight size={16} aria-hidden="true" />
                  </a>
                ) : (
                  <p className="project-private">{t.projects.private}</p>
                )}
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className="home-about" aria-labelledby="about-title">
        <header className="home-section-head">
          <h2 id="about-title">{c.aboutTitle}</h2>
          <p>{t.about.intro}</p>
        </header>
        <dl className="facts">
          <div>
            <dt>{c.based}</dt>
            <dd>{c.basedValue}</dd>
          </div>
          <div>
            <dt>{c.tools}</dt>
            <dd>PHP, WordPress, React, Node.js</dd>
          </div>
          <div>
            <dt>{c.team}</dt>
            <dd>
              <a href={site.team} target="_blank" rel="noopener noreferrer">
                OnlineHelp
              </a>
            </dd>
          </div>
          <div>
            <dt>{c.study}</dt>
            <dd>SNPP, 2017</dd>
          </div>
        </dl>
        <a className="text-link" href={profilePath(language)}>
          {c.profile}
        </a>
      </section>

      <ContactSection t={t} />
    </SiteLayout>
  );
}
