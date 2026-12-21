/**
 * Which theme a page shows, whether the hidden section stays open, and whether getting there
 * deserves an animation.
 *
 * The night section is one temporary visit. Solving the puzzle opens it; moving between its
 * pages keeps it open; arriving on any regular page closes it again, so the next visit needs
 * the puzzle. Only an open night page is dark. Crossing between day and night by following a
 * link or using Back/Forward plays nightfall (in) or sunrise (out). A refresh, a typed address
 * or reduced motion shows the final theme at once.
 */
import type { KEYS } from './unlock';

export type World = 'day' | 'night';
export type Crossing = 'nightfall' | 'sunrise' | null;

export interface ThemeInput {
  /** This page belongs to the hidden section (/after-hours/ and its articles). */
  nightPage: boolean;
  /** The stored unlock flag, before this page applies its own rules. */
  unlocked: boolean;
  /** The theme of the previous page in this tab, or null on the first page. */
  previous: string | null;
  /** 'navigate', 'reload' or 'back_forward' from Navigation Timing, or 'restore' for the back/forward cache. */
  navigation: string;
  /** For 'navigate': the visitor followed a link on this site rather than typing the address. */
  fromSite: boolean;
  /** A correct answer was just given and the owl hasn't flown yet. */
  justSolved: boolean;
  reducedMotion: boolean;
}

export interface ThemeDecision {
  world: World;
  crossing: Crossing;
  /** The hidden section is open on this page. */
  unlocked: boolean;
  /** The visitor left the hidden section: clear the stored unlock. */
  relock: boolean;
}

/**
 * Inlined into the page head as source text (see BaseLayout), so it must stay self-contained:
 * no imports, no helpers outside this function.
 */
export function decideTheme(input: ThemeInput): ThemeDecision {
  const relock = input.unlocked && !input.nightPage;
  const unlocked = input.unlocked && input.nightPage;
  const world: World = unlocked ? 'night' : 'day';
  const moved =
    input.navigation === 'back_forward' ||
    input.navigation === 'restore' ||
    (input.navigation === 'navigate' && input.fromSite);
  let crossed = moved && input.previous !== null && input.previous !== world;
  if (world === 'night' && input.justSolved) crossed = true;
  let crossing: Crossing = null;
  if (crossed && !input.reducedMotion) crossing = world === 'night' ? 'nightfall' : 'sunrise';
  return { world, crossing, unlocked, relock };
}

/**
 * Runs in <head> before first paint, inlined as source text with `decide` passed in.
 * Applies the unlock state and the page's theme, and marks a pending crossing:
 * `data-arriving` holds an open night page in daylight until nightfall plays;
 * `data-dawn` holds a regular page at night until the sun rises.
 */
export function bootTheme(keys: typeof KEYS, nightPage: boolean, decide: typeof decideTheme): void {
  const root = document.documentElement;
  root.classList.add('js');
  try {
    const store = window.sessionStorage;
    const entry = performance.getEntriesByType('navigation')[0] as
      PerformanceNavigationTiming | undefined;
    let fromSite = false;
    try {
      fromSite = new URL(document.referrer).origin === window.location.origin;
    } catch {
      // No referrer: the address was typed, bookmarked or opened from elsewhere.
    }
    const theme = decide({
      nightPage,
      unlocked: store.getItem(keys.unlocked) === '1',
      previous: store.getItem(keys.lastWorld),
      navigation: entry ? entry.type : 'navigate',
      fromSite,
      justSolved: store.getItem(keys.arrival) === '1',
      reducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    });
    if (theme.relock) {
      store.removeItem(keys.unlocked);
      store.removeItem(keys.arrival);
    }
    store.setItem(keys.lastWorld, theme.world);
    if (theme.unlocked) root.setAttribute('data-unlocked', '');
    if (theme.world === 'night' || theme.crossing === 'sunrise') {
      root.setAttribute('data-world', 'night');
    }
    if (theme.world === 'night') {
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', '#071022');
    }
    if (theme.crossing === 'nightfall') root.setAttribute('data-arriving', '');
    if (theme.crossing === 'sunrise') root.setAttribute('data-dawn', '');
  } catch {
    // Storage blocked: the page starts locked and in daylight.
  }
}
