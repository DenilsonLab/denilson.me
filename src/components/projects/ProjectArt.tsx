import { LockKeyhole } from 'lucide-react';
import type { Project } from '@/data/projects';
import { translations, type Language } from '@/utils/translations';
import { Nanduti, projectThreads } from '../common/Nanduti';
export function ProjectArt({
  project,
  language,
  priority = false,
}: {
  project: Project;
  language: Language;
  priority?: boolean;
}) {
  const colors = projectThreads[project.id] ?? ['fucsia', 'sol', 'rio'];
  if (project.image)
    return (
      <figure className={'project-frame thread-' + colors[0]}>
        <Nanduti colors={colors} detail="simple" className="project-frame-lace" />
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
  return (
    <div
      className={'project-art thread-' + colors[0]}
      role="img"
      aria-label={project.name + '. ' + translations[language].projects.privacyCaption}
    >
      <Nanduti colors={colors} />
      <small>
        <LockKeyhole size={14} aria-hidden="true" />
        {translations[language].projects.private}
      </small>
    </div>
  );
}
