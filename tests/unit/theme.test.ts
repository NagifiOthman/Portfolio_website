import { describe, expect, it } from 'vitest';
import { decideTheme, type ThemeInput } from '../../src/scripts/theme';

/** A visitor inside the open night section, following a link from a daytime page. */
const base: ThemeInput = {
  nightPage: true,
  unlocked: true,
  previous: 'day',
  navigation: 'navigate',
  fromSite: true,
  justSolved: false,
  reducedMotion: false,
};

const decide = (change: Partial<ThemeInput>) => decideTheme({ ...base, ...change });

describe('which theme a page shows', () => {
  it('is night only on an open page of the hidden section', () => {
    expect(decide({}).world).toBe('night');
    expect(decide({ unlocked: false }).world).toBe('day');
    expect(decide({ nightPage: false }).world).toBe('day');
  });

  it('keeps a locked night page in daylight, so nothing changes until the puzzle is solved', () => {
    expect(decide({ unlocked: false })).toEqual({
      world: 'day',
      crossing: null,
      unlocked: false,
      relock: false,
    });
  });
});

describe('locking again', () => {
  it('locks the section when the visitor arrives on any daytime page', () => {
    expect(decide({ nightPage: false, previous: 'night' })).toMatchObject({
      unlocked: false,
      relock: true,
    });
  });

  it('relocks on a typed address, a refresh and Back/Forward too', () => {
    for (const navigation of ['navigate', 'reload', 'back_forward', 'restore']) {
      expect(decide({ nightPage: false, navigation, fromSite: false }).relock).toBe(true);
    }
  });

  it('keeps the section open while moving between its own pages', () => {
    expect(decide({ previous: 'night' })).toEqual({
      world: 'night',
      crossing: null,
      unlocked: true,
      relock: false,
    });
  });

  it('has nothing to relock when the section was never opened', () => {
    expect(decide({ nightPage: false, unlocked: false }).relock).toBe(false);
  });
});

describe('when the change is animated', () => {
  it('plays nightfall when a link crosses into the open section', () => {
    expect(decide({}).crossing).toBe('nightfall');
  });

  it('plays sunrise when a link crosses out of the section', () => {
    expect(decide({ nightPage: false, previous: 'night' })).toMatchObject({
      world: 'day',
      crossing: 'sunrise',
    });
  });

  it('plays sunrise for Back/Forward and back/forward cache restores to a daytime page', () => {
    for (const navigation of ['back_forward', 'restore']) {
      expect(decide({ navigation, fromSite: false }).crossing).toBe('nightfall');
      expect(decide({ navigation, nightPage: false, previous: 'night' }).crossing).toBe('sunrise');
    }
  });

  it('does not replay between two daytime pages or two night pages', () => {
    expect(decide({ nightPage: false, unlocked: false, previous: 'day' }).crossing).toBeNull();
    expect(decide({ previous: 'night' }).crossing).toBeNull();
  });

  it('does not animate a refresh or a typed address', () => {
    expect(decide({ navigation: 'reload' }).crossing).toBeNull();
    expect(decide({ fromSite: false }).crossing).toBeNull();
    expect(decide({ nightPage: false, previous: 'night', fromSite: false }).crossing).toBeNull();
  });

  it('does not animate the first page in a tab', () => {
    expect(decide({ previous: null }).crossing).toBeNull();
  });

  it('plays nightfall right after the puzzle is solved, even without a referrer', () => {
    expect(decide({ justSolved: true, fromSite: false }).crossing).toBe('nightfall');
    expect(decide({ justSolved: true, unlocked: false }).crossing).toBeNull();
  });

  it('shows the final theme at once with reduced motion', () => {
    expect(decide({ reducedMotion: true })).toMatchObject({ world: 'night', crossing: null });
    expect(decide({ reducedMotion: true, nightPage: false, previous: 'night' })).toMatchObject({
      world: 'day',
      crossing: null,
      relock: true,
    });
  });
});
