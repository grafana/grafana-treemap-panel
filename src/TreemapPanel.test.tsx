import { ArrayVector, FieldType } from '@grafana/data';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { TreemapPanel } from './TreemapPanel';

// The d3 entry point is ESM only, which Jest cannot load here, so use its bundled build.
jest.mock('d3', () => jest.requireActual('../node_modules/d3/dist/d3.js'));

// Tooltips are not under test, and tippy.js does not load through Jest's CommonJS interop.
jest.mock('rb-tippyjs-react', () => ({ __esModule: true, default: ({ children }: any) => children }));

const display = (value: unknown) => ({ text: String(value), numeric: Number(value), color: '#000000' });

const renderPanel = (labels: string[], separator?: string) => {
  const field = (name: string, type: FieldType, values: unknown[], custom: object = {}) => ({
    name,
    type,
    config: { custom },
    values: new ArrayVector(values as never),
    display,
    getLinks: () => [],
  });

  const series = [
    {
      length: labels.length,
      fields: [
        field('package', FieldType.string, labels, { separator }),
        field(
          'bytes',
          FieldType.number,
          labels.map(() => 10)
        ),
      ],
    },
  ];

  const props: any = { options: { tiling: 'treemapSquarify' }, data: { series }, width: 800, height: 600 };
  render(<TreemapPanel {...props} />);
};

describe('TreemapPanel labels', () => {
  it('draws a label ending in "undefined" when no separator is set', () => {
    renderPanel(['babel-plugin-transform-remove-undefined', 'lodash']);

    expect(screen.getAllByText('babel-plugin-transform-remove-undefined').length).toBeGreaterThan(0);
  });

  it('still strips a trailing separator when one is set', () => {
    renderPanel(['a/undefined/', 'a/b'], '/');

    expect(screen.getAllByText('undefined').length).toBeGreaterThan(0);
    expect(screen.getAllByText('b').length).toBeGreaterThan(0);
  });
});
