import { describe, expect, it } from 'vitest';
import { createSession, type Reply, type TerminalContent } from '../../src/scripts/commands';
import { KEYS, createMemoryStore } from '../../src/scripts/unlock';
import { puzzles } from '../../src/data/puzzles';

const content: TerminalContent = {
  whoami: 'Test bio.',
  gitLog: [
    { date: '2026-08', text: 'Finished an internship' },
    { date: '2025-09', text: 'Started university' },
  ],
  secretFact: 'Test fun fact.',
};

function setup(inAfterHours = false) {
  const store = createMemoryStore();
  const session = createSession({ store, content, puzzles, inAfterHours: () => inAfterHours });
  return { store, session };
}

const text = (reply: Reply) => reply.lines.map((line) => line.text).join('\n');

describe('public commands', () => {
  it('lists public commands in help, without the secrets', () => {
    const out = text(setup().session.run('help'));
    for (const name of [
      'ls',
      'home',
      'story',
      'blog',
      'resume',
      'brief',
      'whoami',
      'play',
      'sunrise',
      'clear',
    ]) {
      expect(out).toMatch(new RegExp(`^${name}\\b`, 'm'));
    }
    expect(out).not.toMatch(/coffee|git log|secrets|sudo/);
    // Experience moved into the blog; the old command still works but isn't advertised.
    expect(out).not.toMatch(/^experience\b/m);
  });

  it('shows lock status in ls', () => {
    expect(text(setup().session.run('ls'))).toMatch(/after-hours\/.*locked/);
  });

  it.each([
    ['home', '/'],
    ['story', '/story/'],
    ['experience', '/blog/'],
    ['blog', '/blog/'],
    ['resume', '/resume/'],
    ['cd blog', '/blog/'],
  ])('%s navigates to %s', (input, to) => {
    expect(setup().session.run(input).actions).toEqual([{ type: 'navigate', to }]);
  });

  it('trims input and ignores case', () => {
    expect(setup().session.run('  StOrY  ').actions).toEqual([{ type: 'navigate', to: '/story/' }]);
  });

  it('opens the recruiter dialog with brief', () => {
    expect(setup().session.run('brief').actions).toEqual([{ type: 'open-brief' }]);
  });

  it('prints the bio with whoami', () => {
    expect(text(setup().session.run('whoami'))).toBe('Test bio.');
  });

  it('clears output', () => {
    expect(setup().session.run('clear').actions).toEqual([{ type: 'clear' }]);
  });

  it('does nothing for empty input', () => {
    expect(setup().session.run('   ')).toEqual({ lines: [], actions: [] });
  });

  it('answers unknown input harmlessly, as plain text', () => {
    const reply = setup().session.run('<img src=x onerror=alert(1)>');
    expect(reply.actions).toEqual([]);
    expect(reply.lines[0]?.tone).toBe('error');
    expect(text(reply)).toContain('<img src=x');
    expect(text(reply)).toMatch(/help/);
  });

  it('shortens very long input in the reply', () => {
    const reply = setup().session.run('x'.repeat(500));
    expect(text(reply).length).toBeLessThan(120);
  });

  it('leaves after hours for the journal with sunrise, without relocking', () => {
    const { store, session } = setup(true);
    session.run('play');
    session.run('3');
    const reply = session.run('sunrise');
    expect(reply.actions).toEqual([{ type: 'navigate', to: '/' }]);
    expect(text(reply)).toContain('Good morning');
    expect(store.get(KEYS.unlocked)).toBe('1');
  });

  it('does nothing with sunrise outside after hours', () => {
    const reply = setup(false).session.run('sunrise');
    expect(reply.actions).toEqual([]);
    expect(text(reply)).toContain('already daytime');
  });
});

describe('secrets', () => {
  it('shows a coffee cup', () => {
    expect(text(setup().session.run('coffee'))).toMatch(/\|/);
  });

  it('prints career milestones for git log', () => {
    const out = text(setup().session.run('git log'));
    expect(out).toContain('2026-08');
    expect(out).toContain('Finished an internship');
  });

  it('prints the fun fact for cat secrets.txt', () => {
    expect(text(setup().session.run('cat secrets.txt'))).toContain('Test fun fact.');
  });

  it('opens the recruiter dialog with a note for sudo hire me', () => {
    const reply = setup().session.run('sudo hire me');
    expect(reply.actions[0]?.type).toBe('open-brief');
    expect(reply.actions[0]).toHaveProperty('note');
  });

  it('counts unique discoveries and celebrates all four once', () => {
    const { session } = setup();
    const celebrate = "All four secrets! You're officially a night owl.";
    session.run('coffee');
    session.run('coffee');
    session.run('git log');
    session.run('cat secrets.txt');
    expect(session.discovered).toBe(3);
    expect(text(session.run('sudo hire me'))).toContain(celebrate);
    expect(session.discovered).toBe(4);
    expect(text(session.run('coffee'))).not.toContain(celebrate);
  });

  it('remembers discoveries across pages in the same tab', () => {
    const { store, session } = setup();
    session.run('coffee');
    expect(createSession({ store, content, puzzles }).discovered).toBe(1);
  });
});

