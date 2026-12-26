import assert from 'node:assert/strict';
import { test } from 'node:test';

import { physicalDeclarations, tailwindInstead } from '../src/css.ts';
import { namesDirection, pointsSideways } from '../src/icons.ts';

const styles = (properties: Record<string, string>) => ({ getPropertyValue: (name: string) => properties[name] ?? '' });
const rewrite = (properties: Record<string, string>) => physicalDeclarations(styles(properties)).map((p) => [p.declared, p.instead]);

test('one side becomes start or end', () => {
  assert.deepEqual(rewrite({ 'margin-left': '8px' }), [['margin-left: 8px;', 'margin-inline-start: 8px;']]);
  assert.deepEqual(rewrite({ right: '0px' }), [['right: 0px;', 'inset-inline-end: 0px;']]);
  assert.deepEqual(rewrite({ 'border-top-right-radius': '4px' }), [['border-top-right-radius: 4px;', 'border-start-end-radius: 4px;']]);
  assert.deepEqual(rewrite({ 'border-left': '3px solid red', 'border-left-width': '3px' }), [['border-left: 3px solid red;', 'border-inline-start: 3px solid red;']]);
});

test('two different sides become one property', () => {
  assert.deepEqual(rewrite({ 'padding-left': '4px', 'padding-right': '20px' }), [['padding-left: 4px; padding-right: 20px;', 'padding-inline: 4px 20px;']]);
});

test('equal sides are nobody’s problem', () => {
  assert.deepEqual(rewrite({ 'margin-left': 'auto', 'margin-right': 'auto', left: '0px', right: '0px', 'border-left': '1px solid', 'border-right': '1px solid' }), []);
});

test('keywords and backgrounds', () => {
  assert.deepEqual(rewrite({ 'text-align': 'left' }), [['text-align: left;', 'text-align: start;']]);
  assert.deepEqual(rewrite({ float: 'right' }), [['float: right;', 'float: inline-end;']]);
  assert.deepEqual(rewrite({ 'text-align': 'center', float: 'none', 'background-position-x': '0%' }), []);
  assert.match(rewrite({ 'background-position-x': 'right 10px' })[0]![1]!, /left 10px/);
});

test('a value that moves nothing is marked', () => {
  assert.equal(physicalDeclarations(styles({ 'margin-left': '0px' }))[0]!.moves, false);
  assert.equal(physicalDeclarations(styles({ 'margin-left': '2px' }))[0]!.moves, true);
});

test('Tailwind classes', () => {
  const cases: [string, string | null][] = [
    ['.ml-2', 'ms-2'],
    ['.-mr-px', '-me-px'],
    ['.md\\:pl-4', 'md:ps-4'],
    ['.left-1\\/2', 'start-1/2'],
    ['.text-left', 'text-start'],
    ['.rounded-tl-lg', 'rounded-ss-lg'],
    ['.border-l', 'border-s'],
    ['.card', null],
    ['.ml-2 > span', null],
    ['.left-panel', null],
  ];
  for (const [selector, instead] of cases) assert.equal(tailwindInstead(selector), instead, selector);
});

test('names of icons that turn around', () => {
  for (const name of ['lucide-chevron-right', 'ArrowBackIcon', 'fa-angle-left', 'reply', 'icon-next', 'right', 'KeyboardArrowRight', 'arrow_forward']) assert.equal(namesDirection(name), true, name);
  for (const name of ['left-3', 'text-right', 'icon-left']) assert.equal(namesDirection(name, true), false, `class ${name}`);
  for (const name of ['anticon-arrow-right', 'back']) assert.equal(namesDirection(name, true), true, `class ${name}`);
  for (const name of ['chevron-down', 'arrow-up', 'play', 'fast-forward', 'arrow-left-right', 'align-left', 'sidebar-left-panel', 'background', 'copyright', 'bold']) assert.equal(namesDirection(name), false, name);
});

test('shapes that point sideways', () => {
  /** Points at equal distances along a line, as a browser gives them for a path. */
  const line = (...corners: [number, number][]): [number, number][] => {
    const lengths = corners.slice(1).map(([x, y], i) => Math.hypot(x - corners[i]![0], y - corners[i]![1]));
    const total = lengths.reduce((a, b) => a + b);
    return Array.from({ length: 65 }, (_, k) => {
      let rest = (total * k) / 64;
      let i = 0;
      while (i < lengths.length - 1 && rest > lengths[i]!) rest -= lengths[i++]!;
      const [[x1, y1], [x2, y2]] = [corners[i]!, corners[i + 1]!];
      return [x1 + ((x2 - x1) * rest) / lengths[i]!, y1 + ((y2 - y1) * rest) / lengths[i]!];
    });
  };
  assert.equal(pointsSideways(line([9, 18], [15, 12], [9, 6])), true);
  assert.equal(pointsSideways([...line([5, 12], [19, 12]), ...line([12, 5], [19, 12], [12, 19])]), true);
  const material: [number, number][] = [[12, 4], [10.59, 5.41], [16.17, 11], [4, 11], [4, 13], [16.17, 13], [10.58, 18.59], [12, 20], [20, 12], [12, 4]];
  assert.equal(pointsSideways(line(...material)), true, 'a filled arrow');
  assert.equal(pointsSideways(line([18, 15], [12, 9], [6, 15])), false, 'up');
  assert.equal(pointsSideways(line([20, 6], [9, 17], [4, 12])), false, 'check mark');
  assert.equal(pointsSideways([...line([5, 12], [19, 12]), ...line([12, 5], [12, 19])]), false, 'plus');
  assert.equal(pointsSideways(line([4, 4], [20, 4], [20, 20], [4, 20], [4, 4])), false, 'square');
});
