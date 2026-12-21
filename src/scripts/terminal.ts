/**
 * Browser side of the terminal. Replies are rendered with textContent only, never as HTML.
 *
 * At rest it is a single prompt beside the owl. The history and the puzzle appear above the
 * prompt once the visitor interacts, and fold away again when they move on.
 */
import { puzzles } from '../data/puzzles';
import {
  createSession,
  type Line,
  type Reply,
  type Session,
  type TerminalContent,
  type UiAction,
} from './commands';
import { openBrief } from './dialog';
import { bindPerchedOwl, bindTypingWake } from './owl';
import { isNightPage, isNightRoute, navigate, pageStore, prefersReducedMotion } from './site';

const MAX_LINES = 200;
const FOLD_AFTER_MS = 2500;
const WELCOME = 'Type help to see what you can do here.';

interface View {
  root: HTMLElement;
  screen: HTMLElement;
  log: HTMLElement;
  input: HTMLInputElement;
}

let session: Session | undefined;
let view: View | undefined;
const history: string[] = [];
let cursor = 0;
/** Where the visitor was heading when the puzzle stopped them. Only night routes. */
let destination: string | undefined;

function readContent(): TerminalContent {
  const fallback: TerminalContent = { whoami: '', gitLog: [], secretFact: '' };
  const el = document.querySelector('[data-terminal-content]');
  try {
    return el?.textContent ? (JSON.parse(el.textContent) as TerminalContent) : fallback;
  } catch {
    return fallback;
  }
}

export function getSession(): Session {
  return (session ??= createSession({
    store: pageStore(),
    content: readContent(),
    puzzles,
    inAfterHours: () => isNightPage() && document.documentElement.hasAttribute('data-unlocked'),
  }));
}

/** The pending destination after a correct answer, once. */
export function takeDestination(): string | undefined {
  const to = destination;
  destination = undefined;
  return to;
}

/* ---------- open and fold ---------- */

let foldTimer: number | undefined;

const isOpen = () => view?.root.hasAttribute('data-open') ?? false;

function open() {
  if (!view || isOpen()) return;
  window.clearTimeout(foldTimer);
  // Inline terminals grow upward in the page: keep the prompt where the visitor sees it.
  const before = view.input.getBoundingClientRect().top;
  view.root.dataset.open = '';
  if (view.root.dataset.placement === 'inline') {
    const shift = view.input.getBoundingClientRect().top - before;
    if (shift) window.scrollBy({ top: shift, behavior: 'instant' });
  }
  view.log.scrollTop = view.log.scrollHeight;
}

function fold() {
  if (!view || getSession().phase === 'challenge') return;
  delete view.root.dataset.open;
}

function foldSoon() {
  window.clearTimeout(foldTimer);
  foldTimer = window.setTimeout(() => {
    if (view && !view.root.contains(document.activeElement)) fold();
  }, FOLD_AFTER_MS);
}

/* ---------- rendering ---------- */

function lineElement(line: Line): HTMLElement {
  const p = document.createElement('p');
  p.className = `line line--${line.tone}`;
  if (line.tone === 'owl') {
    const who = document.createElement('span');
    who.className = 'line__who';
    who.textContent = 'owl';
    p.append(who, ' ');
  }
  const text = document.createElement('span');
  text.textContent = line.text;
  p.append(text);
  if (line.action) {
    const { label, command } = line.action;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'line__action';
    button.textContent = label;
    button.addEventListener('click', () => {
      view?.input.focus({ preventScroll: true });
      execute(command);
    });
    p.append(' ', button);
  }
  return p;
}

function append(nodes: HTMLElement[]) {
  if (!view) return;
  view.log.append(...nodes);
  while (view.log.childElementCount > MAX_LINES) view.log.firstElementChild?.remove();
  view.log.scrollTop = view.log.scrollHeight;
}

function echo(input: string) {
  const p = document.createElement('p');
  p.className = 'line line--input';
  const prompt = document.createElement('span');
  prompt.className = 'line__prompt';
  prompt.setAttribute('aria-hidden', 'true');
  prompt.textContent = '$ ';
  const text = document.createElement('span');
  text.textContent = input.trim();
  p.append(prompt, text);
  append([p]);
}

