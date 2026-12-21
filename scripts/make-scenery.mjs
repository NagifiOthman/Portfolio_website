/**
 * Builds the site's scenery from one photograph. Run once, by hand, when the photo changes:
 *
 *   node scripts/make-scenery.mjs <path to the original photo>
 *
 * Source: "Mt. Niblock reflected in Lake Herbert" by Holly Occhipinti, CC BY 2.0,
 * https://commons.wikimedia.org/wiki/File:Mt._Niblock_reflected_in_Lake_Herbert.jpg
 * Changes: cropped, colour-graded, softened; the night version is a day-for-night grade of the
 * same frame, so the ridgeline, shoreline and reflections line up when the two crossfade.
 *
 * Writes src/assets/scenery/{day,night}{,-portrait}.jpg and src/data/stars.json.
 * The portrait files are a centred crop of the full height, so on any screen narrower than 3:4
 * they show exactly what the landscape files would.
 */
import { mkdir, writeFile } from 'node:fs/promises';
import sharp from 'sharp';

const [source] = process.argv.slice(2);
if (!source) {
  console.error('usage: node scripts/make-scenery.mjs <photo>');
  process.exit(1);
}

const OUT = 'src/assets/scenery';
const WIDTH = 3200;
const PORTRAIT_ASPECT = 3 / 4;

const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const smooth = (a, b, v) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const mix = (a, b, t) => a + (b - a) * t;

await mkdir(OUT, { recursive: true });

const base = sharp(source).resize({ width: WIDTH });
const { data, info } = await base.removeAlpha().raw().toBuffer({ resolveWithObject: true });
const { width: W, height: H } = info;

/* ---------- day: cooler, a little quieter than the camera's grade ---------- */

const day = Buffer.alloc(data.length);
for (let i = 0; i < data.length; i += 3) {
  let r = data[i] / 255;
  let g = data[i + 1] / 255;
  let b = data[i + 2] / 255;
  const l = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  // Desaturate by a fifth, then lean the greens toward teal.
  r = mix(l, r, 0.8);
  g = mix(l, g, 0.8);
  b = mix(l, b, 0.8);
  g = g * 0.98 + b * 0.02;
  b = b * 0.97 + g * 0.05;
  r *= 0.96;
  if (i / 3 / W > 0.6 * H) {
    // The lake: a touch more teal.
    r *= 0.94;
    b = b * 0.96 + g * 0.06;
  }
  day[i] = clamp(r) * 255;
  day[i + 1] = clamp(g) * 255;
  day[i + 2] = clamp(b) * 255;
}

/* ---------- night: the same frame by moonlight ---------- */

const horizon = 0.34 * H; // top of the ridge band, roughly
const shore = 0.6 * H; // where the reflections start
const night = Buffer.alloc(data.length);
const skyMask = new Float32Array(W * H);
for (let y = 0; y < H; y++) {
  for (let x = 0; x < W; x++) {
    const p = y * W + x;
    const i = p * 3;
    const r = data[i] / 255;
    const g = data[i + 1] / 255;
    const b = data[i + 2] / 255;
    const l = 0.2126 * r + 0.7152 * g + 0.0722 * b;

    // Clear sky (and its reflection) is strongly blue; shaded snow is only slightly blue.
    const sky = smooth(0.2, 0.36, b - r) * smooth(0.45, 0.6, b);
    skyMask[p] = y < shore ? sky : 0;

    let sr, sg, sb;
    if (y < shore) {
      const t = clamp(y / horizon);
      sr = mix(0.01, 0.07, t * t);
      sg = mix(0.025, 0.15, t * t);
      sb = mix(0.08, 0.36, t * t);
    } else {
      const t = clamp((y - shore) / (H - shore));
      sr = mix(0.04, 0.014, t);
      sg = mix(0.08, 0.03, t);
      sb = mix(0.19, 0.085, t);
    }

    // Everything else keeps its light but loses its colour: moonlit blue, shadows near black.
    const m = Math.pow(l, 1.9) * 1.02;
    let nr = 0.008 + m * 0.58;
    let ng = 0.016 + m * 0.72;
    let nb = 0.05 + m * 1.0;
    if (y >= shore) {
      nr *= 0.55;
      ng *= 0.6;
      nb *= 0.7;
    }

    night[i] = clamp(mix(nr, sr, sky)) * 255;
    night[i + 1] = clamp(mix(ng, sg, sky)) * 255;
    night[i + 2] = clamp(mix(nb, sb, sky)) * 255;
  }
}

/* ---------- gentle softness: more on the trees and shore, less on the peaks ---------- */

async function soften(pixels) {
  const raw = { raw: { width: W, height: H, channels: 3 } };
  const light = await sharp(pixels, raw).blur(1.1).raw().toBuffer();
  const strong = await sharp(pixels, raw).blur(3.2).raw().toBuffer();
  const out = Buffer.alloc(pixels.length);
  for (let y = 0; y < H; y++) {
    // 0 on the peaks, 1 from the tree line down, a little less on the open water.
    const w = smooth(0.3 * H, 0.46 * H, y) * (1 - 0.25 * smooth(0.7 * H, H, y));
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 3;
      for (let c = 0; c < 3; c++) out[i + c] = mix(light[i + c], strong[i + c], w);
    }
  }
  return out;
}

async function save(pixels, name) {
  const raw = { raw: { width: W, height: H, channels: 3 } };
  const full = sharp(pixels, raw).jpeg({ quality: 88, mozjpeg: true });
  await full.toFile(`${OUT}/${name}.jpg`);
  const cropW = Math.round(H * PORTRAIT_ASPECT);
  await sharp(pixels, raw)
    .extract({ left: Math.round((W - cropW) / 2), top: 0, width: cropW, height: H })
    .jpeg({ quality: 88, mozjpeg: true })
    .toFile(`${OUT}/${name}-portrait.jpg`);
}

await save(await soften(day), 'day');
await save(await soften(night), 'night');

/* ---------- stars: sparse and fine, only where there was open sky ---------- */

let seed = 20261221;
const random = () => {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 2 ** 32;
};
const stars = [];
for (let tries = 0; stars.length < 80 && tries < 40000; tries++) {
  const x = Math.round(random() * W);
  const y = Math.round(random() * horizon * 0.95);
  // Keep clear of the ridge: open sky in a small neighbourhood.
  let open = true;
  for (let dy = -24; dy <= 24 && open; dy += 8) {
    for (let dx = -24; dx <= 24 && open; dx += 8) {
      const yy = clamp(y + dy, 0, H - 1);
      const xx = clamp(x + dx, 0, W - 1);
      if (skyMask[yy * W + xx] < 0.95) open = false;
    }
  }
  if (!open) continue;
  const bright = random() < 0.12;
  stars.push([
    x,
    y,
    +(bright ? 3 + random() * 1.4 : 1.6 + random() * 1.2).toFixed(1),
    +(bright ? 0.9 : 0.35 + random() * 0.4).toFixed(2),
  ]);
}

await writeFile(
  'src/data/stars.json',
  JSON.stringify({ width: W, height: H, stars }, null, 0) + '\n',
);
console.log(`scenery ${W}x${H}, ${stars.length} stars`);
