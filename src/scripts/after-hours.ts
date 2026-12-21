/**
 * The hidden section's pages: the After Hours landing and each Bug Graveyard article.
 *
 * Locked, a night page shows its gate in daylight with the puzzle open in the terminal.
 * Solving it there reveals the page in place; solving it anywhere else travels to the page the
 * visitor was heading for. Either way the owl flies and the scenery turns to night.
 */
import { flyAcross } from './owl';
import { applyWorld, isNightPage, navigate, pageStore, prefersReducedMotion, track } from './site';
import { nightfall } from './sunrise';
import {
  getSession,
  mountTerminal,
  requestAccess,
  resetTerminal,
  takeDestination,
} from './terminal';

const root = document.documentElement;

function perchRect(): DOMRect | null {
  return document.querySelector('[data-owl]')?.getBoundingClientRect() ?? null;
}

/** Fade in what nightfall held back, and bring the perched owl home. */
function showWorld(animate: boolean) {
  delete root.dataset.greetingPending;
  delete root.dataset.flying;
  if (!animate || prefersReducedMotion()) return;
  for (const el of document.querySelectorAll<HTMLElement>('[data-reveal]')) {
    el.animate(
      [
        { opacity: 0, transform: 'translateY(10px)' },
        { opacity: 1, transform: 'none' },
      ],
      { duration: 600, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' },
    );
  }
  document
    .querySelector('[data-owl]')
    ?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 500, easing: 'ease-out' });
}

/**
 * Nightfall: the owl wakes and flies across while the scenery darkens, then the page appears.
 * About 3.4 seconds; nothing is blocked, and leaving or skipping jumps straight to the end.
 */
function arrive(from: DOMRect | null) {
  const signal = new AbortController();
  let done = false;
  const finish = () => {
    if (done) return;
    done = true;
    untrack();
    root.removeAttribute('data-arriving');
    showWorld(!signal.signal.aborted);
  };
  const untrack = track(() => {
    signal.abort();
    finish();
  });

  root.dataset.arriving = '';
  root.dataset.greetingPending = '';
  root.dataset.flying = '';
  void Promise.all([flyAcross({ from, signal: signal.signal }), nightfall(signal.signal)]).then(
    finish,
  );
}

function reveal(arriving: boolean) {
  const from = perchRect();
  root.dataset.unlocked = '';
  applyWorld('night');
  if (arriving && !prefersReducedMotion()) arrive(from);
  else {
    root.removeAttribute('data-arriving');
    showWorld(false);
  }
}

/** Show the gate: daylight, the page held back, and the puzzle open in the terminal. */
function showGate(focus: boolean) {
  root.removeAttribute('data-unlocked');
  root.removeAttribute('data-arriving');
  applyWorld('day');
  requestAccess(undefined, { focus });
}

/** No sessionStorage: fetch the hidden page and show it here, keeping state in memory. */
async function swapInPlace(to: string): Promise<void> {
  let doc: Document;
  try {
    const response = await fetch(to);
    if (!response.ok) throw new Error(String(response.status));
    doc = new DOMParser().parseFromString(await response.text(), 'text/html');
  } catch {
    window.location.assign(to);
    return;
  }
  const nextMain = doc.querySelector('main');
  const main = document.querySelector('main');
  if (!nextMain || !main) {
    window.location.assign(to);
    return;
  }

  for (const node of doc.head.querySelectorAll('link[rel="stylesheet"], style')) {
    const present =
      node instanceof HTMLLinkElement
        ? document.head.querySelector(`link[rel="stylesheet"][href="${node.getAttribute('href')}"]`)
        : [...document.head.querySelectorAll('style')].some(
            (s) => s.textContent === node.textContent,
          );
    if (!present) document.head.append(document.importNode(node, true));
  }

  const from = perchRect();
  document.querySelectorAll('[data-terminal]').forEach((terminal) => terminal.remove());
  const swapped = document.importNode(nextMain, true);
  swapped.dataset.swapped = '';
  main.replaceWith(swapped);
  document.title = doc.title;
  root.setAttribute('data-night-page', '');
  const surface = doc.documentElement.dataset.surface;
  if (surface) root.dataset.surface = surface;
  window.scrollTo(0, 0);

  const terminal = document.querySelector<HTMLElement>('[data-terminal]');
  if (terminal) mountTerminal(terminal);
  getSession().arrive();
  getSession().consumeArrival();
  root.dataset.unlocked = '';
  applyWorld('night');
  if (prefersReducedMotion()) showWorld(false);
  else arrive(from);
  document.querySelector<HTMLElement>('[data-reveal] h1')?.focus({ preventScroll: true });
}

async function enter() {
  if (isNightPage()) {
    // Solved on a hidden page itself: reveal it in place.
    getSession().arrive();
    getSession().consumeArrival();
    window.scrollTo({ top: 0, behavior: 'auto' });
    reveal(true);
    document.querySelector<HTMLElement>('[data-reveal] h1')?.focus({ preventScroll: true });
    return;
  }
  const to = takeDestination() ?? '/after-hours/';
  if (pageStore().persistent) navigate(to);
  else await swapInPlace(to);
}

/** The back/forward cache brought a night page back: open with nightfall, or locked again. */
export function restoreNightPage(crossing: string | null, unlocked: boolean): void {
  if (!isNightPage()) return;
  // The cached terminal may be mid-puzzle or out of date: start again from what is stored.
  resetTerminal();
  if (!unlocked) {
    showGate(false);
    return;
  }
  if (crossing === 'nightfall') arrive(perchRect());
}

export function initAfterHours(): void {
  document.addEventListener('night-owl:enter', () => void enter());
  if (!isNightPage()) return;

  const session = getSession();
  if (session.phase === 'unlocked') {
    // The head script already decided whether this visit crossed over (or just solved).
    session.consumeArrival();
    reveal(root.hasAttribute('data-arriving'));
    return;
  }
  // Locked: the puzzle is the way in. Don't move focus on a fresh page load.
  showGate(false);
}
