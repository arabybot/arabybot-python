/** Which pictures point along the text and so have to turn around with it. */

const POINTERS = new Set(['arrow', 'chevron', 'caret', 'angle', 'arrowhead', 'triangle']);
/** Icons that mean "along the text" whatever their name says about a side. */
const ALONG = new Set(['back', 'next', 'previous', 'prev', 'forward', 'reply', 'undo', 'redo', 'send', 'logout', 'login', 'signout', 'signin', 'breadcrumb']);
/** Clocks, music and video run the same way in every language, and a pair of arrows is the same after turning. */
const NEVER = new Set(['play', 'pause', 'media', 'video', 'audio', 'rewind', 'fast', 'track', 'history', 'clock', 'refresh', 'swap', 'exchange', 'leftright', 'horizontal', 'up', 'down', 'top', 'bottom', 'vertical', 'copyright', 'align', 'code']);

const wordsOf = (label: string): string[] =>
  label
    .replace(/([a-z\d])([A-Z])/g, '$1 $2')
    .toLowerCase()
    .split(/[^a-z]+/)
    .filter((word) => word && word !== 'icon' && word !== 'svg');

/**
 * True for the name of an icon that should be turned around, such as `lucide-chevron-right`, `ArrowBackIcon` or `Next page`.
 * A class name such as `left-3` or `icon-left` says where the icon stands and not what it shows.
 */
export function namesDirection(label: string, isClass = false): boolean {
  const words = new Set(wordsOf(label));
  if ([...words].some((word) => NEVER.has(word)) || (words.has('left') && words.has('right'))) return false;
  const side = words.has('left') || words.has('right');
  if (side && [...words].some((word) => POINTERS.has(word))) return true;
  if ([...words].some((word) => ALONG.has(word))) return true;
  return side && !isClass && words.size <= 2;
}

type Point = [number, number];

/** How far the points are from their own mirror image, as a share of the size of the drawing. */
function difference(points: Point[], mirror: (p: Point) => Point, size: number): number {
  const total = points.reduce((sum, p) => {
    const [x, y] = mirror(p);
    return sum + Math.min(...points.map((q) => Math.hypot(q[0] - x, q[1] - y)));
  }, 0);
  return total / points.length / size;
}

/**
 * True for a drawing that comes to a point at its left or right: the same above and below its middle, different on
 * either side, with a tip on the middle line.
 */
export function pointsSideways(points: Point[]): boolean {
  if (points.length < 8) return false;
  const xs = points.map((p) => p[0]);
  const ys = points.map((p) => p[1]);
  const [left, right, top, bottom] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const [width, height] = [right - left, bottom - top];
  const size = Math.hypot(width, height);
  if (width < size * 0.2 || height < size * 0.2) return false;
  if (difference(points, ([x, y]) => [x, top + bottom - y], size) > 0.03) return false;
  if (difference(points, ([x, y]) => [left + right - x, y], size) < 0.03) return false;
  const middle = (top + bottom) / 2;
  const isTip = (edge: number): boolean =>
    points.every(([x, y]) => Math.abs(x - edge) > width * 0.05 || Math.abs(y - middle) < height * 0.1);
  return isTip(left) || isTip(right);
}

/** Points along the outline of an SVG, or none when it is drawn in a way that cannot be judged. */
export function outlineOf(svg: SVGSVGElement): Point[] {
  const shapes = [...svg.querySelectorAll<SVGGeometryElement>('path, polyline, polygon, line')].filter((s) => !s.closest('defs, clipPath, mask'));
  if (!shapes.length || shapes.length > 4 || svg.querySelector('circle, rect, ellipse, text, image, [transform]')) return [];
  return shapes.flatMap((shape) => {
    // Icon sets add an invisible square to their paths, to fix the size.
    if (getComputedStyle(shape).fill === 'none' && getComputedStyle(shape).stroke === 'none') return [];
    const length = shape.getTotalLength();
    return Array.from({ length: 65 }, (_, i): Point => {
      const { x, y } = shape.getPointAtLength((length * i) / 64);
      return [x, y];
    });
  });
}

/** A solid triangle is a play button far more often than an arrow, and play buttons stay as they are. */
export function isSolidTriangle(svg: SVGSVGElement, points: Point[]): boolean {
  const shape = svg.querySelector('path, polygon');
  if (!shape || getComputedStyle(shape).fill === 'none' || svg.querySelectorAll('path, polygon, polyline, line').length > 1) return false;
  const area = Math.abs(points.reduce((sum, [x, y], i) => sum + x * points[(i + 1) % points.length]![1] - points[(i + 1) % points.length]![0] * y, 0)) / 2;
  const xs = points.map((p) => p[0]);
  const ys = points.map((p) => p[1]);
  return area > 0.42 * (Math.max(...xs) - Math.min(...xs)) * (Math.max(...ys) - Math.min(...ys));
}
