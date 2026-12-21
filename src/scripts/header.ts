import { getSession, requestAccess } from './terminal';

const isOpen = () => {
  const phase = getSession().phase;
  return phase === 'unlocked' || phase === 'entering';
};

function initMenu() {
  const toggle = document.querySelector<HTMLButtonElement>('[data-menu-toggle]');
  const nav = document.getElementById('site-nav');
  if (!toggle || !nav) return;
  const label = toggle.querySelector('[data-menu-label]');

  const setOpen = (open: boolean) => {
    toggle.setAttribute('aria-expanded', String(open));
    nav.dataset.open = String(open);
    if (label) label.textContent = open ? 'Close' : 'Menu';
  };

  toggle.addEventListener('click', () => setOpen(toggle.getAttribute('aria-expanded') !== 'true'));
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') {
      setOpen(false);
      toggle.focus();
    }
  });
  nav.addEventListener('click', (event) => {
    if ((event.target as Element).closest('a')) setOpen(false);
  });
  window.matchMedia('(min-width: 48rem)').addEventListener('change', () => setOpen(false));
}

/**
 * Links into the hidden section stop at the terminal while it is locked: it explains the lock,
 * opens the puzzle and remembers where the link was going.
 */
function initLockedLinks() {
  document.addEventListener('click', (event) => {
    const link = (event.target as Element | null)?.closest<HTMLAnchorElement>('[data-locked-link]');
    if (!link || isOpen()) return;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
      // A new tab is a new visit: it meets the puzzle there.
      return;
    }
    const to = new URL(link.href, window.location.href);
    const path = to.origin === window.location.origin ? to.pathname : undefined;
    if (requestAccess(path)) event.preventDefault();
  });
}

export function initHeader(): void {
  initMenu();
  initLockedLinks();
}
