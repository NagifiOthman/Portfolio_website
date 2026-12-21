// @ts-check
/**
 * A Markdown (hast) plugin: an image that stands alone in a paragraph becomes a diagram figure,
 * with a keyboard-scrollable frame (diagrams stay legible on phones by scrolling sideways),
 * the image's real size (no layout shift), and a link to open it full size.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * @typedef {{
 *   type: string,
 *   tagName?: string,
 *   value?: string,
 *   properties?: Record<string, unknown>,
 *   children?: Node[],
 * }} Node
 */

/** @param {string} src */
function svgSize(src) {
  if (!src.startsWith('/') || !src.endsWith('.svg')) return undefined;
  try {
    const head = readFileSync(join(process.cwd(), 'public', src), 'utf8').slice(0, 600);
    const width = /<svg[^>]*\swidth="(\d+)"/.exec(head)?.[1];
    const height = /<svg[^>]*\sheight="(\d+)"/.exec(head)?.[1];
    return width && height ? { width: Number(width), height: Number(height) } : undefined;
  } catch {
    return undefined;
  }
}

/** @param {Readonly<Node>} node */
export function loneImage(node) {
  const meaningful = (node.children ?? []).filter(
    (child) => !(child.type === 'text' && !child.value?.trim()),
  );
  const [only] = meaningful;
  return meaningful.length === 1 && only?.type === 'element' && only.tagName === 'img'
    ? only
    : undefined;
}

/**
 * @param {Readonly<Node>} img
 * @returns {Node}
 */
export function diagramFigure(img) {
  const props = img.properties ?? {};
  const src = String(props.src ?? '');
  const alt = String(props.alt ?? '');
  const size = svgSize(src);
  return {
    type: 'element',
    tagName: 'figure',
    properties: { className: ['diagram'] },
    children: [
      {
        type: 'element',
        tagName: 'div',
        properties: {
          className: ['diagram__frame'],
          tabIndex: 0,
          role: 'region',
          ariaLabel: alt ? `Diagram: ${alt}` : 'Diagram',
        },
        children: [
          {
            type: 'element',
            tagName: 'img',
            properties: { src, alt, loading: 'lazy', decoding: 'async', ...(size ?? {}) },
            children: [],
          },
        ],
      },
      {
        type: 'element',
        tagName: 'figcaption',
        properties: {},
        children: [
          {
            type: 'element',
            tagName: 'a',
            properties: { href: src },
            children: [{ type: 'text', value: 'Open the diagram full size' }],
          },
        ],
      },
    ],
  };
}

/**
 * For `satteri({ hastPlugins })`.
 * @type {import('satteri').HastPluginDefinition}
 */
export const diagramsPlugin = {
  name: 'diagrams',
  element: {
    filter: ['p'],
    visit(node, ctx) {
      const img = loneImage(node);
      if (!img) return;
      const figure = /** @type {import('satteri').HastContent} */ (
        /** @type {unknown} */ (diagramFigure(img))
      );
      ctx.replaceNode(node, figure);
    },
  },
};
