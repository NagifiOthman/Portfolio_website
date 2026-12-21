import { describe, expect, it } from 'vitest';
import { diagramFigure, loneImage } from '../../src/lib/rehype-diagrams.mjs';

interface Node {
  type: string;
  tagName?: string;
  value?: string;
  properties?: Record<string, unknown>;
  children?: Node[];
}

const text = (value: string): Node => ({ type: 'text', value });
const img = (src: string, alt: string): Node => ({
  type: 'element',
  tagName: 'img',
  properties: { src, alt },
  children: [],
});
const p = (...children: Node[]): Node => ({
  type: 'element',
  tagName: 'p',
  properties: {},
  children,
});

describe('diagram figures', () => {
  it('picks an image that stands alone in its paragraph', () => {
    expect(loneImage(p(text('\n'), img('/a.svg', 'A'), text(' ')))).toMatchObject({
      tagName: 'img',
    });
    expect(loneImage(p(text('See '), img('/a.svg', 'A')))).toBeUndefined();
    expect(loneImage(p(text('Just words')))).toBeUndefined();
  });

  it('wraps it in a scrollable, labelled frame with a full-size link and its real size', () => {
    const figure = diagramFigure(img('/diagrams/renewal-strategies.svg', 'Three timelines'));
    expect(figure.tagName).toBe('figure');
    const [frame, caption] = figure.children!;
    expect(frame!.properties).toMatchObject({
      tabIndex: 0,
      role: 'region',
      ariaLabel: 'Diagram: Three timelines',
    });
    expect(frame!.children![0]!.properties).toMatchObject({
      src: '/diagrams/renewal-strategies.svg',
      alt: 'Three timelines',
      width: 960,
      height: 640,
      loading: 'lazy',
    });
    expect(caption!.children![0]).toMatchObject({
      tagName: 'a',
      properties: { href: '/diagrams/renewal-strategies.svg' },
    });
  });
});
