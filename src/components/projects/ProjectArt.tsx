import { LockSimple, Receipt, Wallet } from '@phosphor-icons/react';
import type { Project } from '@/data/projects';
import { translations, type Language } from '@/utils/translations';
export function ProjectArt({
  project,
  language,
  priority = false,
}: {
  project: Project;
  language: Language;
  priority?: boolean;
}) {
  if (project.image)
    return (
      <figure className="project-frame">
        <img
          className="project-image"
          src={project.image}
          srcSet={`/projects/${project.slug}-cover-480.webp 480w, /projects/${project.slug}-cover-800.webp 800w, ${project.image} 1200w`}
          sizes="(max-width: 760px) 90vw, 56vw"
          alt={project.name + ': ' + project.tagline[language]}
          width="1200"
          height="700"
          loading={priority ? 'eager' : 'lazy'}
          decoding="async"
        />
      </figure>
    );
  const Icon = project.id === 'accounty' ? Wallet : Receipt;
  return (
    <div
      className="project-art"
      role="img"
      aria-label={project.name + '. ' + translations[language].projects.privacyCaption}
    >
      <Icon size={84} weight="duotone" aria-hidden="true" />
      <small>
        <LockSimple size={14} weight="bold" aria-hidden="true" />
        {translations[language].projects.private}
      </small>
    </div>
  );
}
