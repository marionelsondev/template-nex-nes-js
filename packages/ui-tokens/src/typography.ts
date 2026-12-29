export const fontFamily = {
  sans: 'FT Polar',
  fallback: ['SF Pro', 'var(--font-inter)', 'ui-sans-serif', 'system-ui', 'sans-serif'],
} as const;

export interface TextStyle {
  /** Size in px. */
  size: number;
  /** Line height in px. */
  lineHeight: number;
  /** Standard weight of style. */
  weight: 400 | 500 | 600 | 700;
  /** Spacing between letters, in. */
  letterSpacing?: number;
  /** Tailwind aliases (`text-xs`...) that goes on to point to this style. */
  tailwind?: 'xs' | 'sm' | 'base' | 'lg' | 'xl' | '2xl' | '3xl' | '4xl';
  /** Paper style, for the sample page. */
  use: string;
}

export const typeScale = {
  micro: {
    size: 10,
    lineHeight: 14,
    weight: 600,
    use: 'Name of a group of options, counters and the foot of a column',
  },
  overline: {
    size: 11,
    lineHeight: 15,
    weight: 500,
    letterSpacing: 0.05,
    use: 'Short section label, high box and open spacing',
  },
  caption: {
    size: 12,
    lineHeight: 16.8,
    weight: 400,
    tailwind: 'xs',
    use: 'Captions, table header (weight 600) and support',
  },
  small: {
    size: 13,
    lineHeight: 18.2,
    weight: 400,
    use: 'Table data, compact buttons and most interface text',
  },
  body: {
    size: 13,
    lineHeight: 18.2,
    weight: 400,
    tailwind: 'sm',
    use: 'Body, fields and buttons',
  },
  lead: {
    size: 14,
    lineHeight: 20,
    weight: 500,
    tailwind: 'base',
    use: 'Highlighting support text and panel titles (weight 600)',
  },
  h2: {
    size: 16,
    lineHeight: 22.4,
    weight: 600,
    tailwind: 'lg',
    use: 'Dialogue and block title',
  },
  h1Compact: {
    size: 18,
    lineHeight: 25.2,
    weight: 600,
    letterSpacing: -0.01,
    tailwind: 'xl',
    use: 'Title of detail pages and stages',
  },
  h1: {
    size: 20,
    lineHeight: 28,
    weight: 600,
    letterSpacing: -0.01,
    tailwind: '2xl',
    use: 'Page title',
  },
  heading: {
    size: 24,
    lineHeight: 33.6,
    weight: 600,
    letterSpacing: -0.01,
    tailwind: '3xl',
    use: 'Entry screen title',
  },
  display: {
    size: 30,
    lineHeight: 42,
    weight: 600,
    tailwind: '4xl',
    use: 'Highlight message',
  },
} as const satisfies Record<string, TextStyle>;

export type TypeScaleName = keyof typeof typeScale;

export const typeScaleNames = Object.keys(typeScale) as TypeScaleName[];

/** The same styles on a telephone, where the text is read from the hand and touched. */
export const phoneTypeScale: Record<TypeScaleName, Pick<TextStyle, 'size' | 'lineHeight'>> = {
  micro: { size: 12, lineHeight: 16 },
  overline: { size: 12, lineHeight: 16 },
  caption: { size: 13, lineHeight: 18 },
  small: { size: 15, lineHeight: 20 },
  body: { size: 15, lineHeight: 20 },
  lead: { size: 16, lineHeight: 22 },
  h2: { size: 17, lineHeight: 24 },
  h1Compact: { size: 20, lineHeight: 26 },
  h1: { size: 22, lineHeight: 28 },
  heading: { size: 28, lineHeight: 34 },
  display: { size: 32, lineHeight: 38 },
};

/** Interface weights (400 body, 500 items, 550 name of a record, 600 highlight, 700 titles). */
export const fontWeights = {
  regular: 400,
  medium: 500,
  title: 550,
  semibold: 600,
  bold: 700,
} as const;
