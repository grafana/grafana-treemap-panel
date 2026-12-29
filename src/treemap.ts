import * as d3 from 'd3';
import { FrameView, TilingOption } from './types';

interface TreemapNode {
  // Required by D3.js
  name: string;
  value?: number;
  children?: TreemapNode[];

  // Metadata used for displaying additional information.
  frame?: FrameView;
}

// Space for the label at the top of each group.
export const HEADER_HEIGHT = 27;

// buildLayout takes the root node of a hierarchy and builds a treemap from it.
//
// minTileSize is the side, in pixels, of the smallest square a tile should cover. 0 sizes tiles strictly by value.
export const buildLayout = (
  root: TreemapNode,
  width: number,
  height: number,
  tiling: TilingOption,
  minTileSize = 0
): d3.HierarchyRectangularNode<TreemapNode> => {
  const layout = d3
    .treemap<TreemapNode>()
    .tile(d3[tiling])
    .size([width, height])
    .round(true)
    .paddingInner(4)
    .paddingOuter(4)
    .paddingTop(HEADER_HEIGHT);

  const layoutBy = (size: (node: TreemapNode) => number) =>
    layout(
      d3
        .hierarchy(root)
        .sum(size)
        .sort((a, b) => (b.value ?? 0) - (a.value ?? 0))
    );

  const minArea = minTileSize * minTileSize;
  const panelArea = width * height;

  if (!(minArea > 0 && panelArea > 0)) {
    return layoutBy((d) => d.value ?? 0);
  }

  const leaves = d3
    .hierarchy(root)
    .leaves()
    .map((leaf) => leaf.data);
  const values = leaves.map((leaf) => Math.max(leaf.value ?? 0, 0));
  const shares = new Map(leaves.map((leaf) => [leaf, minArea / panelArea]));

  // Group headers and gaps take space from the tiles, and how much is only known once they're laid out.
  // So lay out, give a larger share to the tiles that came out too small, and try again.
  let best: { layout: d3.HierarchyRectangularNode<TreemapNode>; smallestArea: number } | undefined;

  for (let round = 0; round < MAX_LAYOUT_ROUNDS; round++) {
    const currentShares = leaves.map((leaf) => shares.get(leaf)!);
    const sizes = new Map(raiseToMinimum(values, currentShares).map((size, i) => [leaves[i], size]));
    const result = layoutBy((d) => sizes.get(d) ?? 0);

    const areas = result.leaves().map(areaOf);
    const smallestArea = areas.reduce((min, area) => Math.min(min, area), Infinity);

    // Tiles can jump to another place between rounds, so a later round isn't always better.
    if (!best || smallestArea > best.smallestArea) {
      best = { layout: result, smallestArea };
    }

    // Stop when the minimum size doesn't fit. All tiles then have about the same size.
    if (smallestArea >= minArea * MIN_AREA_TOLERANCE || sum(currentShares) >= 1) {
      break;
    }

    result.leaves().forEach((node, i) => {
      if (areas[i] < minArea) {
        const growth = Math.min(minArea / areas[i], MAX_SHARE_GROWTH);
        shares.set(node.data, shares.get(node.data)! * growth);
      }
    });
  }

  return best!.layout;
};

const areaOf = (node: d3.HierarchyRectangularNode<TreemapNode>) => (node.x1 - node.x0) * (node.y1 - node.y0);

const MAX_LAYOUT_ROUNDS = 20;
// Growing too fast makes small tiles larger than they need to be.
const MAX_SHARE_GROWTH = 1.5;
// Tiles are rounded to whole pixels, so they can't match the minimum exactly.
const MIN_AREA_TOLERANCE = 0.9;

const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);

// raiseToMinimum raises small values until each one makes up at least its share of the new total.
// Larger values are left alone, so they stay in proportion to each other.
const raiseToMinimum = (values: number[], shares: number[]): number[] => {
  // The minimums don't fit, or there is nothing to compare them to, so the shares alone decide.
  if (sum(shares) >= 1 || sum(values) === 0) {
    return shares;
  }

  const raised = values.map(() => false);
  let total = sum(values);

  // Raising a value increases the total, which can push more values below their share.
  for (let changed = true; changed; ) {
    changed = false;
    values.forEach((value, i) => {
      if (!raised[i] && value < shares[i] * total) {
        raised[i] = true;
        changed = true;
      }
    });
    const unraisedValues = values.filter((_, i) => !raised[i]);
    const raisedShares = shares.filter((_, i) => raised[i]);
    total = sum(unraisedValues) / (1 - sum(raisedShares));
  }

  return values.map((value, i) => (raised[i] ? shares[i] * total : value));
};

// buildHierarchy creates a tree structure from data frames.
export const buildHierarchy = (frames: FrameView[]): TreemapNode => {
  const dataset: TreemapNode = { name: 'All' };

  frames.forEach((frame) => {
    Array.from({ length: frame.text!.values.length })
      .map((_, i) => ({
        label: frame.text!.values.get(i),
        value: frame.size!.values.get(i),
        group: frame.groupBy?.values.get(i),
        separator: frame.text!.config.custom.separator,
      }))
      .forEach(({ label, value, group, separator }, index) => {
        // Merged queries can leave rows without a label, and there's nothing to call those tiles.
        if (label === null || label === undefined) {
          return;
        }

        const path = label.endsWith(separator) ? label.slice(0, label.length - separator.length) : label;

        const prefix = [frame.name ?? ''];

        if (group) {
          prefix.push(group);
        }

        const pathElements = [...prefix, ...path.split(separator)];

        insertPath(dataset, pathElements[0] === dataset.name ? pathElements.slice(1) : pathElements, value, {
          ...frame,
          valueRowIndex: index,
        });
      });
  });

  if (dataset.children?.length === 1) {
    return { name: 'All', children: dataset.children[0].children };
  }

  return dataset;
};

// insertPath recursively creates tree nodes from a path of labels.
const insertPath = (node: TreemapNode, labelElements: string[], leafValue: number, frame: FrameView) => {
  if (!node.children) {
    node.children = [];
  }

  if (labelElements.length === 0) {
    return;
  }

  const child = node.children!.find((child) => child.name === labelElements[0]);

  if (!child) {
    const newChild: TreemapNode = { name: labelElements[0] };

    // If there's only one elements left, we consider it a leaf node.
    if (labelElements.length === 1) {
      newChild.value = leafValue;
      newChild.frame = frame;
    }

    node.children.push(newChild);

    insertPath(newChild, labelElements.slice(1), leafValue, frame);
  } else {
    insertPath(child, labelElements.slice(1), leafValue, frame);
  }
};
