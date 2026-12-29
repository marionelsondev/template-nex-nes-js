'use client';

import {
  Archive,
  CalendarDays,
  Download,
  FolderKanban,
  Pencil,
  Plus,
  Tag,
  Trash2,
  UserRound,
} from 'lucide-react';
import { useState } from 'react';
import { inPlace, RecordBoard, totalOf } from '@/components/board';
import { FormattedText, TextEditor } from '@/components/editor';
import {
  AppearancePicker,
  ChoiceChip,
  ChoiceName,
  FieldCell,
  FieldIcon,
  FieldValue,
  readValue,
  RecordSummary,
  RelationName,
  RelationPill,
  Stars,
  ToneMark,
  type Appearance,
  type RecordField,
  type RecordRow,
} from '@/components/fields';
import {
  applyFilters,
  conditionsOf,
  FilterBar,
  FilterChip,
  FilterDatePicker,
  FilterMenu,
  FilterOptions,
  Pill,
  RuleList,
  type FilterRule,
} from '@/components/filters';
import {
  AddFieldMenu,
  EditedAction,
  FieldsMenu,
  groupRows,
  HighlightDots,
  moveRow,
  RecordTable,
  SelectionAction,
  SelectionBar,
  SortMenu,
  sortRows,
  summaryTexts,
  useReorder,
  useTableView,
  type ColumnTotal,
  type Highlight,
} from '@/components/table';
import { useToast } from '@/components/layout/toast-provider';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { fieldOf, fields, people, rows as start, stages, tableFields, tags } from './example';
import { Labeled, Sample, Section } from './parts';

const nothing = () => undefined;
const row = 'flex flex-wrap items-end gap-x-6 gap-y-4';
const stage = fieldOf('stage');
const highlights: Highlight[] = [
  { id: 'late', name: 'Entrega próxima', color: 'orange' },
  { id: 'big', name: 'Orçamento alto', color: 'purple' },
];

/** The rows of a sample, changed in memory. */
function useRows() {
  const [rows, setRows] = useState<readonly RecordRow[]>(start);
  const save = (row: RecordRow, field: RecordField, value: unknown) => {
    const next = readValue(field, value, row.values[field.key]);
    setRows((all) =>
      all.map((one) =>
        one.id !== row.id
          ? one
          : field.key === 'name'
            ? { ...one, name: next as string }
            : { ...one, values: { ...one.values, [field.key]: next } },
      ),
    );
    return Promise.resolve();
  };
  return { rows, setRows, save };
}
const newId = () => crypto.randomUUID();

function TableSample({ grouped = false }: { grouped?: boolean }) {
  const { rows, setRows, save } = useRows();
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const [rules, setRules] = useState<FilterRule[]>([]);
  const { view, change, columns, tableProps } = useTableView(fields, {
    visible: tableFields.map(({ key }) => key),
    summaries: { budget: 'sum' },
  });
  const group = grouped ? stage : null;
  const found = sortRows(applyFilters(rows, fields, rules), fields, view.sort);
  return (
    <div data-slot="sample-table" className="relative">
      <div className="@container flex flex-wrap items-center gap-1 pb-2">
        <SortMenu sort={view.sort} fields={fields} onChange={(sort) => change({ sort })} />
        <FieldsMenu fields={fields} columns={columns} onChange={(visible) => change({ visible })} />
      </div>
      <FilterBar
        title="Filtrar projetos"
        conditions={conditionsOf(fields, rows)}
        rules={rules}
        onChange={setRules}
      />
      <div className="flex max-h-[420px] min-h-0 flex-col">
        <RecordTable
          label={grouped ? 'Projetos por etapa' : 'Projetos'}
          icon={FolderKanban}
          words={{
            add: 'Adicionar projeto',
            name: 'Nome do projeto',
            empty: 'Nenhum projeto com esses filtros',
          }}
          {...tableProps}
          group={group}
          groups={groupRows(found, {
            group,
            columns,
            summaries: view.summaries,
            canCreate: true,
          })}
          summaryTexts={summaryTexts(found, columns, view.summaries)}
          highlights={highlights}
          selected={selected}
          onSelect={setSelected}
          onSave={save}
          {...(rules.length > 0 && { onClearFilters: () => setRules([]) })}
          onAdd={(name, id) => {
            setRows((all) => [
              ...all,
              { id: newId(), name, values: id ? { [stage.key]: id } : {} },
            ]);
            return Promise.resolve();
          }}
        />
      </div>
      <SelectionBar count={selected.size} onClear={() => setSelected(new Set())}>
        <SelectionAction
          icon={Trash2}
          label="Excluir"
          onClick={() => {
            setRows(rows.filter(({ id }) => !selected.has(id)));
            setSelected(new Set());
          }}
        />
      </SelectionBar>
    </div>
  );
}

