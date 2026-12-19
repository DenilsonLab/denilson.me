import { monogram } from '@/config/brand';

/** The "d" monogram, drawn in currentColor so CSS can animate it. */
export function BrandMark({ className = '' }: { className?: string }) {
  const { bowl, stem } = monogram;
  return (
    <svg className={'brand-mark ' + className} viewBox="0 0 64 64" aria-hidden="true">
      <circle
        className="brand-mark-bowl"
        cx={bowl.cx}
        cy={bowl.cy}
        r={bowl.r}
        fill="none"
        stroke="currentColor"
        strokeWidth={bowl.stroke}
      />
      <rect
        className="brand-mark-stem"
        x={stem.x}
        y={stem.y}
        width={stem.width}
        height={stem.height}
        rx={stem.rx}
        fill="currentColor"
      />
    </svg>
  );
}
