'use client';

import { Funnel } from 'lucide-react';
import { FieldIcon } from '../fields';
import { MenuSearch } from '../fields/menu';
import type { Condition } from './rules';

/**
 * Where a filter starts. Enter on a text that no field has looks for it in the names, when the
 * fields have one of the key `name`.
 */
export function FilterPicker({
  title,
  conditions,
  onChoose,
}: {
  /** What is filtered: "Filtrar projetos". */
  title: string;
  conditions: readonly Condition[];
  /** `value` comes filled only when the text typed is the value. */
  onChoose: (condition: Condition, value?: string) => void;
}) {
  const byName = conditions.find(({ field }) => field === 'name');
  return (
    <div className="flex min-h-0 flex-col">
      <MenuSearch
        label={title}
        icon={Funnel}
        title="Filtrar por"
        options={conditions.map(({ field, label, type }) => ({
          key: field,
          label,
          icon: <FieldIcon type={type} />,
        }))}
        value={conditions[0]?.field}
        onChoose={(key) => {
          if (key.startsWith('text:')) onChoose(byName!, key.slice(5));
          else onChoose(conditions.find(({ field }) => field === key)!);
        }}
        extra={
          byName
            ? (text) => ({ key: `text:${text}`, label: `“${text}”`, path: 'Nome contém' })
            : undefined
        }
      />
    </div>
  );
}