function syncPhase() {
  if (!view) return;
  const challenge = getSession().phase === 'challenge';
  view.root.toggleAttribute('data-challenge', challenge);
  if (challenge) open();
}

function perform(action: UiAction) {
  switch (action.type) {
    case 'navigate':
      navigate(action.to);
      break;
    case 'open-brief':
      openBrief(action.note);
      break;
    case 'enter-after-hours':
      document.dispatchEvent(new CustomEvent('night-owl:enter'));
      break;
    case 'clear':
      break;
  }
}

export function handle(reply: Reply): void {
  if (reply.actions.some((action) => action.type === 'clear')) view?.log.replaceChildren();
  if (reply.lines.length > 0) open();
  append(reply.lines.map(lineElement));
  syncPhase();
  reply.actions.forEach(perform);
}

export function execute(input: string): void {
  open();
  echo(input);
  handle(getSession().run(input));
}

/**
 * A locked link was followed: show "access denied", open the puzzle and bring the prompt into
 * view so the visitor can answer at once. `to` is remembered only if it is a hidden-section page.
 */
export function requestAccess(to?: string, options: { focus?: boolean } = {}): boolean {
  if (!view) return false;
  const { focus = true } = options;
  destination = to && isNightRoute(to) ? to : undefined;
  if (getSession().phase === 'locked') {
    open();
    echo('access --after-hours');
  }
  handle(getSession().requestAccess());
  if (focus) {
    // After the reply is in, so the prompt lands in view below it.
    view.input.focus({ preventScroll: true });
    view.input.closest('.terminal__bar')?.scrollIntoView({
      block: 'end',
      behavior: prefersReducedMotion() ? 'auto' : 'smooth',
    });
  }
  return true;
}

/** Start over: a fresh, locked session and an empty history. Used when a cached page returns. */
export function resetTerminal(): void {
  session = undefined;
  destination = undefined;
  if (!view) return;
  const welcome = document.createElement('p');
  welcome.className = 'line line--muted';
  welcome.textContent = WELCOME;
  view.log.replaceChildren(welcome);
  view.input.value = '';
  view.root.removeAttribute('data-typed');
  delete view.root.dataset.open;
  syncPhase();
}

/* ---------- mounting ---------- */

export function mountTerminal(root: HTMLElement): void {
  const screen = root.querySelector<HTMLElement>('[data-screen]');
  const log = root.querySelector<HTMLElement>('[data-log]');
  const input = root.querySelector<HTMLInputElement>('[data-input]');
  const form = root.querySelector<HTMLFormElement>('[data-form]');
  if (!screen || !log || !input || !form) return;
  view = { root, screen, log, input };

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const value = input.value;
    input.value = '';
    root.removeAttribute('data-typed');
    if (!value.trim()) return;
    if (history.at(-1) !== value.trim()) history.push(value.trim());
    cursor = history.length;
    execute(value);
  });

  input.addEventListener('input', () => root.toggleAttribute('data-typed', input.value !== ''));

  input.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowUp' && history.length > 0) {
      cursor = Math.max(0, cursor - 1);
      input.value = history[cursor] ?? '';
    } else if (event.key === 'ArrowDown' && history.length > 0) {
      cursor = Math.min(history.length, cursor + 1);
      input.value = history[cursor] ?? '';
    } else if (event.key === 'Escape') {
      if (getSession().phase === 'challenge') handle(getSession().escape());
      else fold();
      return;
    } else {
      return;
    }
    event.preventDefault();
    root.toggleAttribute('data-typed', input.value !== '');
    const end = input.value.length;
    requestAnimationFrame(() => input.setSelectionRange(end, end));
  });

  root.addEventListener('focusin', () => {
    window.clearTimeout(foldTimer);
    open();
  });
  root.addEventListener('focusout', foldSoon);

  const owl = root.querySelector<HTMLElement>('[data-owl]');
  if (owl) {
    bindPerchedOwl(owl, () => handle(getSession().owl()));
    bindTypingWake(owl, root.querySelector<HTMLElement>('[data-bubble]'), input);
  }

  syncPhase();
}

export function initTerminal(): void {
  const root = document.querySelector<HTMLElement>('[data-terminal]');
  if (root) mountTerminal(root);
}