function ReorderSample() {
  const [items, setItems] = useState(['Nome', 'Etapa', 'Entrega']);
  const { order, itemProps } = useReorder(items, (id, to) =>
    setItems(items.filter((one) => one !== id).toSpliced(to, 0, id)),
  );
  return (
    <ul className="flex gap-1">
      {order.map((item) => (
        <li
          key={item}
          {...itemProps(item)}
          className="border-line-normal rounded-md border px-2 py-1 data-dragging:opacity-40 cursor-grab"
        >
          {item}
        </li>
      ))}
    </ul>
  );
}

function TableTools() {
  const { view, change, columns } = useTableView(fields, {
    visible: tableFields.map(({ key }) => key),
  });
  const props = { fields, columns, onChange: (visible: string[]) => change({ visible }) };
  return (
    <>
      <Labeled label="SortMenu">
        <SortMenu sort={view.sort} fields={fields} onChange={(sort) => change({ sort })} />
      </Labeled>
      <Labeled label="FieldsMenu">
        <FieldsMenu {...props} />
      </Labeled>
      <Labeled label="AddFieldMenu">
        <AddFieldMenu {...props}>
          <Button variant="outline" size="icon" aria-label="Adicionar propriedade">
            <Plus aria-hidden="true" />
          </Button>
        </AddFieldMenu>
      </Labeled>
      <Labeled label="useReorder, arraste">
        <ReorderSample />
      </Labeled>
    </>
  );
}

export function RecordTableSection() {
  return (
    <Section
      id="registros"
      description="As linhas daqui ficam só na memória da página: edite, arraste colunas, marque linhas e filtre à vontade."
    >
      <Sample of="record-table" className="space-y-8 p-2">
        <TableSample />
        <TableSample grouped />
      </Sample>
      <Sample of="table-tools" className={row}>
        <TableTools />
      </Sample>
      <Sample of="selection-bar" className="space-y-2">
        <div className="relative h-20">
          <SelectionBar
            count={3}
            onClear={nothing}
            all={{ label: 'Selecionar todos', busy: false, onClick: nothing }}
          >
            <SelectionAction icon={UserRound} label="Trocar responsável" />
            <SelectionAction icon={Download} label="Exportar" text="Exportar" />
            <SelectionAction
              blocked
              icon={Archive}
              label="Arquivar"
              hint="Um deles já está arquivado"
            />
          </SelectionBar>
        </div>
        <div className="relative h-20">
          <SelectionBar count={3} onClear={nothing} onDone={nothing}>
            <EditedAction icon={Pencil} label="Editar" onRemove={nothing} onStep={nothing} />
            <EditedAction icon={Download} label="Exportar" onRemove={nothing} onStep={nothing} />
          </SelectionBar>
        </div>
      </Sample>
      <Sample of="highlight-dots" className="flex items-center gap-6">
        {(['table', 'card'] as const).map((place) => (
          <Labeled key={place} label={`place ${place}`}>
            <HighlightDots
              row={{ highlights: ['late', 'big'] }}
              highlights={highlights}
              place={place}
            />
          </Labeled>
        ))}
      </Sample>
    </Section>
  );
}

function BoardSample() {
  const toast = useToast();
  const { rows, setRows, save } = useRows();
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const [total, setTotal] = useState<ColumnTotal | null>(() => totalOf(fieldOf('budget'), null));
  const totalFields = [fieldOf('budget'), fieldOf('hours')];
  return (
    <div className="flex h-[440px] min-h-0 min-w-0">
      <RecordBoard
        label="Projetos por etapa"
        addLabel="Adicionar projeto"
        groups={groupRows(rows, { group: stage, canCreate: true, total, fields })}
        groupField={stage}
        fields={['owner', 'budget', 'due', 'tags'].map(fieldOf)}
        highlights={highlights}
        width={264}
        compact={false}
        moves={{ manual: true, group: true, sub: false }}
        selected={selected}
        total={total}
        totalFields={totalFields}
        onTotal={setTotal}
        onSelect={({ id }) => {
          const next = new Set(selected);
          if (!next.delete(id)) next.add(id);
          setSelected(next);
        }}
        onProblem={(message) => toast({ message, problem: true })}
        onSave={save}
        onAdd={(name, to) => {
          setRows((all) => [...all, inPlace({ id: newId(), name, values: {} }, to, stage, null)]);
          return Promise.resolve();
        }}
        onMove={(card, to, position) => {
          setRows((all) => moveRow(all, card.id, to, position, { group: stage }));
          return Promise.resolve();
        }}
      />
    </div>
  );
}

