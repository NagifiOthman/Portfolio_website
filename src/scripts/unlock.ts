/**
 * Unlock state for the hidden section. This is a playful gate, not access control:
 * everything behind it ships in the static build.
 *
 * Phases map to the visit: locked, challenge (the puzzle is open), entering (solved, the owl is
 * about to fly), unlocked (inside the night section). Leaving the section locks it again; see
 * decideTheme in theme.ts.
 */

export type Phase = 'locked' | 'challenge' | 'entering' | 'unlocked';

export interface GateState {
  phase: Phase;
  /** Index into the puzzle bank. Only meaningful during a challenge. */
  puzzle: number;
}

export type GateEvent =
  | { type: 'start' }
  | { type: 'answer'; correct: boolean }
  | { type: 'switch' }
  | { type: 'exit' }
  | { type: 'arrive' };

export function transition(state: GateState, event: GateEvent, puzzleCount: number): GateState {
  switch (state.phase) {
    case 'locked':
      return event.type === 'start' ? { ...state, phase: 'challenge' } : state;
    case 'challenge':
      if (event.type === 'answer') return event.correct ? { ...state, phase: 'entering' } : state;
      if (event.type === 'switch') return { ...state, puzzle: (state.puzzle + 1) % puzzleCount };
      if (event.type === 'exit') return { ...state, phase: 'locked' };
      return state;
    case 'entering':
      return event.type === 'arrive' ? { ...state, phase: 'unlocked' } : state;
    case 'unlocked':
      return state;
  }
}

/* ---------- storage ---------- */

export const KEYS = {
  /** Set while the visitor is inside the night section. Any regular page clears it. */
  unlocked: 'night-owl:unlocked',
  /** One-shot: set on a correct answer, consumed when the owl flight plays. */
  arrival: 'night-owl:arrival',
  /** The theme of the last page shown in this tab, so the next page knows if the visitor crossed over. */
  lastWorld: 'night-owl:last-world',
  secrets: 'night-owl:secrets',
} as const;

export interface SessionStore {
  get(key: string): string | null;
  set(key: string, value: string): void;
  remove(key: string): void;
  /** False when sessionStorage is unavailable and state lives only in this page's memory. */
  readonly persistent: boolean;
}

export function createMemoryStore(): SessionStore {
  const map = new Map<string, string>();
  return {
    get: (key) => map.get(key) ?? null,
    set: (key, value) => void map.set(key, value),
    remove: (key) => void map.delete(key),
    persistent: false,
  };
}

/** Wraps sessionStorage, falling back to memory when it is missing or refuses writes. */
export function createSessionStore(
  getStorage: () => Storage = () => window.sessionStorage,
): SessionStore {
  let storage: Storage;
  try {
    storage = getStorage();
    const probe = 'night-owl:probe';
    storage.setItem(probe, '1');
    storage.removeItem(probe);
  } catch {
    return createMemoryStore();
  }
  const fallback = createMemoryStore();
  return {
    get(key) {
      try {
        return storage.getItem(key) ?? fallback.get(key);
      } catch {
        return fallback.get(key);
      }
    },
    set(key, value) {
      try {
        storage.setItem(key, value);
      } catch {
        fallback.set(key, value);
      }
    },
    remove(key) {
      fallback.remove(key);
      try {
        storage.removeItem(key);
      } catch {
        /* nothing to clean up */
      }
    },
    persistent: true,
  };
}

/* ---------- gate ---------- */

export interface Gate {
  readonly phase: Phase;
  readonly puzzle: number;
  send(event: GateEvent): void;
  /** True once after a correct answer, so a refresh doesn't replay the flight. */
  consumeArrival(): boolean;
}

export function createGate(store: SessionStore, puzzleCount: number): Gate {
  let state: GateState = {
    phase: store.get(KEYS.unlocked) === '1' ? 'unlocked' : 'locked',
    puzzle: 0,
  };
  return {
    get phase() {
      return state.phase;
    },
    get puzzle() {
      return state.puzzle;
    },
    send(event) {
      state = transition(state, event, puzzleCount);
      if (state.phase === 'entering') {
        store.set(KEYS.unlocked, '1');
        store.set(KEYS.arrival, '1');
      }
    },
    consumeArrival() {
      const arriving = store.get(KEYS.arrival) === '1';
      store.remove(KEYS.arrival);
      return arriving;
    },
  };
}

/** Close the night section: the next visit needs the puzzle again. */
export function lock(store: SessionStore): void {
  store.remove(KEYS.unlocked);
  store.remove(KEYS.arrival);
}
