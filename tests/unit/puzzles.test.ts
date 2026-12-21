import { describe, expect, it } from 'vitest';
import { checkAnswer, puzzles } from '../../src/data/puzzles';

const [lenPuzzle, riddle] = puzzles;

describe('puzzle bank', () => {
  it('starts with the len("owl") question', () => {
    expect(lenPuzzle?.question).toBe('What does print(len("owl")) display?');
  });

  it('includes a non-code riddle', () => {
    expect(riddle?.question).not.toMatch(/\(|\)/);
  });
});

describe('checkAnswer', () => {
  it.each(['3', ' 3 ', '3.', 'three', 'Three'])('accepts %j for len("owl")', (input) => {
    expect(checkAnswer(lenPuzzle!, input)).toBe(true);
  });

  it.each(['4', 'owl', '', '"3"x', 'print(3)'])('rejects %j for len("owl")', (input) => {
    expect(checkAnswer(lenPuzzle!, input)).toBe(false);
  });

  it.each(['owl', 'an owl', 'The Owl', 'owl!'])('accepts %j for the riddle', (input) => {
    expect(checkAnswer(riddle!, input)).toBe(true);
  });
});
