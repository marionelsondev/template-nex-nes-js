'use client';

import { Funnel, FunnelPlus } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from '@/lib/utils';
import { ConditionPill } from './condition-pill';
import { FilterPicker } from './filter-picker';
import { isUnfinished, newRule, type Condition, type FilterRule } from './rules';

/**
 * The conditions on the screen: the ones that count (`rules`) and, in its place among them, the one
 * being written. Without a value it filters nothing and is told to nobody, and it leaves as soon as
 * the person does something else.
 */
export function useRules(saved: readonly FilterRule[], onChange: (rules: FilterRule[]) => void) {
  const [draft, setDraft] = useState<{ at: number; rule: FilterRule } | null>(null);
  /** What was just changed, until it comes back in `saved`: a pill never leaves the screen between. */
  const [sent, setSent] = useState<{ over: string; rules: FilterRule[] } | null>(null);
  const known = JSON.stringify(saved);
  if (sent && sent.over !== known) setSent(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const writing = useRef<HTMLDivElement>(null);
  const done = (sent?.over === known ? sent.rules : saved).filter((rule) => !isUnfinished(rule));
  const shown = draft ? done.toSpliced(draft.at, 0, draft.rule) : done;
  function change(rules: FilterRule[]) {
    if (JSON.stringify(rules) !== known) setSent({ over: known, rules });
    onChange(rules);
  }

  const isWriting = !!draft;
  useEffect(() => {
    if (!isWriting) return;
    // A press is over in the click: leaving before it would move what is being pressed.
    let pressing = false;
    const press = ({ type }: Event) => void (pressing = type === 'pointerdown');
    const leave = ({ target, type }: Event) => {
      if (type === 'focusin' && pressing) return;
      if (!(target instanceof Element) || writing.current?.contains(target)) return;
      // Its own menus are outside of it in the page.
      if (target.closest('[data-radix-popper-content-wrapper]')) return;
      setDraft(null);
    };
    document.addEventListener('pointerdown', press, true);
    document.addEventListener('pointerup', press, true);
    document.addEventListener('click', leave, true);
    document.addEventListener('focusin', leave);
    return () => {
      document.removeEventListener('pointerdown', press, true);
      document.removeEventListener('pointerup', press, true);
      document.removeEventListener('click', leave, true);
      document.removeEventListener('focusin', leave);
    };
  }, [isWriting]);

  /** What had the focus is gone. */
  const focusAdd = () => requestAnimationFrame(() => trigger.current?.focus());
  function edit(at: number, rule: FilterRule) {
    const others = shown.toSpliced(at, 1);
    const counted =
      !!draft && at !== draft.at ? others.filter((item) => item !== draft.rule) : others;
    const place = draft && draft.at < at ? at - 1 : at;
    if (!isUnfinished(rule)) {
      setDraft(null);
      change(counted.toSpliced(place, 0, rule));
      return;
    }
    setDraft({ at: place, rule });
    if (counted.length < done.length) change(counted);
  }
  return {
    shown,
    draft,
    /** The button that adds one, and the pill being written. */
    setTrigger: useCallback(
      (button: HTMLButtonElement | null) => void (trigger.current = button),
      [],
    ),
    setWriting: useCallback((pill: HTMLDivElement | null) => void (writing.current = pill), []),
    focusAdd,
    edit,
    add: (condition: Condition, value = '') => {
      const rule = { ...newRule(condition), ...(value && { value }) };
      if (isUnfinished(rule)) {
        setDraft({ at: done.length, rule });
        return;
      }
      setDraft(null);
      change([...done, rule]);
    },
    remove: (at: number) => {
      setDraft(null);
      if (at !== draft?.at) change(done.toSpliced(draft && draft.at < at ? at - 1 : at, 1));
      focusAdd();
    },
    /** Gives up on the one being written. */
    cancel: () => setDraft(null),
    clear: () => {
      setDraft(null);
      if (done.length) change([]);
      focusAdd();
    },
  };
}
type Rules = ReturnType<typeof useRules>;

interface RulesProps {
  rules: Rules;
  conditions: readonly Condition[];
}

export function RulePills({ rules, conditions }: RulesProps) {
  const { shown, draft, setWriting, edit, remove } = rules;
  return shown.map((rule, index) => (
    <ConditionPill
      key={`${index} ${rule.field}`}
      ref={index === draft?.at ? setWriting : undefined}
      condition={conditions.find(({ field }) => field === rule.field)}
      rule={rule}
      fresh={index === draft?.at}
      onChange={(next) => edit(index, next)}
      onRemove={() => remove(index)}
    />
  ));
}

/** Opens what the records can be filtered by. Without filters it takes the whole band. */
export function AddRule({
  rules,
  conditions,
  title,
  wide = false,
}: RulesProps & {
  /** "Filtrar projetos". */
  title: string;
  wide?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const label = wide ? title : 'Adicionar filtro';
  const chosen = useRef(false);
  const { setTrigger, add } = rules;
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          ref={setTrigger}
          type="button"
          aria-label={label}
          title={wide ? undefined : label}
          className={cn(
            'focus-visible:ring-ring outline-none focus-visible:ring-2 focus-visible:ring-inset [&_svg]:size-4',
            wide
              ? 'text-ink-soft [&_svg]:text-ink-tertiary flex h-10 min-w-40 flex-1 cursor-text! items-center gap-2 rounded-lg px-2.5 text-left text-[13px]'
              : 'text-ink-tertiary hover:bg-selection hover:text-ink data-[state=open]:text-ink grid size-6 shrink-0 place-items-center rounded-full',
          )}
        >
          {wide ? (
            <>
              <Funnel aria-hidden className="m-px size-3.5!" />
              {title}
            </>
          ) : (
            <FunnelPlus aria-hidden />
          )}
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        // Exactly over the band while there is nothing in it.
        sideOffset={wide ? -40 : 8}
        collisionPadding={8}
        aria-label={title}
        onOpenAutoFocus={() => (chosen.current = false)}
        onCloseAutoFocus={(event) => {
          // The value of the new condition is asked for: the focus is already there.
          if (chosen.current) event.preventDefault();
        }}
        className="bg-elevated text-ink shadow-panel w-[400px] rounded-lg border-0 p-0 text-[13px] duration-100 [&_[data-slot=command-input-wrapper]]:z-0"
      >
        <FilterPicker
          title={title}
          conditions={conditions}
          onChoose={(condition, value) => {
            chosen.current = !value && isUnfinished(newRule(condition));
            setOpen(false);
            add(condition, value);
          }}
        />
      </PopoverContent>
    </Popover>
  );
}

/** Conditions by themselves, out of the band of a list: each one in its pill, and one more. */
export function RuleList({
  title,
  conditions,
  rules: saved,
  onChange,
}: {
  title: string;
  conditions: readonly Condition[];
  rules: readonly FilterRule[];
  onChange: (rules: FilterRule[]) => void;
}) {
  const rules = useRules(saved, onChange);
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <RulePills rules={rules} conditions={conditions} />
      <AddRule rules={rules} conditions={conditions} title={title} />
    </div>
  );
}
