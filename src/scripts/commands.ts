/**
 * The terminal's command registry: a local simulation with an allowlist.
 * Input is parsed as plain text and answered with typed lines and UI actions.
 * Nothing here runs code, renders HTML or builds a URL from what the visitor typed.
 */
import { checkAnswer, type Puzzle } from '../data/puzzles';
import { KEYS, createGate, type Phase, type SessionStore } from './unlock';

export type Route = '/' | '/story/' | '/blog/' | '/resume/' | '/after-hours/';

export type Tone = 'output' | 'muted' | 'question' | 'error' | 'success' | 'owl';

export interface Line {
  tone: Tone;
  text: string;
  /** A clickable shortcut that runs a command, e.g. "Start puzzle" -> play. */
  action?: { label: string; command: string };
}

export type UiAction =
  | { type: 'navigate'; to: Route }
  | { type: 'open-brief'; note?: string }
  | { type: 'clear' }
  | { type: 'enter-after-hours' };

export interface Reply {
  lines: Line[];
  actions: UiAction[];
}

export interface TerminalContent {
  whoami: string;
  gitLog: { date: string; text: string }[];
  secretFact: string;
}

export interface Session {
  readonly phase: Phase;
  /** The open puzzle question, or null outside a challenge. */
  readonly question: string | null;
  /** Number of unique secrets found in this tab. */
  readonly discovered: number;
  run(input: string): Reply;
  /** A locked link was followed: explain the lock and open the puzzle at once. */
  requestAccess(): Reply;
  escape(): Reply;
  owl(): Reply;
  /** The after-hours section is on screen. */
  arrive(): void;
  consumeArrival(): boolean;
}

/** What the terminal says when a locked link is followed. */
export const ACCESS_DENIED = [
  'Access denied.',
  "Looks like you're trying to enter the nerd zone.\nThe owl has one little challenge for you.",
  'Solve the puzzle below to get in.',
] as const;
export const ALL_SECRETS_FOUND = "All four secrets! You're officially a night owl.";

const SECRETS = ['coffee', 'git log', 'cat secrets.txt', 'sudo hire me'] as const;
type Secret = (typeof SECRETS)[number];

const OWL_SUGGESTIONS: Record<Secret, string> = {
  coffee: "Is anyone making coffee? I'd type coffee if I had hands.",
  'git log': 'Ever wonder how all this started? Try git log.',
  'cat secrets.txt':
    "There's a secrets.txt in here. You could cat it. You didn't hear that from me.",
  'sudo hire me': 'Hiring? sudo hire me skips the small talk.',
};

const PAGES: Record<string, { to: Route; name: string }> = {
  home: { to: '/', name: 'the homepage' },
  story: { to: '/story/', name: 'My Story' },
  blog: { to: '/blog/', name: 'the blog' },
  // Experience moved into the blog; the old command still finds it.
  experience: { to: '/blog/', name: 'the blog, where my internships are written up' },
  resume: { to: '/resume/', name: 'my resume' },
};

const CD_ALIASES: Record<string, keyof typeof PAGES> = {
  '~': 'home',
  '/': 'home',
  '..': 'home',
};

const COFFEE = String.raw`   ( (
    ) )
  .______.
  |      |]
  \      /
   '----'`;

const MAX_ECHO = 40;

const reply = (lines: Line[] = [], actions: UiAction[] = []): Reply => ({ lines, actions });
const say = (tone: Tone, text: string, action?: Line['action']): Line =>
  action ? { tone, text, action } : { tone, text };

function normalize(input: string): string {
  return input.trim().replace(/\s+/g, ' ').toLowerCase();
}

function shorten(input: string): string {
  const trimmed = input.trim();
  return trimmed.length > MAX_ECHO ? `${trimmed.slice(0, MAX_ECHO)}…` : trimmed;
}

/** A stable seven-character id so git log looks the part. */
function shortHash(text: string): string {
  let hash = 0x811c9dc5;
  for (const char of text) hash = Math.imul(hash ^ char.charCodeAt(0), 0x01000193);
  return (hash >>> 0).toString(16).padStart(8, '0').slice(0, 7);
}

