import { render } from '@testing-library/react';
import React from 'react';
import { TreemapTile } from './TreemapTile';

// Tooltips are not under test, and tippy.js doesn't load through Jest's CommonJS interop.
jest.mock('rb-tippyjs-react', () => ({ __esModule: true, default: ({ children }: any) => children }));

beforeAll(() => {
  // jsdom has no canvas, so pretend that every character is half as wide as the font is tall.
  const context = {
    font: '',
    measureText(text: string) {
      return { width: text.length * parseFloat(this.font.match(/([\d.]+)px/)![1]) * 0.5 };
    },
  };
  jest.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(context as any);
});

const renderTexts = (props: Partial<React.ComponentProps<typeof TreemapTile>>) => {
  const { container } = render(
    <svg>
      <TreemapTile
        x={0}
        y={0}
        width={200}
        height={100}
        label="a-long-container-name"
        value="12.5%"
        labels={[]}
        color="green"
        opacity={1}
        {...props}
      />
    </svg>
  );

  return Array.from(container.querySelectorAll('text')).map((text) => text.textContent);
};

describe('TreemapTile', () => {
  it('only shows the label by default', () => {
    expect(renderTexts({})).toEqual(['a-long-container-name']);
  });

  it('hides labels that are too wide by default', () => {
    expect(renderTexts({ width: 120 })).toEqual([]);
  });

  it('shrinks labels when fitLabels is on', () => {
    expect(renderTexts({ width: 120, fitLabels: true })).toEqual(['a-long-container-name']);
  });

  it('shortens labels when fitLabels is on', () => {
    expect(renderTexts({ width: 60, fitLabels: true })).toEqual(['a-long-co…']);
  });

  it('shrinks labels that are too tall when fitLabels is on', () => {
    expect(renderTexts({ height: 15, fitLabels: true })).toEqual(['a-long-container-name']);
  });

  it('hides labels that are too tall at the smallest font size when fitLabels is on', () => {
    expect(renderTexts({ height: 10, fitLabels: true })).toEqual([]);
  });

  it('shows the value below the label when showValue is on', () => {
    expect(renderTexts({ showValue: true })).toEqual(['a-long-container-name', '12.5%']);
  });

  it('leaves out the value when there is no room below the label', () => {
    expect(renderTexts({ height: 32, showValue: true })).toEqual(['a-long-container-name']);
  });

  it('never shortens the value, because part of a number is misleading', () => {
    expect(renderTexts({ width: 60, fitLabels: true, showValue: true, value: '123456789012345 bytes' })).toEqual([
      'a-long-co…',
    ]);
  });
});
