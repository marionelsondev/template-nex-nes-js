import { useState } from 'react';
import type { FieldType } from '../types';
import { mainText, withMain } from '../values';
import { TextEditor } from './text-editor';
import type { EditorProps } from './types';

const single: Partial<Record<FieldType, FieldType>> = {
  emails: 'email',
  phones: 'phone',
};

/** The main e-mail or phone, as a simple text. The other ones stay as they are. */
export function MainReachEditor({ field, draft, onDraft, ...props }: EditorProps) {
  const [all] = useState(draft);
  const [text, setText] = useState(() => mainText(draft));
  return (
    <TextEditor
      {...props}
      field={{ ...field, type: single[field.type] ?? field.type }}
      draft={text}
      onDraft={(next) => {
        const typed = typeof next === 'string' ? next : '';
        setText(typed);
        onDraft(withMain(field.type, all, typed));
      }}
    />
  );
}
