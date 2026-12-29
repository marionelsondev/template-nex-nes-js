/** The tones of the stages, tags and pickers: background, line, text, and the solid icon of a menu. */
type Tone = readonly [bg: string, line: string, ink: string, solid: string];

const tones = {
  slate: {
    dark: ['#222221', 'rgba(238, 238, 236, 0.05)', '#7C7B74', '#999999'],
    light: ['#E8E8E8', '#F0F0F0', '#838383', '#999999'],
  },
  blue: {
    dark: ['#121725', 'rgba(85, 144, 255, 0.2)', '#8CCBFF', '#2554F0'],
    light: ['#D2F9F8', '#B6E1F2', '#1F4CE8', '#2554F0'],
  },
  indigo: {
    dark: ['#14162A', 'rgba(110, 122, 255, 0.2)', '#B1BBFF', '#4C5BE0'],
    light: ['#EBEEFF', '#D6DCFB', '#3A43B8', '#4C5BE0'],
  },
  purple: {
    dark: ['#161625', 'rgba(155, 136, 255, 0.2)', '#CBB9FF', '#6E56CF'],
    light: ['#FFEEFF', '#E9DAFD', '#6349C1', '#6E56CF'],
  },
  yellow: {
    dark: ['#190806', 'rgba(199, 149, 47, 0.2)', '#F9C465', '#B9871B'],
    light: ['#FBFADC', '#F3E5C1', '#885900', '#B9871B'],
  },
  green: {
    dark: ['#0A1509', 'rgba(42, 186, 115, 0.2)', '#68ECA1', '#24B770'],
    light: ['#D9F6E3', '#CFF1D7', '#007C39', '#24B770'],
  },
  pink: {
    dark: ['#291616', 'rgba(255, 85, 150, 0.2)', '#FF89C6', '#E93D82'],
    light: ['#ECD4EA', '#E3C0D6', '#B9005B', '#E93D82'],
  },
  // The four the reference does not have, by the same recipe.
  orange: {
    dark: ['#1F0F07', 'rgba(247, 107, 21, 0.2)', '#FFB27D', '#E8650F'],
    light: ['#FFEEDD', '#F9DCC2', '#A34700', '#E8650F'],
  },
  red: {
    dark: ['#281314', 'rgba(236, 90, 114, 0.2)', '#FF9CA8', '#E5484D'],
    light: ['#FBE3E5', '#F3CCD1', '#B4232F', '#E5484D'],
  },
  cyan: {
    dark: ['#07181B', 'rgba(0, 162, 199, 0.2)', '#6FDDF0', '#0797B9'],
    light: ['#DCF5F8', '#C2E6EC', '#0B6678', '#0797B9'],
  },
} as const satisfies Record<string, { dark: Tone; light: Tone }>;

/** `stageBlueBg`, `stageBlueLine`, `stageBlue` and `stageBlueSolid`, for each tone. */
export const stageTones = (theme: 'dark' | 'light'): Record<string, string> =>
  Object.fromEntries(
    Object.entries(tones).flatMap(([name, themes]) => {
      const [bg, line, ink, solid] = themes[theme];
      const token = `stage${name[0]!.toUpperCase()}${name.slice(1)}`;
      return [
        [`${token}Bg`, bg],
        [`${token}Line`, line],
        [token, ink],
        [`${token}Solid`, solid],
      ];
    }),
  );
