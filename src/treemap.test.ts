import { FieldType, toDataFrame } from '@grafana/data';
import { buildHierarchy } from './treemap';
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