export function BoardSection() {
  return (
    <Section
      id="quadro"
      description="A mesma lista da tabela, separada por uma escolha. O cálculo no topo da coluna muda com um clique."
    >
      <Sample of="record-board" className="p-0">
        <BoardSample />
      </Sample>
    </Section>
  );
}

const startRules: FilterRule[] = [{ field: 'stage', op: 'in', value: 'doing' }];

function FilterBarSample() {
  const [rules, setRules] = useState(startRules);
  const found = applyFilters(start, fields, rules);
  return (
    <>
      <FilterBar
        title="Filtrar projetos"
        conditions={conditionsOf(fields, start)}
        rules={rules}
        onChange={setRules}
        save={{ label: 'Salvar', onSave: nothing }}
      />
      <ul className="p-4">
        {found.map(({ id, name }) => (
          <li key={id} className="py-1">
            {name}
          </li>
        ))}
        {!found.length && <li className="text-ink-muted">Nenhum projeto com esses filtros.</li>}
      </ul>
    </>
  );
}

function RuleListSample() {
  const [rules, setRules] = useState(startRules);
  return (
    <RuleList
      title="Regras do destaque"
      conditions={conditionsOf(fields, start)}
      rules={rules}
      onChange={setRules}
    />
  );
}

function FilterParts() {
  const [day, setDay] = useState('2027-01-15');
  const [chosen, setChosen] = useState('p1');
  const [open, setOpen] = useState(false);
  const person = people.find(({ id }) => id === chosen)!;
  return (
    <>
      <Labeled label="FilterMenu">
        <FilterMenu
          title="Filtrar"
          fields={[
            { key: 'owner', label: 'Responsável', icon: UserRound, count: 3 },
            { key: 'due', label: 'Entrega', icon: CalendarDays },
            { key: 'tags', label: 'Etiquetas', icon: Tag },
          ]}
        >
          {(_, close) => (
            <FilterOptions
              close={close}
              filter={{
                options: people.map(({ id, name }) => ({ value: id, label: name })),
                value: chosen,
                change: setChosen,
              }}
            />
          )}
        </FilterMenu>
      </Labeled>
      <Labeled label="FilterChip com FilterOptions">
        <FilterChip label="Responsável" onRemove={nothing}>
          <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger className="hover:bg-selection px-3 outline-none">
              Responsável: {person.name}
            </PopoverTrigger>
            <PopoverContent aria-label="Responsável" className="w-60 p-0">
              <FilterOptions
                close={() => setOpen(false)}
                filter={{
                  options: people.map(({ id, name }) => ({
                    value: id,
                    label: name,
                    avatar: { id, name },
                  })),
                  value: chosen,
                  change: setChosen,
                }}
              />
            </PopoverContent>
          </Popover>
        </FilterChip>
      </Labeled>
      <Labeled label="Pill com FilterDatePicker">
        <Pill label="Entrega" onRemove={nothing}>
          <div className="flex min-w-0 items-stretch">
            <FilterDatePicker label="Data de entrega" value={day} onChange={setDay} />
          </div>
        </Pill>
      </Labeled>
    </>
  );
}

export function FiltersSection() {
  return (
    <Section
      id="filtros"
      description="Cada filtro é uma frase: campo, condição e valor. Digite um texto que não é um campo para buscar nos nomes."
    >
      <Sample of="filter-bar" className="p-0">
        <FilterBarSample />
      </Sample>
      <Sample of="rule-list">
        <RuleListSample />
      </Sample>
      <Sample of="filter-parts" className={row}>
        <FilterParts />
      </Sample>
    </Section>
  );
}

function FieldPanel({
  title,
  startAt,
  locked,
}: {
  title: string;
  startAt: number;
  locked?: boolean;
}) {
  const { rows, save } = useRows();
  const row = locked ? { ...rows[startAt]!, locked: true as const } : rows[startAt]!;
  return (
    <div className="min-w-0">
      <p className="text-caption text-ink-muted px-2 pb-1">{title}</p>
      {fields.map((field) => (
        <div key={field.key} data-field={field.type} className="flex min-h-9 items-start px-2">
          <span className="text-ink-tertiary flex h-9 w-32 shrink-0 items-center gap-1.5 text-xs">
            <FieldIcon type={field.type} />
            <span className="truncate">{field.label}</span>
          </span>
          <span className="min-w-0 flex-1">
            <FieldCell
              field={field}
              row={row}
              place="panel"
              onSave={(changed, value) => save(row, changed, value)}
            />
          </span>
        </div>
      ))}
    </div>
  );
}

function StarsSample() {
  const [rating, setRating] = useState<number | null>(3);
  // `Stars` takes the focus when it is drawn, as an editor does: here nobody opened it.
  return <Stars clearable focusable={false} rating={rating} onRate={setRating} />;
}

