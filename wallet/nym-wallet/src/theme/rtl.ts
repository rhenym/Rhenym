import type { StylisElement } from '@emotion/cache';

const swap = (text: string) => text.replace(/left|right/g, (side) => (side === 'left' ? 'right' : 'left'));

const mirrored = /^(margin|padding|border)-(left|right)|^(left|right)$|^border-(top|bottom)-(left|right)-radius$/;

/** `10px 20px 30px 40px` becomes `10px 40px 30px 20px`. Values with functions are left alone. */
const swapSides = (value: string) => {
  const [important] = /\s*!important$/.exec(value) ?? [''];
  const sides = value.slice(0, value.length - important.length).split(' ');
  if (sides.length !== 4 || value.includes('(')) return value;
  return `${[sides[0], sides[3], sides[2], sides[1]].join(' ')}${important}`;
};

/** Distances in pixels only: percentages centre an element or are already mirrored by MUI. */
const turnShift = (value: string) =>
  value.replace(
    /translate(X?)\((-?)([\d.]+)px/g,
    (_, axis, minus, size) => `translate${axis}(${minus ? '' : '-'}${size}px`,
  );

/** A stylis plugin that mirrors the layout for languages written from right to left. */
export const rtl = (element: StylisElement) => {
  if (element.type !== 'decl' || typeof element.props !== 'string' || typeof element.children !== 'string') return;
  let { props, children } = element;
  if (mirrored.test(props)) props = swap(props);
  if (['text-align', 'float', 'transform-origin'].includes(props)) children = swap(children);
  if (props === 'transform') children = turnShift(children);
  if (props === 'margin' || props === 'padding') children = swapSides(children);
  if (props === element.props && children === element.children) return;
  Object.assign(element, { props, children, value: `${props}:${children};`, length: props.length });
};
