import { fitLabel } from './label';

// Every character is half as wide as the font is tall.
const measure = (text: string, fontSize: number) => text.length * fontSize * 0.5;
const fit = (text: string, width: number) => fitLabel(text, width, { maxFontSize: 14, minFontSize: 9, measure });

describe('fitLabel', () => {
  it('uses the largest font size when the label fits', () => {
    expect(fit('0123456789', 70)).toEqual({ text: '0123456789', fontSize: 14 });
  });

  it('shrinks labels that are too wide', () => {
    expect(fit('0123456789', 52)).toEqual({ text: '0123456789', fontSize: 10 });
  });

  it('shortens labels that are too wide at the smallest font size', () => {
    // 27 px has room for six characters of 4.5 px.
    expect(fit('0123456789', 27)).toEqual({ text: '01234…', fontSize: 9 });
  });

  it('returns nothing when there is only room for a letter or two', () => {
    expect(fit('0123456789', 13)).toBeUndefined();
  });
});
