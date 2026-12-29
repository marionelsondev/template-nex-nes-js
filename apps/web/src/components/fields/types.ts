import type { ReactNode } from 'react';
import type { DateLayout } from './dates';
import type { MarkIcon, Tone } from './tones';

/** Everything a value can be. The table, the cards and the pages draw and edit from here. */
export type FieldType =
  | 'text'
  | 'longText'
  | 'number'
  | 'percent'
  | 'money'
  | 'rating'
  | 'boolean'
  | 'date'
  | 'datetime'
  | 'time'
  | 'link'
  | 'email'
  | 'phone'
  | 'emails'
  | 'phones'
  | 'location'
  | 'choice'
  | 'choices'
  | 'record'
  | 'records';

/** A picture and a color, for what has no photo. */
export interface Appearance {
  icon: MarkIcon;
  color: Tone;
}

/** One of the options of a field. */
export interface RecordChoice {
  id: string;
  label: string;
  color?: Tone;
  /** With one, the option is drawn as this icon and a plain name, and not as a colored tag. */
  icon?: MarkIcon;
  /** The title it goes under in a filter. */
  group?: string;
  /** A small number beside the name, where there is room. */
  percent?: number;
  /** False: kept for the records that have it, but no longer offered. */
  isActive?: boolean;
}

/** Another record, or a person, inside a field. */
export interface RecordRef {
  /** Empty: it does not exist yet, and is created with this name. */
  id: string;
  name: string;
  /** A second line, where there is room. */
  detail?: string;
  /** Where it opens. */
  href?: string;
  /** Without it, the initial of the name. */
  appearance?: Appearance;
}

export interface EmailValue {
  email: string;
  label?: string;
  isPrimary: boolean;
}
export interface PhoneValue {
  value: string;
  label?: string;
  isPrimary: boolean;
  /** False: it is shown as wrong. */
  isValid?: boolean;
}
export interface MoneyValue {
  cents: number;
  currency: string;
}

/** What each type of field carries. Empty is null or left out, never an empty text or list. */
export interface FieldValues {
  text: string;
  longText: string;
  link: string;
  email: string;
  phone: string;
  location: string;
  /** HH:MM. */
  time: string;
  /** YYYY-MM-DD. */
  date: string;
  /** ISO 8601. */
  datetime: string;
  /** The id of the choice. */
  choice: string;
  choices: string[];
  number: number;
  percent: number;
  /** From 1 to 5. */
  rating: number;
  boolean: boolean;
  money: MoneyValue;
  record: RecordRef;
  records: RecordRef[];
  emails: EmailValue[];
  phones: PhoneValue[];
}
export type RecordValue = FieldValues[FieldType] | null;

/** What a search for records answers. */
export interface LookupAnswer {
  items: RecordRef[];
  /** How many there are, with the ones left out. */
  total?: number;
  /** A record with the name that was typed can be created. */
  canCreate?: boolean;
}
export type Lookup = (text: string, limit: number) => Promise<LookupAnswer>;

/** The calculations of a column. */
export type FieldSummary = 'sum' | 'average' | 'min' | 'max' | 'unique' | 'count';

/** What a filter can ask. */
export type FilterOperator =
  | 'equals'
  | 'notEquals'
  | 'in'
  | 'notIn'
  | 'contains'
  | 'notContains'
  | 'startsWith'
  | 'endsWith'
  | 'containsAny'
  | 'exists'
  | 'missing'
  | 'on'
  | 'after'
  | 'since'
  | 'before'
  | 'until'
  | 'between'
  | 'greater'
  | 'less';

/** A field of a record, as whoever uses these components describes it. */
export interface RecordField {
  key: string;
  label: string;
  type: FieldType;
  /** Left out: it can be changed. */
  editable?: boolean;
  /** Cannot be emptied. */
  required?: boolean;
  description?: string;
  /** Left out: a table can be ordered by it. */
  sortable?: boolean;
  /** The calculations offered at the foot of its column. Left out: the ones of its type. */
  summaries?: readonly FieldSummary[];
  /** What a filter offers for it. Left out: the ones of its type. Empty: no filter by it. */
  operators?: readonly FilterOperator[];
  /** Of a choice. */
  choices?: readonly RecordChoice[];
  /** Of money: the one of an amount that is only typed. Left out: BRL. */
  currency?: string;
  /** Of a date. */
  layout?: DateLayout;
  /** Of a link to records: how they are searched for. */
  lookup?: Lookup;
  /** Of a link to records: a plain name, or a pill. Left out: a pill. */
  look?: 'plain' | 'pill';
  /** Of a link to records: what is shown of one under the cursor, before it is chosen or opened. */
  preview?: (record: RecordRef) => ReactNode;
  /** Of a link to records: the title over the ones found. */
  foundTitle?: string;
  /** Draws a value that no type above does. The field is then only for reading. */
  render?: (row: RecordRow) => ReactNode;
}

/** A record as every table, card and page reads it. */
export interface RecordRow {
  id: string;
  name: string;
  /** Where it opens. */
  href?: string;
  values: Readonly<Record<string, RecordValue | undefined>>;
  /** Fields that cannot be changed in this record, whatever the field says. True: none can. */
  locked?: readonly string[] | true;
  /** Whose initial is beside the name. Left out: the one of the name itself. */
  picture?: string;
  /** Something small at the end of the name, as how many comments it has. */
  badge?: ReactNode;
  /** The colored dots beside its name, by the id of each highlight. */
  highlights?: readonly string[];
}

/** Where a field is drawn. It changes the size of the editor and what an empty value shows. */
export type FieldPlace = 'table' | 'card' | 'panel';

/** Draws a value. Never edits. */
export interface FieldValueProps {
  field: RecordField;
  value: RecordValue | undefined;
  place: FieldPlace;
}

/** Where the focus goes after the editor closes. Whoever draws the table or the panel moves it. */
export type FieldExit = 'stay' | 'next' | 'previous';

/** Keeps a value. It rejects with the reason, which is shown at the field. */
export type SaveField = (field: RecordField, value: unknown) => Promise<void>;

/** A value that opens its editor over itself with a click, Enter, or by typing. */
export interface FieldCellProps {
  field: RecordField;
  row: RecordRow;
  place: FieldPlace;
  /**
   * Receives what was typed or chosen, as it was: a text ("1.234,56", "25/02/2027"), the id of a
   * choice, a record, or a list of them. `readValue` turns it into the value of the field.
   */
  onSave: SaveField;
  onExit?: (to: FieldExit) => void;
  /**
   * For the button of the cell, when the arrows walk through the cells and only one of them is a
   * stop of the Tab key. With it, a locked cell can have the focus too.
   */
  trigger?: { tabIndex: number } & Record<`data-${string}`, string | number | undefined>;
}
