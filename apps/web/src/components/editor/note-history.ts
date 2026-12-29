import type { Selected } from './note-dom';

interface State {
  /** Markdown. */
  text: string;
  selected: Selected | null;
}

/** What is typed in a row, for this long, is undone at once. */
const TOGETHER_MS = 1500;
const MAX = 300;

/** What Ctrl+Z and Ctrl+Y go through: the browser only knows what it wrote itself. */
export class NoteHistory {
  private states: State[];
  private index = 0;
  private typed: { kind: string; since: number } | null = null;

  constructor(text: string) {
    this.states = [{ text, selected: null }];
  }

  /** Where the caret is before a change, for when the change is undone. */
  mark(selected: Selected | null): void {
    if (selected) this.states[this.index]!.selected = selected;
  }

  /** `kind`: of what was typed. Without it, the change is undone by itself. */
  add(text: string, selected: Selected | null, kind?: string): void {
    const state = { text, selected };
    if (this.states[this.index]!.text === text) {
      this.mark(selected);
      return;
    }
    const now = Date.now();
    const together = kind && this.typed?.kind === kind && now - this.typed.since < TOGETHER_MS;
    this.states.length = this.index + 1;
    if (together) this.states[this.index] = state;
    else {
      this.states.push(state);
      if (this.states.length > MAX) this.states.shift();
      this.index = this.states.length - 1;
      this.typed = kind ? { kind, since: now } : null;
    }
  }

  move(step: -1 | 1): State | null {
    const state = this.states[this.index + step];
    if (!state) return null;
    this.index += step;
    this.typed = null;
    return state;
  }
}