export function createSession(options: {
  store: SessionStore;
  content: TerminalContent;
  puzzles: readonly Puzzle[];
  /** An open page of the hidden section is on screen. */
  inAfterHours?: () => boolean;
}): Session {
  const { store, content, puzzles, inAfterHours = () => false } = options;
  const gate = createGate(store, puzzles.length);
  let owlTurn = 0;

  const currentPuzzle = (): Puzzle => puzzles[gate.puzzle % puzzles.length]!;
  /** Entering counts as open: the unlock is already stored, even if navigation stalls. */
  const isOpen = () => gate.phase === 'unlocked' || gate.phase === 'entering';

  function found(): Set<Secret> {
    try {
      const saved: unknown = JSON.parse(store.get(KEYS.secrets) ?? '[]');
      if (!Array.isArray(saved)) return new Set();
      return new Set(SECRETS.filter((secret) => saved.includes(secret)));
    } catch {
      return new Set();
    }
  }

  function discover(secret: Secret, result: Reply): Reply {
    const secrets = found();
    if (secrets.has(secret)) return result;
    secrets.add(secret);
    store.set(KEYS.secrets, JSON.stringify([...secrets]));
    if (secrets.size === SECRETS.length) result.lines.push(say('owl', ALL_SECRETS_FOUND));
    return result;
  }

  function askQuestion(): Line[] {
    return [
      say('question', currentPuzzle().question),
      say(
        'muted',
        'Type your answer and press Enter. Type next for another question, hint for a clue, or home to stop.',
      ),
    ];
  }

  function enterReply(): Reply {
    if (gate.phase === 'entering') {
      return reply([say('muted', 'Opening after hours…')], [{ type: 'enter-after-hours' }]);
    }
    return reply(
      [say('muted', 'Back to the Bug Graveyard…')],
      [{ type: 'navigate', to: '/after-hours/' }],
    );
  }

  function help(): Reply {
    const rows: [string, string][] = [
      ['help', 'Show this list'],
      ['ls', 'List the sections of the site'],
      ['home', 'Go to the homepage'],
      ['story', 'Open My Story'],
      ['blog', 'Open the blog'],
      ['resume', 'Open my resume'],
      ['brief', 'Me in 30 seconds'],
      ['whoami', 'A short bio'],
      ['play', isOpen() ? 'Go back to the Bug Graveyard' : 'Start the puzzle'],
      ['sunrise', 'Leave after hours (it locks again)'],
      ['clear', 'Clear the terminal'],
    ];
    const table = rows.map(([name, about]) => `${name.padEnd(12)}${about}`).join('\n');
    return reply([say('output', table), say('muted', 'Up and Down recall earlier commands.')]);
  }

  function ls(): Reply {
    const status = isOpen() ? '(unlocked)' : '(locked)';
    const rows = [
      ['story/', 'My Story'],
      ['blog/', 'Blog'],
      ['resume/', 'Resume'],
      ['after-hours/', `For Tech Nerds Only ${status}`],
    ];
    return reply([
      say('output', rows.map(([dir, name]) => `${dir!.padEnd(14)}${name}`).join('\n')),
    ]);
  }

  function open(page: keyof typeof PAGES): Reply {
    const { to, name } = PAGES[page]!;
    return reply([say('muted', `Opening ${name}…`)], [{ type: 'navigate', to }]);
  }

  function requestAccess(): Reply {
    switch (gate.phase) {
      case 'unlocked':
      case 'entering':
        return enterReply();
      case 'challenge':
        return reply([say('muted', "You're already in the puzzle."), ...askQuestion()]);
      case 'locked': {
        gate.send({ type: 'start' });
        const [denied, why, how] = ACCESS_DENIED;
        return reply([
          say('error', denied),
          say('output', why),
          say('output', how),
          ...askQuestion(),
        ]);
      }
    }
  }

  function play(): Reply {
    if (isOpen()) return enterReply();
    if (gate.phase === 'locked') gate.send({ type: 'start' });
    return reply(askQuestion());
  }

  function sunrise(): Reply {
    if (!inAfterHours()) return reply([say('muted', "It's already daytime here.")]);
    return reply(
      [say('muted', 'Good morning. Locking up and heading home.')],
      [{ type: 'navigate', to: '/' }],
    );
  }

  function secret(name: Secret): Reply {
    switch (name) {
      case 'coffee':
        return discover(name, reply([say('output', COFFEE)]));
      case 'git log': {
        const log = content.gitLog
          .map(({ date, text }) => `${shortHash(date + text)}  ${date}  ${text}`)
          .join('\n');
        return discover(name, reply([say('output', log || 'No commits yet.')]));
      }
      case 'cat secrets.txt':
        return discover(name, reply([say('output', content.secretFact)]));
      case 'sudo hire me':
        return discover(
          name,
          reply(
            [
              say('muted', '[sudo] password for recruiter: ********'),
              say('success', 'Permission granted. Opening the 30-second version.'),
            ],
            [{ type: 'open-brief', note: 'sudo accepted. Here is everything in 30 seconds.' }],
          ),
        );
    }
  }

  function exitChallenge(): Line {
    gate.send({ type: 'exit' });
    return say('muted', 'Puzzle closed. Type play to try again.');
  }

  function runChallenge(command: string, raw: string): Reply {
    switch (command) {
      case 'home':
      case 'exit':
      case 'quit':
        return reply([exitChallenge()], [{ type: 'navigate', to: '/' }]);
      case 'next':
      case 'skip':
        gate.send({ type: 'switch' });
        return reply(askQuestion());
      case 'hint':
        return reply([say('owl', currentPuzzle().hint)]);
      case 'help':
        return reply(askQuestion());
      case 'clear':
        return reply(askQuestion(), [{ type: 'clear' }]);
    }
    const correct = checkAnswer(currentPuzzle(), raw);
    gate.send({ type: 'answer', correct });
    if (correct) {
      return reply(
        [say('success', 'Access granted.'), say('owl', 'Hold on. Taking off.')],
        [{ type: 'enter-after-hours' }],
      );
    }
    return reply([
      say('error', `Not quite. Hint: ${currentPuzzle().hint}`),
      say('muted', 'Try again, or type next for a different question.'),
    ]);
  }

  function run(input: string): Reply {
    const command = normalize(input);
    if (!command) return reply();
    if (gate.phase === 'challenge') return runChallenge(command, input);

    if (command in PAGES) return open(command as keyof typeof PAGES);
    if ((SECRETS as readonly string[]).includes(command)) return secret(command as Secret);

    const [verb, target = ''] = command.split(' ', 2);
    if (verb === 'cd') {
      const section = target.replace(/\/$/, '');
      if (section === 'after-hours') return requestAccess();
      const page = CD_ALIASES[section] ?? section;
      if (page in PAGES) return open(page as keyof typeof PAGES);
      return reply([say('error', `No section called ${shorten(target)}. Type ls to see them.`)]);
    }

    switch (command) {
      case 'help':
        return help();
      case 'ls':
        return ls();
      case 'brief':
        return reply([say('muted', 'Opening Me in 30 seconds…')], [{ type: 'open-brief' }]);
      case 'whoami':
        return reply([say('output', content.whoami)]);
      case 'play':
        return play();
      case 'sunrise':
        return sunrise();
      case 'clear':
        return reply([], [{ type: 'clear' }]);
    }

    return reply([
      say('error', `Command not found: ${shorten(input)}. Type help to see what works here.`),
    ]);
  }

  return {
    get phase() {
      return gate.phase;
    },
    get question() {
      return gate.phase === 'challenge' ? currentPuzzle().question : null;
    },
    get discovered() {
      return found().size;
    },
    run,
    requestAccess,
    escape() {
      return gate.phase === 'challenge' ? reply([exitChallenge()]) : reply();
    },
    owl() {
      if (gate.phase === 'challenge') return reply([say('owl', currentPuzzle().hint)]);
      const secrets = found();
      const left = SECRETS.filter((name) => !secrets.has(name));
      if (left.length === 0) {
        return reply([
          say(
            'owl',
            isOpen()
              ? 'You found everything. Type sunrise when you want the daylight back.'
              : 'You found all four. Type play when you want to see the night side.',
          ),
        ]);
      }
      const next = left[owlTurn++ % left.length]!;
      return reply([say('owl', OWL_SUGGESTIONS[next])]);
    },
    arrive() {
      gate.send({ type: 'arrive' });
    },
    consumeArrival: () => gate.consumeArrival(),
  };
}
