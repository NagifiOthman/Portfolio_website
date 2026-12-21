/** Page-wide singletons shared by the browser modules. */
import { decideTheme, type Crossing, type World } from './theme';
import { KEYS, createSessionStore, lock, type SessionStore } from './unlock';

let store: SessionStore | undefined;

/** One store per page, so every module sees the same in-memory fallback. */
export const pageStore = (): SessionStore => (store ??= createSessionStore());

export const prefersReducedMotion = (): boolean =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** This page belongs to the hidden section. Set at build time on <html>. */
export const isNightPage = (): boolean => document.documentElement.hasAttribute('data-night-page');

let routes: Set<string> | undefined;

/** Only the hidden section's own pages can be a destination after the puzzle. */
export function isNightRoute(path: string): boolean {
  if (!routes) {
    let list: unknown = [];
    try {
      list = JSON.parse(document.getElementById('night-routes')?.textContent ?? '[]');
    } catch {
      /* no routes: nothing is a valid destination */
    }
    routes = new Set(Array.isArray(list) ? list.filter((r) => typeof r === 'string') : []);
  }
  return routes.has(path);
}

const THEME_COLOR: Record<World, string> = { day: '#1d3a4a', night: '#071022' };

/** Show `world` now, and remember it so the next page can tell whether the visitor crossed over. */
export function applyWorld(world: World): void {
  const root = document.documentElement;
  if (world === 'night') root.dataset.world = 'night';
  else delete root.dataset.world;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEME_COLOR[world]);
  pageStore().set(KEYS.lastWorld, world);
}

/**
 * The back/forward cache restored this page, so the head script didn't run again.
 * Re-read the unlock, lock again if this is a regular page, settle the theme, and report
 * whether a crossing animation is due.
 */
export function restoreTheme(): { crossing: Crossing; unlocked: boolean } {
  const root = document.documentElement;
  const store = pageStore();
  const decision = decideTheme({
    nightPage: isNightPage(),
    unlocked: store.get(KEYS.unlocked) === '1',
    previous: store.get(KEYS.lastWorld),
    navigation: 'restore',
    fromSite: true,
    justSolved: false,
    reducedMotion: prefersReducedMotion(),
  });
  if (decision.relock) lock(store);
  root.toggleAttribute('data-unlocked', decision.unlocked);
  root.removeAttribute('data-arriving');
  root.removeAttribute('data-dawn');
  applyWorld(decision.world);
  if (decision.crossing === 'sunrise') {
    root.dataset.world = 'night';
    root.dataset.dawn = '';
  }
  if (decision.crossing === 'nightfall') root.dataset.arriving = '';
  return { crossing: decision.crossing, unlocked: decision.unlocked };
}

/* ---------- transitions that must not outlive the page ---------- */

const running = new Set<() => void>();
let skip: HTMLButtonElement | undefined;

function syncSkip() {
  if (running.size === 0) {
    skip?.remove();
    skip = undefined;
    return;
  }
  if (skip) return;
  // Offered, never forced: it doesn't take focus, and Escape does the same.
  skip = document.createElement('button');
  skip.type = 'button';
  skip.className = 'skip-transition';
  skip.textContent = 'Skip animation';
  skip.addEventListener('click', settleTransitions);
  document.body.append(skip);
}

/** Register a running transition's early finish. Returns a function that unregisters it. */
export function track(finish: () => void): () => void {
  running.add(finish);
  syncSkip();
  return () => {
    running.delete(finish);
    syncSkip();
  };
}

/** Jump every running transition to its end, e.g. on Escape or when the page is hidden. */
export function settleTransitions(): void {
  for (const finish of [...running]) finish();
  running.clear();
  syncSkip();
}

export const transitionsRunning = (): boolean => running.size > 0;

/** Only fixed, known routes reach this; visitor input never becomes a URL. */
export function navigate(to: string): void {
  // Without storage, the hidden section can be swapped into this URL; leaving it still needs a load.
  const swapped = document.querySelector('[data-swapped]') !== null;
  if (to === window.location.pathname && !swapped) return;
  window.location.assign(to);
}
