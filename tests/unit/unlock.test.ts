import { describe, expect, it } from 'vitest';
import {
  KEYS,
  createGate,
  createMemoryStore,
  createSessionStore,
  lock,
  transition,
  type GateState,
} from '../../src/scripts/unlock';

const locked: GateState = { phase: 'locked', puzzle: 0 };

describe('transition', () => {
  it('moves locked -> challenge -> entering -> unlocked', () => {
    const challenge = transition(locked, { type: 'start' }, 2);
    expect(challenge.phase).toBe('challenge');
    const entering = transition(challenge, { type: 'answer', correct: true }, 2);
    expect(entering.phase).toBe('entering');
    expect(transition(entering, { type: 'arrive' }, 2).phase).toBe('unlocked');
  });

  it('keeps the challenge open after a wrong answer', () => {
    const challenge = transition(locked, { type: 'start' }, 2);
    expect(transition(challenge, { type: 'answer', correct: false }, 2)).toEqual(challenge);
  });

  it('switches questions and wraps around the bank', () => {
    const challenge = transition(locked, { type: 'start' }, 2);
    const second = transition(challenge, { type: 'switch' }, 2);
    expect(second.puzzle).toBe(1);
    expect(transition(second, { type: 'switch' }, 2).puzzle).toBe(0);
  });

  it('exits the challenge back to locked', () => {
    const challenge = transition(locked, { type: 'start' }, 2);
    expect(transition(challenge, { type: 'exit' }, 2).phase).toBe('locked');
  });

  it('ignores answers while locked', () => {
    expect(transition(locked, { type: 'answer', correct: true }, 2)).toEqual(locked);
  });
});

describe('createSessionStore', () => {
  it('falls back to memory when storage throws', () => {
    const store = createSessionStore(() => {
      throw new Error('SecurityError');
    });
    expect(store.persistent).toBe(false);
    store.set('a', '1');
    expect(store.get('a')).toBe('1');
  });

  it('falls back to memory when writes fail', () => {
    const broken = {
      getItem: () => null,
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
      removeItem: () => {},
    } as unknown as Storage;
    expect(createSessionStore(() => broken).persistent).toBe(false);
  });
});

describe('createGate', () => {
  it('remembers the unlock and a one-shot arrival flag', () => {
    const store = createMemoryStore();
    const gate = createGate(store, 2);
    gate.send({ type: 'start' });
    gate.send({ type: 'answer', correct: true });
    expect(store.get(KEYS.unlocked)).toBe('1');

    const nextPage = createGate(store, 2);
    expect(nextPage.phase).toBe('unlocked');
    expect(nextPage.consumeArrival()).toBe(true);
    expect(nextPage.consumeArrival()).toBe(false);
  });

  it('starts locked without the flag', () => {
    expect(createGate(createMemoryStore(), 2).phase).toBe('locked');
  });
});

describe('access and appearance', () => {
  it('unlocking stores access only, never a theme', () => {
    const store = createMemoryStore();
    const gate = createGate(store, 2);
    gate.send({ type: 'start' });
    gate.send({ type: 'answer', correct: true });
    expect(store.get(KEYS.unlocked)).toBe('1');
    expect(store.get(KEYS.lastWorld)).toBeNull();
  });
});

describe('lock', () => {
  it('closes the section so the next visit needs the puzzle', () => {
    const store = createMemoryStore();
    const gate = createGate(store, 2);
    gate.send({ type: 'start' });
    gate.send({ type: 'answer', correct: true });
    expect(store.get(KEYS.unlocked)).toBe('1');
    lock(store);
    expect(store.get(KEYS.unlocked)).toBeNull();
    expect(store.get(KEYS.arrival)).toBeNull();
    expect(createGate(store, 2).phase).toBe('locked');
  });
});
