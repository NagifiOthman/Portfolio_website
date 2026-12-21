import { describe, expect, it } from 'vitest';
import { classifyGesture } from '../../src/scripts/photo-stack';

describe('classifyGesture', () => {
  it('treats a small movement as a tap', () => {
    expect(classifyGesture(4, 3)).toBe('tap');
  });

  it('reads a clear horizontal drag as a swipe', () => {
    expect(classifyGesture(-80, 10)).toBe('next');
    expect(classifyGesture(80, -12)).toBe('previous');
  });

  it('leaves mostly vertical movement to page scrolling', () => {
    expect(classifyGesture(50, 120)).toBe('none');
  });

  it('ignores a drag that is too short to swipe but too long to tap', () => {
    expect(classifyGesture(25, 0)).toBe('none');
  });
});
