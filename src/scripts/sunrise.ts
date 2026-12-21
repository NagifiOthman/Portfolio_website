/**
 * The scenery between day and night: the same lake, two times of day.
 *
 * Nightfall fades the moonlit photograph in over the daylight one while the owl flies.
 * Sunrise is the way out: the night holds for a moment, a warm glow gathers low on the
 * bottom-right horizon, a sun rises from below that corner on a gentle arc toward the upper
 * left, the sky passes through dawn into cool daylight, and the sun fades before the last frame.
 *
 * Both only change opacity and transforms on a fixed layer behind the content: nothing blocks
 * input, takes focus or moves the page, and each removes itself when done or when skipped.
 */
import { track } from './site';

export const NIGHTFALL_MS = 3200;
export const SUNRISE_MS = 3600;

const scenery = () => document.querySelector<HTMLElement>('[data-scenery]');

/** Wait for the night photograph, but never long: a slow network still gets its night. */
async function nightReady(timeout = 900): Promise<void> {
  const img = scenery()?.querySelector<HTMLImageElement>('[data-night] img');
  if (!img) return;
  img.loading = 'eager';
  const decoded = img.complete ? Promise.resolve() : img.decode().catch(() => undefined);
  await Promise.race([decoded, new Promise((resolve) => window.setTimeout(resolve, timeout))]);
}

/**
 * Darken the scenery into night. Call with `data-world="night"` already set and
 * `data-arriving` still holding the day look; this releases it.
 */
export function nightfall(signal: AbortSignal): Promise<void> {
  const root = document.documentElement;
  const night = scenery()?.querySelector<HTMLElement>('[data-night]');
  const sky = scenery()?.querySelector<HTMLElement>('[data-night-sky]');
  return nightReady().then(() => {
    if (signal.aborted || !night) {
      root.removeAttribute('data-arriving');
      return;
    }
    const fade = night.animate([{ opacity: 0 }, { opacity: 1 }], {
      duration: 2100,
      delay: 900,
      easing: 'ease-in-out',
      fill: 'backwards',
    });
    const stars = sky?.animate([{ opacity: 0 }, { opacity: 1 }], {
      duration: 1200,
      delay: 2000,
      easing: 'ease-out',
      fill: 'backwards',
    });
    root.removeAttribute('data-arriving');
    signal.addEventListener('abort', () => {
      fade.cancel();
      stars?.cancel();
    });
    return Promise.all([fade.finished, stars?.finished]).then(
      () => undefined,
      () => undefined,
    );
  });
}

/** Points along a quadratic curve, for keyframes that follow an arc. */
function arc(
  from: [number, number],
  bend: [number, number],
  to: [number, number],
  steps: number,
): [number, number][] {
  return Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps;
    const a = (1 - t) ** 2;
    const b = 2 * (1 - t) * t;
    const c = t ** 2;
    return [a * from[0] + b * bend[0] + c * to[0], a * from[1] + b * bend[1] + c * to[1]];
  });
}

/** Plays when the head script (or a back/forward restore) marked this page with `data-dawn`. */
export function sunrise(): void {
  const root = document.documentElement;
  const layer = scenery();
  const night = layer?.querySelector<HTMLElement>('[data-night]');
  if (!root.hasAttribute('data-dawn') || !layer || !night) {
    root.removeAttribute('data-dawn');
    if (root.dataset.world && !root.hasAttribute('data-unlocked')) delete root.dataset.world;
    return;
  }

  const glow = document.createElement('div');
  glow.className = 'scenery__dawn';
  const sun = document.createElement('div');
  sun.className = 'scenery__sun';
  // Under the tint, so the text above keeps its contrast while the sun passes.
  layer.querySelector('[data-tint]')?.before(glow, sun);

  const fadeOut = night.animate(
    [{ opacity: 1 }, { opacity: 1, offset: 0.25 }, { opacity: 0, offset: 0.9 }, { opacity: 0 }],
    { duration: SUNRISE_MS, easing: 'ease-in-out', fill: 'forwards' },
  );
  const warm = glow.animate(
    [
      { opacity: 0 },
      { opacity: 0, offset: 0.08 },
      { opacity: 1, offset: 0.42 },
      { opacity: 0.6, offset: 0.7 },
      { opacity: 0 },
    ],
    { duration: SUNRISE_MS, easing: 'ease-in-out', fill: 'forwards' },
  );

  const size = sun.getBoundingClientRect().width;
  const r = size / 2;
  const w = window.innerWidth;
  const h = window.innerHeight;
  // The centre starts just below the bottom-right corner and arcs toward the upper left.
  const path = arc([w - r * 0.6, h + r * 1.2], [w * 0.9, h * 0.42], [w * 0.6, h * 0.2], 8);
  const fade = [0, 0.55, 0.95, 1, 1, 0.9, 0.6, 0.25, 0];
  const rise = sun.animate(
    path.map(([x, y], i) => ({
      transform: `translate(${(x - r).toFixed(1)}px, ${(y - r).toFixed(1)}px)`,
      opacity: fade[i],
    })),
    {
      duration: SUNRISE_MS * 0.82,
      delay: SUNRISE_MS * 0.1,
      easing: 'cubic-bezier(0.3, 0.1, 0.3, 1)',
      fill: 'both',
    },
  );

  let done = false;
  const finish = () => {
    if (done) return;
    done = true;
    untrack();
    // The page's own theme is daylight: settle there, then drop the animations.
    delete root.dataset.world;
    delete root.dataset.dawn;
    fadeOut.cancel();
    warm.cancel();
    rise.cancel();
    glow.remove();
    sun.remove();
  };
  const untrack = track(finish);
  Promise.all([fadeOut.finished, warm.finished, rise.finished]).then(finish, finish);
}

/** On the homepage, the glass deepens once the visitor scrolls past the first screen. */
export function deepenOnScroll(): void {
  const hero = document.querySelector('[data-first-view]');
  if (!hero || !('IntersectionObserver' in window)) return;
  const root = document.documentElement;
  new IntersectionObserver(
    ([entry]) => root.toggleAttribute('data-deep', (entry?.intersectionRatio ?? 0) < 0.6),
    { threshold: [0, 0.6, 1] },
  ).observe(hero);
}
