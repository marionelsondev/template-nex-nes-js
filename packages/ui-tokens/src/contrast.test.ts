import { describe, expect, it } from 'vitest';
import { blend, contrastRatio } from './color.js';
import { AA_MINIMUM, contrastPairs, rejectedPairs, resolveColor } from './contrast-pairs.js';
import { details, lightDetails } from './details.js';
import { lightPalette, palette } from './palette.js';
import { states } from './states.js';

describe('Contrast ratio (WCAG 2.x formula)', () => {
  it('Black on white gives 21:1 and a color on itself gives 1:1', () => {
    expect(contrastRatio('#000000', '#FFFFFF')).toBeCloseTo(21, 5);
    expect(contrastRatio('#40528D', '#40528D')).toBeCloseTo(1, 5);
  });

  it('is symmetrical: does not depend on which color the text is', () => {
    expect(contrastRatio('#40528D', '#FFFFFF')).toBeCloseTo(
      contrastRatio('#FFFFFF', '#40528D'),
      10,
    );
  });
});

describe('Brand palette as tokens', () => {
  it('guard the interface colors and layers', () => {
    expect(palette).toMatchObject({
      primary: '#70B8FF',
      support: '#3B9EFF',
      green: '#30A46C',
      greenDark: '#3DD68C',
      nav: '#111110',
      navActive: '#191918',
      ink: '#EEEEEC',
      inkSoft: '#B5B3AD',
      inkMuted: '#B5B3AD',
      inkTertiary: '#7C7B74',
      line: '#262624',
      lineStrong: '#3B3A37',
      surface: '#111110',
      surfaceSubtle: '#191918',
      surfaceCanvas: '#0A0A09',
      surfaceSunken: '#222221',
      selection: '#222221',
      infoBg: '#0D2847',
      infoBorder: '#205D9E',
      warningBorder: '#714F19',
      errorBorder: '#883447',
      errorHover: '#4E1325',
      controlRaised: '#2A2A28',
      plum: '#A78BFA',
      coral: '#FFA057',
      lime: '#FFCA16',
    });
  });
});

describe.each(['dark', 'light'] as const)('AA contrast of all text/fund pairs (%s)', (theme) => {
  it.each(contrastPairs.map((pair) => [pair.id, pair] as const))('%s', (_id, pair) => {
    const ratio = contrastRatio(
      resolveColor(pair.text, theme),
      resolveColor(pair.background, theme),
    );
    expect(ratio).toBeGreaterThanOrEqual(AA_MINIMUM);
  });

  it('the list covers text on each surface, primary blue, green and each state', () => {
    const ids = contrastPairs.map((pair) => pair.id);
    expect(ids).toContain('ink on surface');
    expect(ids).toContain('inkMuted on selection');
    expect(ids).toContain('primary on surface');
    expect(ids).toContain('surface on primary');
    expect(ids).toContain('surface on green');
    expect(ids.filter((id) => id.includes(': text on badge background'))).toHaveLength(7);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

it.each(['dark', 'light'] as const)(
  'an icon on a floating button is read over any text behind it (%s)',
  (theme) => {
    const colors = theme === 'light' ? lightPalette : palette;
    const fill = (theme === 'light' ? lightDetails : details).floating;
    const [r = 0, g = 0, b = 0, alpha = 0] = (fill.match(/[\d.]+/g) ?? []).map(Number);
    const hex = '#' + [r, g, b].map((part) => part.toString(16).padStart(2, '0')).join('');
    for (const behind of [colors.surface, colors.ink])
      expect(contrastRatio(colors.ink, blend(hex, behind, alpha))).toBeGreaterThanOrEqual(
        AA_MINIMUM,
      );
  },
);

describe('Delayed stamp', () => {
  it('uses the "late" state token (#EC5A72 over #3A141E) and passes in contrast AA', () => {
    expect(states.overdue).toEqual({ text: '#EC5A72', bg: '#3A141E' });
    expect(contrastRatio(states.overdue.text, states.overdue.bg)).toBeGreaterThanOrEqual(
      AA_MINIMUM,
    );
  });

  it('lost and error use the same color pair', () => {
    expect(states.lost).toEqual(states.overdue);
    expect(states.error).toEqual(states.overdue);
  });
});

describe("Today's stamp", () => {
  it('uses the #3DD68C highlight green on #132D21 and passes in contrast AA', () => {
    expect(states.today).toEqual({ text: '#3DD68C', bg: '#132D21' });
    expect(contrastRatio(states.today.text, states.today.bg)).toBeGreaterThanOrEqual(AA_MINIMUM);
  });

  it('rejects tertiary text with insufficient contrast', () => {
    expect(rejectedPairs.length).toBeGreaterThan(0);
    for (const pair of rejectedPairs) {
      const ratio = contrastRatio(resolveColor(pair.text), resolveColor(pair.background));
      expect(ratio).toBeLessThan(AA_MINIMUM);
    }
  });

  it('Win uses the same pair of colors as "today"', () => {
    expect(states.won).toEqual(states.today);
  });
});