function AppearanceSample() {
  const [value, setValue] = useState<Appearance>({ icon: 'rocket', color: 'indigo' });
  return (
    <>
      <Labeled label="padrão">
        <AppearancePicker name="Lançamento" value={value} onChange={setValue} />
      </Labeled>
      <Labeled label="large">
        <AppearancePicker large name="Lançamento, grande" value={value} onChange={setValue} />
      </Labeled>
      <Labeled label="ToneMark">
        <ToneMark appearance={value} />
      </Labeled>
    </>
  );
}

const shownTypes = ['stage', 'tags', 'budget', 'progress', 'due', 'owner', 'team', 'rating'];

export function ValuesSection() {
  const aurora = start[0]!;
  return (
    <Section
      id="valores"
      description="Um tipo de campo tem o mesmo desenho e o mesmo editor na tabela, no cartão e no painel."
    >
      <Sample of="field-cell" className="grid gap-x-8 gap-y-6 md:grid-cols-2 xl:grid-cols-3">
        <FieldPanel title="Preenchido" startAt={0} />
        <FieldPanel title="Quase vazio" startAt={3} />
        <FieldPanel locked title="Só leitura" startAt={0} />
      </Sample>
      <Sample of="field-value" className={row}>
        {shownTypes.map((key) => (
          <Labeled key={key} label={fieldOf(key).type} className="max-w-full">
            <span className="flex h-7">
              <FieldValue field={fieldOf(key)} value={aurora.values[key]} place="card" />
            </span>
          </Labeled>
        ))}
      </Sample>
      <Sample of="value-parts" className="space-y-5">
        <div className={row}>
          {tags.map((choice) => (
            <Labeled key={choice.id} label="ChoiceChip">
              <ChoiceChip choice={choice} />
            </Labeled>
          ))}
          <Labeled label="fora de uso">
            <ChoiceChip choice={{ ...tags[0]!, isActive: false }} />
          </Labeled>
          {stages.slice(1, 3).map((choice) => (
            <Labeled key={choice.id} label="ChoiceName">
              <ChoiceName percent choice={{ ...choice, percent: 50 }} />
            </Labeled>
          ))}
        </div>
        <div className={row}>
          <Labeled label="RelationName">
            <RelationName link={people[0]!} />
          </Labeled>
          <Labeled label="RelationName, big">
            <RelationName big link={people[1]!} />
          </Labeled>
          <Labeled label="RelationPill">
            <RelationPill link={people[2]!} />
          </Labeled>
          <Labeled label="RelationPill com aparência">
            <RelationPill
              link={{ id: 'g', name: 'Grupo Farol', appearance: { icon: 'flag', color: 'cyan' } }}
            />
          </Labeled>
        </div>
      </Sample>
      <div className="grid gap-6 lg:grid-cols-2">
        <Sample of="stars">
          <StarsSample />
        </Sample>
        <Sample of="appearance-picker" className={row}>
          <AppearanceSample />
        </Sample>
      </div>
      <Sample of="record-summary">
        <div className="max-w-80">
          <RecordSummary
            record={{ id: aurora.id, name: aurora.name, detail: 'Organização Exemplo' }}
            fields={tableFields.slice(1)}
            values={aurora.values}
          />
        </div>
      </Sample>
    </Section>
  );
}

const NOTE = `## Reunião de início

Combinamos o **escopo** e a _primeira entrega_ com [a equipe](/groups).

- [x] Definir a equipe
- [ ] Escolher a data de lançamento

1. Desenhar as telas
2. Revisar com a organização`;

const findMentions = (text: string) =>
  people
    .filter(({ name }) => name.toLowerCase().includes(text.toLowerCase()))
    .map(({ id, name, detail }) => ({ id, name, detail, href: '/records', group: 'Pessoas' }));

function EditorSample() {
  const [text, setText] = useState(NOTE);
  return (
    <TextEditor
      toolbar
      aria-label="Nota de exemplo"
      placeholder="Escreva uma nota"
      value={text}
      onChange={setText}
      mentions={findMentions}
      className="min-h-56"
    />
  );
}

function ReadSample() {
  const [text, setText] = useState(NOTE);
  return <FormattedText text={text} onChange={setText} />;
}

export function EditorSection() {
  return (
    <Section
      id="editor"
      description="O texto é escrito onde é lido. O que fica guardado é Markdown, e nunca HTML."
    >
      <div className="grid gap-6 lg:grid-cols-2">
        <Sample of="text-editor">
          <EditorSample />
        </Sample>
        <Sample of="formatted-text">
          <ReadSample />
        </Sample>
      </div>
    </Section>
  );
}
