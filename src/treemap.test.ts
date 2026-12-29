import { FieldType, toDataFrame } from '@grafana/data';
import { buildHierarchy, buildLayout } from './treemap';
import { FrameView } from './types';

const frameView = (labels: Array<string | null | undefined>, sizes: number[]): FrameView => {
  const frame = toDataFrame({
    fields: [
      { name: 'name', type: FieldType.string, config: { custom: {} }, values: labels },
      { name: 'size', type: FieldType.number, values: sizes },
    ],
  });

  return { text: frame.fields[0], size: frame.fields[1], color: frame.fields[1], labels: [] };
};

describe('buildHierarchy', () => {
  // The Merge transformation leaves gaps like these when one of the queries doesn't return a label.
  it.each([null, undefined])('skips rows where the label is %s', (missing) => {
    const root = buildHierarchy([frameView(['a', missing, 'c'], [1, 2, 3])]);

    expect(root.children!.map((node) => [node.name, node.value, node.frame!.valueRowIndex])).toEqual([
      ['a', 1, 0],
      ['c', 3, 2],
    ]);
  });
});

describe('buildLayout', () => {
  const leaf = (name: string, value: number) => ({ name, value });
  const area = (node: { x0: number; x1: number; y0: number; y1: number }) => (node.x1 - node.x0) * (node.y1 - node.y0);

  // One busy item, a medium one and many tiny ones.
  const tiny = Array.from({ length: 40 }, (_, i) => leaf(`tiny-${i}`, 0.01));
  const flat = { name: 'All', children: [leaf('busy', 40), leaf('medium', 20), ...tiny] };
  const grouped = {
    name: 'All',
    children: [
      { name: 'a', children: [leaf('busy', 40), leaf('medium', 20)] },
      { name: 'b', children: tiny.slice(0, 10) },
      ...tiny.slice(10).map((node) => ({ name: `group of ${node.name}`, children: [node] })),
    ],
  };

  it('sizes tiles strictly by value by default', () => {
    const tiles = buildLayout(flat, 1600, 500, 'treemapSquarify').leaves();

    expect(area(tiles[0]) / area(tiles[1])).toBeCloseTo(2, 1);
    expect(Math.max(...tiles.slice(2).map(area))).toBeLessThan(200);
  });

  it.each([
    ['ungrouped', flat],
    ['grouped', grouped],
  ])('gives every %s tile about the minimum size', (_, root) => {
    const tiles = buildLayout(root, 1600, 700, 'treemapSquarify', 60).leaves();

    expect(tiles).toHaveLength(42);
    // Leave some room for rounding to whole pixels.
    expect(Math.min(...tiles.map(area))).toBeGreaterThan(60 * 60 * 0.85);
  });

  it('keeps tiles above the minimum size in proportion', () => {
    const [busy, medium] = buildLayout(flat, 1600, 700, 'treemapSquarify', 60).leaves();

    expect(busy.data.name).toBe('busy');
    expect(area(busy) / area(medium)).toBeCloseTo(2, 1);
  });

  it('shows zero values when there is a minimum size', () => {
    const root = { name: 'All', children: [leaf('a', 10), leaf('zero', 0)] };

    expect(buildLayout(root, 400, 300, 'treemapSquarify', 40).leaves().map(area)[1]).toBeGreaterThan(40 * 40 * 0.85);
  });

  it.each([
    ['ungrouped', flat],
    ['grouped', grouped],
  ])('shares the space between %s tiles when the minimum size does not fit', (_, root) => {
    const areas = buildLayout(root, 400, 600, 'treemapSquarify', 100).leaves().map(area);
    const average = areas.reduce((total, a) => total + a, 0) / areas.length;

    expect(Math.min(...areas)).toBeGreaterThan(average / 2);
  });
});
