/**
 * Ñandutí: Paraguayan radial lace whose Guaraní name means "spider web".
 * Drawn deterministically so server and client markup always match.
 */
export const threads = {
  fucsia: '#d63f78',
  sol: '#f0b23a',
  rio: '#2a8fa8',
  hoja: '#5e8c45',
  yerba: '#1d3428',
} as const;
export type Thread = keyof typeof threads;

const round = (value: number) => Math.round(value * 100) / 100;
function point(radius: number, angle: number) {
  const radians = ((angle - 90) * Math.PI) / 180;
  return [round(50 + radius * Math.cos(radians)), round(50 + radius * Math.sin(radians))];
}
/** Scalloped ring: arcs that bulge outward between each pair of spokes. */
function scallops(inner: number, outer: number, count: number, offset = 0) {
  const step = 360 / count;
  let path = '';
  for (let index = 0; index < count; index++) {
    const start = offset + index * step;
    const [x1, y1] = point(inner, start);
    const [cx, cy] = point(outer, start + step / 2);
    const [x2, y2] = point(inner, start + step);
    path += `M${x1} ${y1}Q${cx} ${cy} ${x2} ${y2}`;
  }
  return path;
}
/** Petals: narrow teardrops pointing outward. */
function petals(inner: number, outer: number, count: number, width: number, offset = 0) {
  const step = 360 / count;
  let path = '';
  for (let index = 0; index < count; index++) {
    const angle = offset + index * step;
    const [x1, y1] = point(inner, angle);
    const [ax, ay] = point((inner + outer) / 2, angle - width);
    const [x2, y2] = point(outer, angle);
    const [bx, by] = point((inner + outer) / 2, angle + width);
    path += `M${x1} ${y1}Q${ax} ${ay} ${x2} ${y2}Q${bx} ${by} ${x1} ${y1}Z`;
  }
  return path;
}

export function Nanduti({
  colors = ['fucsia', 'sol', 'rio'],
  hole = 0,
  detail = 'full',
  className = '',
}: {
  colors?: [Thread, Thread, Thread];
  /** Radius (0–50) left empty in the centre, e.g. for a portrait. */
  hole?: number;
  detail?: 'full' | 'simple';
  className?: string;
}) {
  const [a, b, c] = colors.map((name) => threads[name]);
  const start = Math.max(hole, 6);
  const spokes = detail === 'full' ? 32 : 16;
  const spokePath = Array.from({ length: spokes }, (_, index) => {
    const angle = (index * 360) / spokes;
    const [x1, y1] = point(start, angle);
    const [x2, y2] = point(46, angle);
    return `M${x1} ${y1}L${x2} ${y2}`;
  }).join('');
  const span = 46 - start;
  const at = (fraction: number) => start + span * fraction;
  return (
    <svg
      className={'nanduti ' + className}
      viewBox="0 0 100 100"
      aria-hidden="true"
      focusable="false"
    >
      <path
        d={spokePath}
        stroke={threads.yerba}
        strokeOpacity="0.22"
        strokeWidth="0.25"
        fill="none"
      />
      {hole === 0 ? <circle cx="50" cy="50" r="4" fill={a} /> : null}
      <path
        d={petals(at(0.02), at(0.34), detail === 'full' ? 16 : 8, 5)}
        fill={a}
        fillOpacity="0.9"
      />
      <path
        d={scallops(at(0.34), at(0.46), detail === 'full' ? 32 : 16)}
        stroke={b}
        strokeWidth="0.9"
        fill="none"
      />
      <circle
        cx="50"
        cy="50"
        r={at(0.5)}
        stroke={threads.yerba}
        strokeOpacity="0.35"
        strokeWidth="0.3"
        fill="none"
      />
      <path
        d={petals(
          at(0.52),
          at(0.8),
          detail === 'full' ? 32 : 16,
          2.6,
          180 / (detail === 'full' ? 32 : 16),
        )}
        fill={c}
        fillOpacity="0.85"
      />
      <path
        d={scallops(at(0.82), 49, detail === 'full' ? 24 : 12)}
        stroke={a}
        strokeWidth="1.1"
        fill="none"
      />
      <path d={petals(at(0.86), 48.5, detail === 'full' ? 24 : 12, 1.4)} fill={b} />
    </svg>
  );
}

/** Each project keeps its own thread colours across the site. */
export const projectThreads: Record<string, [Thread, Thread, Thread]> = {
  karuplan: ['sol', 'fucsia', 'hoja'],
  qlinnt: ['rio', 'sol', 'fucsia'],
  accounty: ['fucsia', 'sol', 'rio'],
  'invoicegen-pro': ['hoja', 'rio', 'sol'],
};
