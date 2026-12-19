/** Canonical vector geometry shared by the React marks and generated brand assets. */
/** Original "D" mark, still used by the /conceptos previews. */
export const brandMarkPath =
  'M10 8H30C45 8 56 18 56 32S45 56 30 56H24L34 44C40 42 44 38 44 32C44 25 38 20 30 20H22V40L10 54V8Z';

/** Current monogram: a geometric lowercase "d" (ring bowl and rounded stem) on a 64 grid. */
export const monogram = {
  bowl: { cx: 32, cy: 38, r: 11.5, stroke: 7 },
  stem: { x: 40, y: 11, width: 7, height: 42, rx: 3.5 },
};

export const brandColors = {
  ink: '#1f1636',
  paper: '#eeeaf6',
  violet: '#7b5cff',
  lime: '#d4f06a',
};

/** SVG markup for the monogram, for scripts that write files. */
export function monogramSvg(color: string) {
  const { bowl, stem } = monogram;
  return (
    `<circle cx="${bowl.cx}" cy="${bowl.cy}" r="${bowl.r}" fill="none" stroke="${color}" stroke-width="${bowl.stroke}"/>` +
    `<rect x="${stem.x}" y="${stem.y}" width="${stem.width}" height="${stem.height}" rx="${stem.rx}" fill="${color}"/>`
  );
}
