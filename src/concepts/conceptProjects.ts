import { projects } from '@/data/projects';

/** The concept previews were laid out for these four projects; newer ones appear on the main site only. */
const CONCEPT_IDS = ['karuplan', 'qlinnt', 'accounty', 'invoicegen-pro'];
export const conceptProjects = projects.filter((project) => CONCEPT_IDS.includes(project.id));