describe('unlock challenge', () => {
  it('denies access from a locked link and starts the puzzle at once', () => {
    const { session } = setup();
    const reply = session.requestAccess();
    expect(reply.lines.map((line) => line.text)).toEqual([
      'Access denied.',
      "Looks like you're trying to enter the nerd zone.\nThe owl has one little challenge for you.",
      'Solve the puzzle below to get in.',
      expect.stringContaining('What does print(len("owl")) display?'),
      expect.any(String),
    ]);
    expect(reply.lines[0]?.tone).toBe('error');
    expect(session.phase).toBe('challenge');
  });

  it('does not restart the puzzle when a locked link is followed again', () => {
    const { session } = setup();
    session.requestAccess();
    const again = session.requestAccess();
    expect(text(again)).toContain("You're already in the puzzle.");
    expect(session.phase).toBe('challenge');
  });

  it('grants access and starts the flight on a correct answer', () => {
    const { session, store } = setup();
    session.requestAccess();
    const reply = session.run('3');
    expect(reply.lines[0]).toMatchObject({ tone: 'success', text: 'Access granted.' });
    expect(reply.actions).toEqual([{ type: 'enter-after-hours' }]);
    expect(store.get(KEYS.unlocked)).toBe('1');
  });

  it('asks the first question on play', () => {
    const { session } = setup();
    expect(text(session.run('play'))).toContain('What does print(len("owl")) display?');
    expect(session.phase).toBe('challenge');
    expect(session.question).toBe('What does print(len("owl")) display?');
  });

  it('gives a hint on a wrong answer and keeps the question', () => {
    const { session } = setup();
    session.run('play');
    const reply = session.run('4');
    expect(reply.lines[0]?.tone).toBe('error');
    expect(text(reply)).toMatch(/hint/i);
    expect(session.phase).toBe('challenge');
    expect(session.question).toBe('What does print(len("owl")) display?');
  });

  it('treats public command names as answers during the challenge', () => {
    const { session } = setup();
    session.run('play');
    expect(session.run('story').actions).toEqual([]);
    expect(session.phase).toBe('challenge');
  });

  it('grants access on the right answer and stores the flags', () => {
    const { store, session } = setup();
    session.run('play');
    const reply = session.run('3');
    expect(text(reply)).toContain('Access granted');
    expect(reply.actions).toEqual([{ type: 'enter-after-hours' }]);
    expect(store.get(KEYS.unlocked)).toBe('1');
    expect(store.get(KEYS.arrival)).toBe('1');
  });

  it('switches to the riddle with next', () => {
    const { session } = setup();
    session.run('play');
    session.run('next');
    expect(session.question).toBe(puzzles[1]?.question);
    expect(text(session.run('owl'))).toContain('Access granted');
  });

  it('exits with home', () => {
    const { session } = setup();
    session.run('play');
    const reply = session.run('home');
    expect(session.phase).toBe('locked');
    expect(reply.actions).toEqual([{ type: 'navigate', to: '/' }]);
  });

  it('exits with Escape', () => {
    const { session } = setup();
    session.run('play');
    session.escape();
    expect(session.phase).toBe('locked');
    expect(session.question).toBeNull();
  });

  it('goes back to the Bug Graveyard with play while the section is open', () => {
    const { store } = setup();
    store.set(KEYS.unlocked, '1');
    const session = createSession({ store, content, puzzles });
    expect(session.run('play').actions).toEqual([{ type: 'navigate', to: '/after-hours/' }]);
    expect(text(session.run('ls'))).toMatch(/after-hours\/.*unlocked/);
  });
});

describe('owl', () => {
  it('gives the puzzle hint during a challenge', () => {
    const { session } = setup();
    session.run('play');
    const reply = session.owl();
    expect(reply.lines[0]?.tone).toBe('owl');
    expect(text(reply)).toContain(puzzles[0]?.hint);
  });

  it('suggests a secret that has not been found yet', () => {
    const { session } = setup();
    session.run('coffee');
    const suggestions = new Set(Array.from({ length: 6 }, () => text(session.owl())));
    for (const line of suggestions) expect(line).not.toMatch(/coffee/i);
    expect(suggestions.size).toBe(3);
  });
});
