/**
 * The owl: a small companion beside the prompt. Silent: everything it "says" is text on screen.
 *
 * Asleep by default (breathing, eyes closed). The first real input in the terminal wakes it with
 * a startled hop and one speech bubble; it stays awake while the visitor types and dozes off
 * after a quiet spell. When the puzzle is solved it takes off and flies across the screen.
 */
import { prefersReducedMotion } from './site';

export const OWL_CALL = "hoo-h'HOO-hoo-hoo";

/** How long the owl stays awake after the last keystroke. */
export const DOZE_AFTER_MS = 18_000;
const BUBBLE_MS = 2_500;

/* ---------- perched: hover, focus, hints ---------- */

/** The perched owl wakes on focus, hover or tap and dozes off again afterwards. */
export function bindPerchedOwl(button: HTMLElement, onHint: () => void): void {
  let timer: number | undefined;
  const wake = () => {
    window.clearTimeout(timer);
    button.dataset.awake = '';
  };
  const dozeOff = (delay: number) => {
    window.clearTimeout(timer);
    timer = window.setTimeout(() => {
      if (document.activeElement !== button && !button.hasAttribute('data-typing')) {
        delete button.dataset.awake;
      }
    }, delay);
  };
  button.addEventListener('focus', wake);
  button.addEventListener('blur', () => dozeOff(600));
  button.addEventListener('pointerenter', wake);
  button.addEventListener('pointerleave', () => dozeOff(600));
  button.addEventListener('click', () => {
    wake();
    dozeOff(6000);
    onHint();
  });
}

/* ---------- waking up when the visitor types ---------- */

/**
 * Wake on the first input (typing, paste, dictation or a phone keyboard all fire `input`),
 * say hello once, stay awake while input continues, and sleep after DOZE_AFTER_MS of quiet.
 * Never touches focus or the input's value.
 */
export function bindTypingWake(
  owl: HTMLElement,
  bubble: HTMLElement | null,
  input: HTMLInputElement,
): void {
  let sleepTimer: number | undefined;
  let bubbleTimer: number | undefined;
  let greeted = false;

  const hideBubble = () => {
    if (!bubble?.hasAttribute('data-shown')) return;
    if (prefersReducedMotion()) {
      delete bubble.dataset.shown;
      return;
    }
    bubble
      .animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, easing: 'ease-out' })
      .finished.then(
        () => delete bubble.dataset.shown,
        () => undefined,
      );
  };

  const sleep = () => {
    delete owl.dataset.typing;
    delete owl.dataset.awake;
    greeted = false;
    window.clearTimeout(bubbleTimer);
    hideBubble();
  };

  input.addEventListener('input', () => {
    window.clearTimeout(sleepTimer);
    sleepTimer = window.setTimeout(sleep, DOZE_AFTER_MS);
    if (greeted) return;
    greeted = true;
    owl.dataset.awake = '';
    owl.dataset.typing = '';
    if (!prefersReducedMotion()) {
      // A small start: up, a tilt, and back down.
      owl.animate(
        [
          { transform: 'translateY(0) rotate(0deg)' },
          { transform: 'translateY(-6px) rotate(-5deg)', offset: 0.4 },
          { transform: 'translateY(0) rotate(2deg)', offset: 0.75 },
          { transform: 'translateY(0) rotate(0deg)' },
        ],
        { duration: 360, easing: 'cubic-bezier(0.2, 0.8, 0.3, 1)', delay: 120 },
      );
    }
    if (!bubble) return;
    bubble.dataset.shown = '';
    if (!prefersReducedMotion()) {
      bubble.animate(
        [
          { opacity: 0, transform: 'translateY(4px) scale(0.96)' },
          { opacity: 1, transform: 'none' },
        ],
        { duration: 200, delay: 200, easing: 'cubic-bezier(0.16, 1, 0.3, 1)', fill: 'backwards' },
      );
    }
    window.clearTimeout(bubbleTimer);
    bubbleTimer = window.setTimeout(hideBubble, 200 + BUBBLE_MS);
  });
}

/* ---------- the flight into the night ---------- */

/** Total length of the flight, from waking to leaving the screen. */
export const FLIGHT_MS = 3400;
const TAKEOFF_MS = 760;
const FLAP_MS = 140;

const easeInOut = (t: number) => -(Math.cos(Math.PI * t) - 1) / 2;

function bezier(p: number[][], t: number): [number, number] {
  const [a, b, c, d] = p as [number[], number[], number[], number[]];
  const u = 1 - t;
  const x = u ** 3 * a[0]! + 3 * u * u * t * b[0]! + 3 * u * t * t * c[0]! + t ** 3 * d[0]!;
  const y = u ** 3 * a[1]! + 3 * u * u * t * b[1]! + 3 * u * t * t * c[1]! + t ** 3 * d[1]!;
  return [x, y];
}

