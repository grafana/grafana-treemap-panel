import { Badge, useTheme2 } from '@grafana/ui';
import { css, cx } from '@emotion/css';
import { measureText } from './grafana-plugin-support/src';
import React, { MouseEvent } from 'react';
import { createMeasure, fitLabel } from './label';
import { Tooltip } from './Tooltip';

interface Props {
  x: number;
  y: number;
  width: number;
  height: number;
  label: string;
  value: string;
  labels: string[];
  onClick?: (event: MouseEvent<SVGGElement>) => void;
  color: string;
  opacity: number;
  // Shrink or shorten labels that don't fit, instead of hiding them.
  fitLabels?: boolean;
  // Show the value below the label.
  showValue?: boolean;
  // Height available for text. Defaults to the height of the tile.
  textHeight?: number;
}

const FONT_WEIGHT = 500;
const MAX_FONT_SIZE = 14;
const MIN_FONT_SIZE = 9;
const MAX_VALUE_FONT_SIZE = 12;
const LINE_HEIGHT = 1.3;
// Part of a letter such as "g" that is below the line, relative to the font size.
const DESCENT = 0.25;
// Space around the text when labels are fitted. Smaller than the regular margin, to leave more room for the text.
const FITTED_PADDING = 6;

export const TreemapTile = ({
  x,
  y,
  width,
  height,
  label,
  value,
  labels,
  onClick,
  color,
  opacity,
  fitLabels = false,
  showValue = false,
  textHeight = height,
}: Props) => {
  const theme = useTheme2().v1;

  const styles = {
    text: css`
      font-weight: ${FONT_WEIGHT};
    `,
  };

  const measure = createMeasure(theme.typography.fontFamily.sansSerif, FONT_WEIGHT);
  const fillColor = opacity < 1 ? theme.colors.text : theme.colors.panelBg;

  const getLabelLine = () => {
    if (fitLabels) {
      const fitted = fitLabel(label, width - 2 * FITTED_PADDING, {
        maxFontSize: Math.min(MAX_FONT_SIZE, Math.floor(textHeight / (1 + DESCENT))),
        minFontSize: MIN_FONT_SIZE,
        measure,
      });
      if (!fitted) {
        return undefined;
      }
      // Center the label in tiles that are too low for the regular padding.
      const verticalPadding = Math.min(FITTED_PADDING, (textHeight - fitted.fontSize * (1 + DESCENT)) / 2);
      return { ...fitted, left: FITTED_PADDING, top: verticalPadding + fitted.fontSize };
    }

    const textWidth = measureText(label, theme.typography.size.base)?.width ?? 0;
    const margin = { top: 20, left: 10, bottom: 10, right: 10 };

    const textFitsHorizontally = textWidth + margin.left + margin.right < width;
    const textFitsVertically = margin.top + margin.bottom < height;

    return textFitsHorizontally && textFitsVertically
      ? { text: label, fontSize: theme.typography.size.base, left: margin.left, top: margin.top }
      : undefined;
  };

  const getValueLine = (labelLine: ReturnType<typeof getLabelLine>) => {
    if (!showValue || !value || !labelLine) {
      return undefined;
    }
    const fitted = fitLabel(value, width - 2 * labelLine.left, {
      maxFontSize: Math.min(MAX_VALUE_FONT_SIZE, parseFloat(`${labelLine.fontSize}`)),
      minFontSize: MIN_FONT_SIZE,
      measure,
    });
    // Part of a number is misleading, so show all of it or nothing.
    if (!fitted || fitted.text !== value) {
      return undefined;
    }
    const top = labelLine.top + fitted.fontSize * LINE_HEIGHT;
    const fitsVertically = top + fitted.fontSize * DESCENT <= textHeight;
    return fitsVertically ? { ...fitted, left: labelLine.left, top } : undefined;
  };

  const labelLine = getLabelLine();
  const lines = [labelLine, getValueLine(labelLine)];

  const tooltipContent = (
    <div>
      <div>
        {label}
        <br />
        {value}
      </div>

      {labels.map((_, key) => (
        <Badge
          key={key}
          className={css`
            margin-right: ${theme.spacing.xs};
            &:last-child {
              margin-right: 0;
            }
          `}
          text={_ ?? ''}
          color="blue"
        />
      ))}
    </div>
  );
  return (
    <Tooltip content={tooltipContent}>
      <g
        className={cx({
          [css`
            cursor: pointer;
          `]: !!onClick,
        })}
        onClick={onClick}
      >
        <rect
          x={x}
          y={y}
          rx={theme.border.radius.sm}
          ry={theme.border.radius.sm}
          width={width}
          height={height}
          fill={color}
          opacity={opacity}
        />
        {lines.map(
          (line, i) =>
            line && (
              <text
                key={i}
                className={styles.text}
                x={x + line.left}
                y={y + line.top}
                fontSize={line.fontSize}
                fill={fillColor}
              >
                {line.text}
              </text>
            )
        )}
      </g>
    </Tooltip>
  );
};
