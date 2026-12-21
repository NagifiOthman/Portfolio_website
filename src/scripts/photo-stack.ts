export type Gesture = 'tap' | 'next' | 'previous' | 'none';

const TAP_SLOP = 10;
const SWIPE_DISTANCE = 40;

/** Decide what a pointer movement meant. Mostly vertical movement belongs to page scrolling. */
export function classifyGesture(dx: number, dy: number): Gesture {
  const ax = Math.abs(dx);
  const ay = Math.abs(dy);
  if (ax < TAP_SLOP && ay < TAP_SLOP) return 'tap';
  if (ax >= SWIPE_DISTANCE && ax > ay * 1.2) return dx < 0 ? 'next' : 'previous';
  return 'none';
}

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function initStack(root: HTMLElement) {
  const deck = root.querySelector<HTMLElement>('[data-deck]');
  const cards = [...root.querySelectorAll<HTMLElement>('[data-card]')];
  const position = root.querySelector<HTMLElement>('[data-position]');
  const announcer = root.querySelector<HTMLElement>('[data-announcer]');
  if (!deck || cards.length === 0) return;

  let active = 0;
  let suppressClick = false;

  function flip(card: HTMLElement, flipped: boolean) {
    card.dataset.flipped = String(flipped);
    const button = card.querySelector<HTMLButtonElement>('[data-flip]');
    const front = card.querySelector<HTMLElement>('[data-front]');
    const back = card.querySelector<HTMLElement>('[data-back]');
    button?.setAttribute('aria-pressed', String(flipped));
    const label = button?.querySelector('[data-flip-label]');
    if (label)
      label.textContent = flipped ? 'Flip back to the photo' : 'Flip photo to read the note';
    front?.toggleAttribute('inert', flipped);
    back?.toggleAttribute('inert', !flipped);
    if (flipped && announcer) announcer.textContent = back?.textContent?.trim() ?? '';
  }

  function show(index: number, announce = true) {
    const count = cards.length;
    // If focus is on a card that is about to move behind, carry it to the new front card.
    const focusWasOnCard = cards.some((card) => card.contains(document.activeElement));
    active = (index + count) % count;
    cards.forEach((card, i) => {
      const offset = (i - active + count) % count;
      card.dataset.pos = String(Math.min(offset, 3));
      card.toggleAttribute('inert', offset !== 0);
      card.style.removeProperty('--drag');
      if (offset !== 0 && card.dataset.flipped === 'true') flip(card, false);
    });
    if (focusWasOnCard)
      cards[active]?.querySelector<HTMLElement>('[data-flip]')?.focus({ preventScroll: true });
    if (position) position.textContent = `${active + 1} / ${count}`;
    if (announce && announcer) {
      const caption = cards[active]?.querySelector('figcaption')?.textContent?.trim();
      announcer.textContent = `Photo ${active + 1} of ${count}${caption ? `: ${caption}` : ''}`;
    }
  }

  root.querySelector('[data-prev]')?.addEventListener('click', () => show(active - 1));
  root.querySelector('[data-next]')?.addEventListener('click', () => show(active + 1));

  root.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowLeft') show(active - 1);
    else if (event.key === 'ArrowRight') show(active + 1);
    else return;
    event.preventDefault();
  });

  for (const card of cards) {
    card.querySelector('[data-flip]')?.addEventListener('click', (event) => {
      if (suppressClick) {
        suppressClick = false;
        event.preventDefault();
        return;
      }
      flip(card, card.dataset.flipped !== 'true');
    });
    card.querySelectorAll('img').forEach((img) => (img.draggable = false));
  }

  let start: { id: number; x: number; y: number } | null = null;

  deck.addEventListener('pointerdown', (event) => {
    if (!event.isPrimary || event.button !== 0) return;
    start = { id: event.pointerId, x: event.clientX, y: event.clientY };
    suppressClick = false;
  });

  deck.addEventListener('pointermove', (event) => {
    if (!start || event.pointerId !== start.id || reducedMotion()) return;
    const dx = event.clientX - start.x;
    if (Math.abs(dx) > TAP_SLOP && Math.abs(dx) > Math.abs(event.clientY - start.y)) {
      cards[active]?.style.setProperty('--drag', `${dx * 0.6}px`);
    }
  });

  const end = (event: PointerEvent) => {
    if (!start || event.pointerId !== start.id) return;
    const gesture = classifyGesture(event.clientX - start.x, event.clientY - start.y);
    start = null;
    cards[active]?.style.removeProperty('--drag');
    // A swipe (or an ambiguous drag) must never also flip the photo.
    suppressClick = gesture !== 'tap';
    if (gesture === 'next') show(active + 1);
    if (gesture === 'previous') show(active - 1);
  };

  deck.addEventListener('pointerup', end);
  deck.addEventListener('pointercancel', (event) => {
    if (start && event.pointerId === start.id) {
      start = null;
      cards[active]?.style.removeProperty('--drag');
    }
  });

  show(0, false);
}

export function initPhotoStacks(scope: ParentNode = document) {
  scope.querySelectorAll<HTMLElement>('[data-photo-stack]').forEach(initStack);
}
