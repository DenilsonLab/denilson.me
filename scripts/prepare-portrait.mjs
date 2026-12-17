import sharp from 'sharp';
/** Duotone portrait: shadows in plum ink, highlights in lilac, keeping the circular alpha. */
const stops = [
  [0, [31, 22, 54]],
  [0.55, [123, 92, 255]],
  [1, [238, 234, 246]],
];
function mix(t) {
  const index = stops.findIndex(([at]) => at >= t);
  if (index <= 0) return stops[0][1];
  const [a, ca] = stops[index - 1];
  const [b, cb] = stops[index];
  const k = (t - a) / (b - a);
  return ca.map((value, channel) => Math.round(value + (cb[channel] - value) * k));
}
const { data, info } = await sharp('src/assets/profile.png')
  .ensureAlpha()
  .raw()
  .toBuffer({ resolveWithObject: true });
for (let i = 0; i < data.length; i += 4) {
  const luma = (0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]) / 255;
  const [r, g, b] = mix(Math.min(1, Math.max(0, (luma - 0.08) / 0.84)));
  data[i] = r;
  data[i + 1] = g;
  data[i + 2] = b;
}
const duotone = sharp(data, { raw: info });
for (const size of [224, 448]) {
  await duotone
    .clone()
    .resize(size, size)
    .webp({ quality: 86 })
    .toFile('public/profile-duo-' + size + '.webp');
}
console.log('Prepared duotone portraits.');
