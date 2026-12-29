import { useState } from 'react';
import { Command, CommandEmpty, CommandItem, CommandList } from '@/components/ui/command';
import { matches } from '@/lib/matches';
import { optionStyle, SearchLine } from './list-parts';

let options: { value: string; label: string }[] | undefined;
/** "Real brasileiro (BRL)": the real first, and the others by name. */
function currencyOptions() {
  if (options) return options;
  const names = new Intl.DisplayNames('pt-BR', { type: 'currency' });
  options = Intl.supportedValuesOf('currency')
    .map((value) => {
      const name = names.of(value) ?? value;
      return { value, label: `${name.charAt(0).toUpperCase()}${name.slice(1)} (${value})` };
    })
    .sort(
      (one, other) =>
        Number(other.value === 'BRL') - Number(one.value === 'BRL') ||
        one.label.localeCompare(other.label, 'pt-BR'),
    );
  return options;
}

/** The currencies, in the place of the number while one is chosen. */
export function CurrencyChoice({
  current,
  onChoose,
}: {
  current: string;
  onChoose: (currency: string) => void;
}) {
  const [search, setSearch] = useState('');
  const label = 'Moeda';
  return (
    <Command shouldFilter={false} label={label} defaultValue={current} className="bg-transparent">
      <SearchLine
        problem={{}}
        value={search}
        onValueChange={setSearch}
        placeholder="Buscar moeda"
      />
      <CommandList className="max-h-[232px] p-[5px]">
        <CommandEmpty className="text-ink-tertiary text-small px-[5px] py-1.5">
          Nenhuma moeda encontrada
        </CommandEmpty>
        {currencyOptions()
          .filter((option) => matches(option.label, search))
          .map(({ value, label: name }) => (
            <CommandItem
              key={value}
              value={value}
              className={optionStyle}
              onSelect={() => onChoose(value)}
            >
              <span className="truncate">{name}</span>
            </CommandItem>
          ))}
      </CommandList>
    </Command>
  );
}
