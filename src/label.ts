interface FitLabelOptions {
  maxFontSize: number;
  minFontSize: number;
  // Returns the width of a text, in pixels.
  measure: (text: string, fontSize: number) => number;
}

interface FittedLabel {
  text: string;
  fontSize: number;
}

// Fewer characters than this say too little to be worth showing.
const MIN_CHARACTERS = 2;

// fitLabel shrinks a label until it fits the width, and shortens it if it's still too wide at the smallest font size.
// Shrinking comes first because a small name can be read in full, while a shortened one may be ambiguous.
export const fitLabel = (
  text: string,
  width: number,
  { maxFontSize, minFontSize, measure }: FitLabelOptions
): FittedLabel | undefined => {
  for (let fontSize = maxFontSize; fontSize >= minFontSize; fontSize--) {
    if (measure(text, fontSize) <= width) {
      return { text, fontSize };
    }
  }

  if (maxFontSize < minFontSize) {
    return undefined;
  }

  // Split by code point, to not cut an emoji in half.
  const characters = Array.from(text);

  for (let length = characters.length - 1; length >= MIN_CHARACTERS; length--) {
    const shortened = `${characters.slice(0, length).join('')}…`;
    if (measure(shortened, minFontSize) <= width) {
      return { text: shortened, fontSize: minFontSize };
    }
  }

  return undefined;
};

let context: CanvasRenderingContext2D | null | undefined;

// createMeasure returns a function that measures text the way the browser draws it with the given font.
export const createMeasure = (fontFamily: string, fontWeight: number) => (text: string, fontSize: number) => {
  // Creating a canvas is slow, so reuse the same one for all labels.
  context ??= document.createElement('canvas').getContext('2d');
  if (!context) {
    return 0;
  }
  context.font = `${fontWeight} ${fontSize}px ${fontFamily}`;
  return context.measureText(text).width;
};
