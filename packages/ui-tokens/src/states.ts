import { lightPalette, palette, type HexColor } from './palette.js';

/** Text and background for each interface state. */
export interface StateColors {
  text: HexColor;
  bg: HexColor;
}

function stateColors(
  overdue: StateColors,
  today: StateColors,
  future: StateColors,
  noTask: StateColors,
) {
  return { overdue, today, future, noTask, won: today, lost: overdue, error: overdue };
}

export const states = stateColors(
  { text: '#EC5A72', bg: '#3A141E' },
  { text: palette.greenDark, bg: '#132D21' },
  { text: palette.inkMuted, bg: palette.surfaceSunken },
  { text: palette.lime, bg: '#302008' },
);

export const lightStates = stateColors(
  { text: '#C6234B', bg: '#FEEAED' },
  { text: lightPalette.greenDark, bg: '#E6F6EB' },
  { text: lightPalette.inkMuted, bg: lightPalette.surfaceSunken },
  { text: lightPalette.lime, bg: '#FFF7C2' },
);

export type StateName = keyof typeof states;

export const stateNames = Object.keys(states) as StateName[];

/** Label in pt-BR of each state, for the sample page. */
export const stateLabels: Record<StateName, string> = {
  overdue: 'Overdue',
  today: 'Today',
  future: 'Upcoming',
  noTask: 'No task',
  won: 'Won',
  lost: 'Lost',
  error: 'Error',
};