/**
 * A copy of the perched owl wakes, looks ahead, crouches, spreads its wings and flies a gentle
 * curve off the right edge of the screen, flapping all the way. About 3.4 seconds.
 * Resolves when it has gone, or at once when aborted.
 */
export function flyAcross(
  options: { from?: DOMRect | null; signal?: AbortSignal } = {},
): Promise<void> {
  const { from, signal } = options;
  const art = document.querySelector('[data-owl] svg');
  if (!art || prefersReducedMotion() || signal?.aborted) return Promise.resolve();

  const w = window.innerWidth;
  const h = window.innerHeight;
  const visible = from && from.bottom > 0 && from.top < h && from.width > 0;
  const size = Math.max(40, Math.min(64, visible ? from.width : 48));
  const sx = visible ? from.left : 24;
  const sy = visible ? from.top : h - size * 1.2 - 24;

  const bird = document.createElement('div');
  bird.className = 'owl-flight';
  bird.dataset.awake = '';
  bird.setAttribute('aria-hidden', 'true');
  bird.style.width = `${size}px`;
  const body = document.createElement('div');
  body.className = 'owl-flight__body';
  body.append(art.cloneNode(true));
  bird.append(body);
  document.body.append(bird);

  // A gentle rising curve that levels out and leaves past the right edge.
  const path = [
    [sx, sy],
    [sx + w * 0.2, sy - h * 0.5],
    [w * 0.58, h * 0.06],
    [w + size * 2, h * 0.16],
  ];
  const hold = TAKEOFF_MS / FLIGHT_MS;
  const steps = 36;
  const frames: Keyframe[] = [
    { offset: 0, transform: `translate(${sx}px, ${sy}px) rotate(0deg) scale(1)` },
    { offset: hold, transform: `translate(${sx}px, ${sy}px) rotate(0deg) scale(1)` },
  ];
  let [px, py] = [sx, sy];
  for (let i = 1; i <= steps; i++) {
    const t = easeInOut(i / steps);
    const [x, y] = bezier(path, t);
    // Bank with the direction of travel, gently, and grow a little as it comes closer.
    const angle = Math.max(
      -16,
      Math.min(14, ((Math.atan2(y - py, x - px) * 180) / Math.PI) * 0.35),
    );
    const scale = 1 + 0.45 * Math.sin(Math.PI * Math.min(1, t * 1.15));
    frames.push({
      offset: hold + (1 - hold) * (i / steps),
      transform: `translate(${x}px, ${y}px) rotate(${angle.toFixed(1)}deg) scale(${scale.toFixed(3)})`,
    });
    [px, py] = [x, y];
  }
  const flight = bird.animate(frames, { duration: FLIGHT_MS, easing: 'linear', fill: 'forwards' });

  // Wake and look ahead, crouch, spring up; then a small bob in time with each wingbeat.
  const prepare = body.animate(
    [
      { transform: 'none' },
      { transform: 'rotate(7deg)', offset: 0.32 },
      { transform: 'translateY(3px) scaleY(0.86) rotate(5deg)', offset: 0.78 },
      { transform: 'translateY(-4px) scaleY(1.06) rotate(0deg)' },
    ],
    { duration: TAKEOFF_MS, easing: 'ease-in-out' },
  );
  const beats = Math.ceil((FLIGHT_MS - TAKEOFF_MS) / FLAP_MS);
  const bob = body.animate([{ transform: 'translateY(-3px)' }, { transform: 'translateY(3px)' }], {
    duration: FLAP_MS,
    delay: TAKEOFF_MS,
    iterations: beats,
    direction: 'alternate',
    easing: 'ease-in-out',
  });
  const wings = [...bird.querySelectorAll<SVGElement>('[data-wing]')].flatMap((wing) => {
    const side = wing.dataset.wing === 'left' ? -1 : 1;
    const spread = wing.animate([{ rotate: '0deg' }, { rotate: `${side * 48}deg` }], {
      duration: 200,
      delay: TAKEOFF_MS - 200,
      easing: 'ease-out',
      fill: 'forwards',
    });
    const flap = wing.animate([{ rotate: `${side * 62}deg` }, { rotate: `${side * -6}deg` }], {
      duration: FLAP_MS,
      delay: TAKEOFF_MS,
      iterations: beats,
      direction: 'alternate',
      easing: 'ease-in-out',
    });
    return [spread, flap];
  });

  const all = [flight, prepare, bob, ...wings];
  signal?.addEventListener('abort', () => all.forEach((animation) => animation.cancel()));
  const done = () => bird.remove();
  return flight.finished.then(done, done);
}
