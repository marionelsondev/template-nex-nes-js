import { NameAvatar } from '@/components/base/name-avatar';
import { FieldIcon } from './field-icon';
import { FieldValue } from './field-value';
import type { RecordField, RecordRef, RecordRow } from './types';

const SHOWN = 6;

/** What a record is, in a few lines: its name and the first fields it has filled in. */
export function RecordSummary({
  record,
  fields,
  values,
}: {
  record: RecordRef;
  fields: readonly RecordField[];
  /** Undefined: still on their way. Only the name is shown, in the same height. */
  values: RecordRow['values'] | undefined;
}) {
  const filled = fields.filter(({ key }) => values?.[key] !== null && values?.[key] !== undefined);
  return (
    <>
      <div className="mb-3 flex items-center gap-3">
        <NameAvatar name={record.name} className="size-10 rounded-row text-base" />
        <div className="min-w-0">
          <p className="text-ink truncate font-medium">{record.name}</p>
          {record.detail && <p className="text-ink-tertiary truncate text-xs">{record.detail}</p>}
        </div>
      </div>
      {/* The names take what they need, up to more than half of the line. */}
      <dl className="grid min-h-32 grid-cols-[fit-content(60%)_minmax(0,1fr)] content-start gap-x-3">
        {filled.slice(0, SHOWN).map((field) => (
          <div
            key={field.key}
            className="col-span-2 grid h-8 grid-cols-subgrid items-center text-[13px]"
          >
            <dt className="text-ink-tertiary flex min-w-0 items-center gap-1.5 text-[12px]">
              <FieldIcon type={field.type} />
              <span className="truncate">{field.label}</span>
            </dt>
            <dd className="flex min-w-0">
              <FieldValue field={field} value={values?.[field.key]} place="card" />
            </dd>
          </div>
        ))}
      </dl>
    </>
  );
}
