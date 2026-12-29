import type { FieldExit, FieldPlace, RecordField, RecordValue } from '../types';

/** What an editor of one type receives. */
export interface EditorProps {
  field: RecordField;
  value: RecordValue | undefined;
  /** What was typed or chosen so far, as it goes to `onSave`. */
  draft: unknown;
  onDraft: (draft: unknown) => void;
  /** Saves this and closes: what is chosen with one gesture. The focus stays, unless it is said. */
  onPick: (value: unknown, exit?: FieldExit) => void;
  /** The letter that opened the editor, where it starts a search. */
  typed: string;
  /** Refers to the message below the field. */
  problem: { 'aria-invalid'?: true; 'aria-describedby'?: string };
}

/** How the editor was opened. */
export interface Opening {
  /** Height of the cell the editor covers. */
  height: number;
  typed: string;
}
export interface Refusal {
  draft: unknown;
  /** What the editor had before it. */
  start: unknown;
  message: string;
}

/** What was chosen, and what the editor started with. */
export interface EditorChange {
  value: unknown;
  start: unknown;
}

export interface FieldEditorProps {
  field: RecordField;
  value: RecordValue | undefined;
  place: FieldPlace;
  opening: Opening;
  refusal: Refusal | null;
  /** Null: the person went somewhere else, and the focus stays there. */
  onClose: (exit: FieldExit | null, change?: EditorChange) => void;
}
