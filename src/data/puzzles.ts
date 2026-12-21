export interface Puzzle {
  id: string;
  question: string;
  /** Accepted answers, already normalized (lowercase, no surrounding punctuation). */
  answers: readonly string[];
  hint: string;
}

export const puzzles: readonly Puzzle[] = [
  {
    id: 'owl-length',
    question: 'What does print(len("owl")) display?',
    answers: ['3', 'three'],
    hint: 'len() counts the characters in a string. How many letters are in "owl"?',
  },
  {
    id: 'night-shift',
    question: 'I sleep all day, stay up all night, and sit right next to this prompt. What am I?',
    answers: ['owl', 'an owl', 'the owl'],
    hint: 'Look just to the left of the prompt.',
  },
];

export function normalizeAnswer(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .replace(/^["'`]+|["'`.!?]+$/g, '');
}

export function checkAnswer(puzzle: Puzzle, input: string): boolean {
  return puzzle.answers.includes(normalizeAnswer(input));
}
