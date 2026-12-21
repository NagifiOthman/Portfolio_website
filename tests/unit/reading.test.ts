import { describe, expect, it } from 'vitest';
import { countWords, readingMinutes } from '../../src/data/reading';

describe('reading time', () => {
  it('counts the words a reader reads, not code, tags or link targets', () => {
    const markdown = [
      '## A heading',
      'One [linked phrase](https://example.com/very/long/path) here.',
      '<p class="callout">From about <strong>45 minutes</strong></p>',
      '![alt text that is not read](/diagram.svg)',
      '```sh',
      'openssl x509 -in tls.crt -noout -modulus',
      '```',
    ].join('\n');
    expect(countWords(markdown)).toBe(10);
  });

  it('rounds to whole minutes at 220 words a minute, never below one', () => {
    expect(readingMinutes('word '.repeat(10))).toBe(1);
    expect(readingMinutes('word '.repeat(660))).toBe(3);
    expect(readingMinutes('word '.repeat(900))).toBe(4);
  });
});
