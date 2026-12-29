'use client';

import {
  Archive,
  ChevronDown,
  Copy as CopyIcon,
  Download,
  Inbox,
  Info,
  Loader2,
  Mail,
  Pencil,
  Phone,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { useId, useState, type ComponentProps } from 'react';
import { onlineManager } from '@tanstack/react-query';
import { DateField } from '@/components/base/date-field';
import { DatePickerPanel } from '@/components/base/date-picker-panel';
import { EmptyState } from '@/components/base/empty-state';
import { FieldInfo, FieldLabel, RequiredMark } from '@/components/base/field-label';
import { Notice } from '@/components/base/notice';
import { OptionSelect } from '@/components/base/option-select';
import { StateBadge } from '@/components/base/state-badge';
import { Toast } from '@/components/base/toast';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { Combobox, dateLabel, Month, ToneMark } from '@/components/fields';
import { OfflineNotice } from '@/components/layout/offline-notice';
import { ThemePicker } from '@/components/layout/theme-picker';
import { useToast } from '@/components/layout/toast-provider';
import { LayoutSwitch, type Layout } from '@/components/table';
import { CheckBox } from '@/components/table/check-box';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { asDate, isoOf } from '@/lib/calendar-date';
import { groupName } from '@/mock/groups';
import { records } from '@/mock/records';
import { Copy } from './copy';
import { DAY, stages, tags } from './example';
import { Labeled, Part, Sample, Section } from './parts';

const nothing = () => undefined;

type ButtonProps = ComponentProps<typeof Button>;
const variants: [NonNullable<ButtonProps['variant']>, string][] = [
  ['default', 'Principal'],
  ['success', 'Confirmação'],
  ['outline', 'Contorno'],
  ['secondary', 'Secundário'],
  ['ghost', 'Discreto'],
  ['destructive', 'Destrutivo'],
  ['destructive-solid', 'Excluir'],
  ['link', 'Link'],
];
const sizes: NonNullable<ButtonProps['size']>[] = ['xs', 'sm', 'default', 'lg'];
const iconSizes: NonNullable<ButtonProps['size']>[] = ['icon-xs', 'icon-sm', 'icon', 'icon-lg'];
const badges: [NonNullable<ComponentProps<typeof Badge>['variant']>, string][] = [
  ['default', 'Principal'],
  ['secondary', 'Secundário'],
  ['outline', 'Contorno'],
  ['ghost', 'Discreto'],
  ['destructive', 'Destrutivo'],
  ['link', 'Link'],
];
const states = ['overdue', 'today', 'future', 'noTask', 'won', 'lost', 'error'] as const;
const row = 'flex flex-wrap items-end gap-x-5 gap-y-4';

export function ButtonsSection() {
  return (
    <Section id="botoes" description="O botão cheio é a ação da tela. Os nomes são verbos curtos.">
      <Sample of="button" className="space-y-6">
        <div className={row}>
          {variants.map(([variant, label]) => (
            <Labeled key={variant} label={variant}>
              <Button variant={variant}>{label}</Button>
            </Labeled>
          ))}
        </div>
        <div className={row}>
          {sizes.map((size) => (
            <Labeled key={size} label={size}>
              <Button size={size}>
                <Plus aria-hidden="true" />
                Adicionar
              </Button>
            </Labeled>
          ))}
          {iconSizes.map((size) => (
            <Labeled key={size} label={size}>
              <Button size={size} variant="outline" aria-label={`Editar, tamanho ${size}`}>
                <Pencil aria-hidden="true" />
              </Button>
            </Labeled>
          ))}
        </div>
        <div className={row}>
          <Labeled label="com menu">
            <Button variant="outline">
              Exportar
              <ChevronDown aria-hidden="true" />
            </Button>
          </Labeled>
          <Labeled label="trabalhando (aria-busy)">
            <Button aria-busy disabled>
              <Loader2 aria-hidden="true" className="motion-safe:animate-spin" />
              Salvando
            </Button>
          </Labeled>
          <Labeled label="disabled">
            <Button disabled>Salvar</Button>
          </Labeled>
          <Labeled label="disabled, contorno">
            <Button disabled variant="outline">
              Cancelar
            </Button>
          </Labeled>
          <Labeled label="aria-invalid">
            <Button aria-invalid variant="outline">
              Escolher arquivo
            </Button>
          </Labeled>
        </div>
      </Sample>
      <Sample of="badge" className={row}>
        {badges.map(([variant, label]) => (
          <Labeled key={variant} label={variant}>
            <Badge variant={variant}>{label}</Badge>
          </Labeled>
        ))}
        <Labeled label="com ícone">
          <Badge variant="secondary">
            <Mail aria-hidden="true" />3
          </Badge>
        </Labeled>
      </Sample>
      <Sample of="state-badge" className={row}>
        {states.map((state) => (
          <Labeled key={state} label={state}>
            <StateBadge state={state} />
          </Labeled>
        ))}
        <Labeled label="com outro texto">
          <StateBadge state="overdue" label="3 dias de atraso" />
        </Labeled>
      </Sample>
    </Section>
  );
}

const formGrid = 'grid gap-5 sm:grid-cols-2 lg:grid-cols-3';

export function FieldsSection() {
  const id = useId();
  return (
    <Section
      id="campos"
      description="O rótulo fica em cima e o erro embaixo, com o texto que a API devolveu. O campo com erro leva aria-invalid."
    >
      <Sample of="input" className={formGrid}>
        <div className="space-y-1.5">
          <FieldLabel htmlFor={`${id}-empty`}>Vazio</FieldLabel>
          <Input id={`${id}-empty`} placeholder="Nome do projeto" />
        </div>
        <div className="space-y-1.5">
          <FieldLabel htmlFor={`${id}-full`}>Preenchido</FieldLabel>
          <Input id={`${id}-full`} defaultValue="Projeto Aurora" />
        </div>
        <div className="space-y-1.5">
          <FieldLabel htmlFor={`${id}-wrong`}>Com erro</FieldLabel>
          <Input
            id={`${id}-wrong`}
            defaultValue="pessoa@"
            aria-invalid
            aria-describedby={`${id}-error`}
          />
          <p id={`${id}-error`} className="text-state-error text-caption">
            Informe um e-mail completo.
          </p>
        </div>
        <div className="space-y-1.5">
          <FieldLabel htmlFor={`${id}-off`}>Desabilitado</FieldLabel>
          <Input id={`${id}-off`} disabled defaultValue="Só leitura" />
        </div>
        <div className="space-y-1.5">
          <FieldLabel htmlFor={`${id}-password`}>Senha</FieldLabel>
          <Input
            id={`${id}-password`}
            type="password"
            autoComplete="off"
            defaultValue="exemplo123"
          />
        </div>
        <div className="space-y-1.5">
          <FieldLabel htmlFor={`${id}-file`}>Arquivo</FieldLabel>
          <Input id={`${id}-file`} type="file" />
        </div>
      </Sample>
      <Sample of="field-label" className={row}>
        <Labeled label="simples">
          <FieldLabel>Nome</FieldLabel>
        </Labeled>
        <Labeled label="required">
          <FieldLabel required>Nome</FieldLabel>
        </Labeled>
        <Labeled label="info">
          <FieldLabel info="Aparece no topo de cada página.">Nome</FieldLabel>
        </Labeled>
        <Labeled label="RequiredMark">
          <RequiredMark />
        </Labeled>
        <Labeled label="FieldInfo">
          <FieldInfo text="A ajuda de um campo." />
        </Labeled>
      </Sample>
    </Section>
  );
}

const cities = [
  { value: '', label: 'Todas as cidades' },
  { value: 'sp', label: 'São Paulo' },
  { value: 'santos', label: 'Santos' },
  { value: 'go', label: 'Goiânia' },
  { value: 'fln', label: 'Florianópolis' },
  { value: 'bh', label: 'Belo Horizonte' },
  { value: 'rec', label: 'Recife', disabled: true },
];
const channels = [
  { value: 'email', label: 'E-mail', icon: Mail, description: 'Chega na caixa de entrada' },
  { value: 'phone', label: 'Telefone', icon: Phone, description: 'Uma ligação no horário marcado' },
];
const stageOptions = stages.map(({ id, label, icon, color }) => ({
  value: id,
  label,
  icon: <ToneMark appearance={{ icon: icon!, color: color! }} />,
}));
const tagOptions = tags.map(({ id, label }, index) => ({
  value: id,
  label,
  badge: String(index + 2),
}));

function Comboboxes() {
  const [stage, setStage] = useState<string | null>('doing');
  const [city, setCity] = useState<string | null>(null);
  const [chosen, setChosen] = useState<string[]>(['site', 'app']);
  return (
    <>
      <Labeled label="simples, com ícone">
        <Combobox label="Etapa" options={stageOptions} value={stage} onChange={setStage} />
      </Labeled>
      <Labeled label="com busca (searchLabel)">
        <Combobox
          label="Cidade"
          options={cities.filter(({ value }) => value)}
          searchLabel="Buscar cidade"
          placeholder="Escolher cidade"
          value={city}
          onChange={setCity}
        />
      </Labeled>
      <Labeled label="múltipla escolha (multiple)">
        <Combobox
          multiple
          label="Etiquetas"
          options={tagOptions}
          searchLabel="Buscar etiqueta"
          value={chosen}
          onChange={setChosen}
        />
      </Labeled>
      <Labeled label="disabled">
        <Combobox
          disabled
          label="Etapa bloqueada"
          options={stageOptions}
          value="done"
          onChange={nothing}
        />
      </Labeled>
    </>
  );
}

function OptionSelects() {
  const [city, setCity] = useState('sp');
  const [found, setFound] = useState('');
  const [channel, setChannel] = useState('email');
  return (
    <>
      <Labeled label="simples">
        <OptionSelect
          aria-label="Cidade"
          className="w-full"
          options={cities}
          value={city}
          onValueChange={setCity}
        />
      </Labeled>
      <Labeled label="com busca (searchable)">
        <OptionSelect
          searchable
          aria-label="Cidade, com busca"
          className="w-full"
          options={cities}
          value={found}
          onValueChange={setFound}
        />
      </Labeled>
      <Labeled label="com ícone e descrição">
        <OptionSelect
          aria-label="Canal"
          className="w-full"
          options={channels}
          value={channel}
          onValueChange={setChannel}
        />
      </Labeled>
      <Labeled label="size sm">
        <OptionSelect
          aria-label="Cidade, pequeno"
          size="sm"
          className="w-full"
          options={cities}
          value={city}
          onValueChange={setCity}
        />
      </Labeled>
      <Labeled label="aria-invalid, sem escolha">
        <OptionSelect
          aria-label="Cidade, com erro"
          aria-invalid
          placeholder="Escolha uma cidade"
          className="w-full"
          options={cities}
          value="?"
          onValueChange={nothing}
        />
      </Labeled>
      <Labeled label="disabled">
        <OptionSelect
          disabled
          aria-label="Cidade, desabilitado"
          className="w-full"
          options={cities}
          value="go"
          onValueChange={nothing}
        />
      </Labeled>
    </>
  );
}

function CheckBoxes() {
  const [chosen, setChosen] = useState<string[]>(['Projeto Aurora']);
  return (
    <ul className="w-fit">
      {['Projeto Aurora', 'Projeto Bússola', 'Projeto Colina'].map((name) => (
        <li key={name} className="flex h-9 items-center">
          <CheckBox
            focusable
            label={`Selecionar ${name}`}
            checked={chosen.includes(name)}
            onToggle={() =>
              setChosen(
                chosen.includes(name) ? chosen.filter((one) => one !== name) : [...chosen, name],
              )
            }
          />
          <span className="flex-1">{name}</span>
        </li>
      ))}
    </ul>
  );
}

const radioClass = 'accent-ink size-4 shrink-0';

/** There is no component for it: it is the control of the browser, in the color of the text. */
function Radios() {
  const name = useId();
  const [chosen, setChosen] = useState('Só leitura');
  return (
    <>
      <fieldset className="flex flex-wrap gap-x-6 gap-y-2">
        <legend className="sr-only">Permissão</legend>
        {['Só leitura', 'Leitura e escrita', 'Sem acesso'].map((label) => (
          <label key={label} className="flex min-h-7.5 items-center gap-2 has-disabled:opacity-50">
            <input
              type="radio"
              name={name}
              checked={chosen === label}
              disabled={label === 'Sem acesso'}
              onChange={() => setChosen(label)}
              className={radioClass}
            />
            {label}
          </label>
        ))}
      </fieldset>
      <Copy text={radioClass} className="text-caption text-ink-muted mt-2 font-mono">
        {radioClass}
      </Copy>
    </>
  );
}

function LayoutSample() {
  const [layout, setLayout] = useState<Layout>('grid');
  return <LayoutSwitch value={layout} onChange={setLayout} />;
}

export function ChoicesSection() {
  const id = useId();
  return (
    <Section
      id="escolhas"
      description="Até quatro opções ficam à vista. Mais do que isso vai para uma lista, com busca se ela puder crescer."
    >
      <Sample of="option-select" className={formGrid}>
        <OptionSelects />
      </Sample>
      <Sample of="combobox" className={formGrid}>
        <Comboboxes />
      </Sample>
      <Sample of="select">
        <Select defaultValue="b">
          <SelectTrigger aria-label="Exemplo montado" className="w-52">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="a">Primeira opção</SelectItem>
            <SelectItem value="b">Segunda opção</SelectItem>
            <SelectItem value="c" disabled>
              Opção indisponível
            </SelectItem>
          </SelectContent>
        </Select>
      </Sample>
      <Sample of="check-box">
        <CheckBoxes />
      </Sample>
      <Part
        title="Escolha única"
        note="Poucas opções que precisam ser lidas antes de escolher. É o controle do navegador, na cor do texto."
      >
        <div className="bg-surface-subtle rounded-xl p-1">
          <div className="bg-card rounded-lg p-4">
            <Radios />
          </div>
        </div>
      </Part>
      <Sample of="switch" className={row}>
        {(
          [
            ['ligado', { defaultChecked: true }],
            ['desligado', {}],
            ['ligado, disabled', { defaultChecked: true, disabled: true }],
            ['desligado, disabled', { disabled: true }],
          ] as const
        ).map(([label, props], index) => (
          <div key={label} className="flex items-center gap-2">
            <Switch id={`${id}-${index}`} {...props} />
            <label htmlFor={`${id}-${index}`}>{label}</label>
          </div>
        ))}
      </Sample>
      <div className="grid gap-6 lg:grid-cols-2">
        <Sample of="theme-picker">
          <div className="max-w-60">
            <ThemePicker collapsed={false} />
          </div>
        </Sample>
        <Sample of="layout-switch">
          <div className="max-w-60">
            <LayoutSample />
          </div>
        </Sample>
      </div>
    </Section>
  );
}

function DateFields() {
  const id = useId();
  const [day, setDay] = useState(DAY);
  const [empty, setEmpty] = useState('');
  const [wrong, setWrong] = useState('31/02');
  return (
    <div className={formGrid}>
      <div className="space-y-1.5">
        <FieldLabel htmlFor={`${id}-day`}>Entrega</FieldLabel>
        <DateField id={`${id}-day`} value={day} onChange={setDay} />
      </div>
      <div className="space-y-1.5">
        <FieldLabel htmlFor={`${id}-empty`}>Sem data</FieldLabel>
        <DateField id={`${id}-empty`} value={empty} onChange={setEmpty} />
      </div>
      <div className="space-y-1.5">
        <FieldLabel htmlFor={`${id}-wrong`}>Com erro</FieldLabel>
        <DateField id={`${id}-wrong`} aria-invalid value={wrong} onChange={setWrong} />
      </div>
      <div className="space-y-1.5">
        <FieldLabel htmlFor={`${id}-off`}>Desabilitado</FieldLabel>
        <DateField id={`${id}-off`} disabled value={DAY} onChange={nothing} />
      </div>
    </div>
  );
}

function CalendarSample() {
  const [day, setDay] = useState(DAY);
  return (
    <div className="border-line w-fit max-w-full overflow-x-auto rounded-md border shadow-lg">
      <Calendar
        mode="single"
        today={asDate('2027-01-12')}
        defaultMonth={asDate(DAY)}
        disabled={{ after: asDate('2027-01-28') }}
        selected={asDate(day)}
        onSelect={(_, chosen) => setDay(isoOf(chosen))}
      />
    </div>
  );
}

function PanelSample() {
  const [day, setDay] = useState<string | null>(DAY);
  const [open, setOpen] = useState(false);
  const choose = (next: string | null) => {
    setDay(next);
    setOpen(false);
  };
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="outline">{day ? dateLabel(day) : 'Escolher data'}</Button>
      </PopoverTrigger>
      <PopoverContent
        aria-label="Entrega"
        className="w-[min(440px,calc(100vw-16px))] overflow-hidden p-0"
      >
        <DatePickerPanel
          clearable
          inputLabel="Digite uma data"
          value={day}
          choose={choose}
          shortcuts={[
            ['Hoje', 0],
            ['Amanhã', 1],
            ['Em uma semana', 7],
          ].map(([label, days]) => (
            <button
              key={label}
              type="button"
              className="hover:bg-active focus-visible:ring-ring mx-1 h-7.5 shrink-0 rounded-md px-2 text-left outline-none focus-visible:ring-2"
              onClick={() => {
                const date = new Date();
                date.setDate(date.getDate() + Number(days));
                choose(isoOf(date));
              }}
            >
              {label}
            </button>
          ))}
        />
      </PopoverContent>
    </Popover>
  );
}

function MonthSample() {
  const [day, setDay] = useState(DAY);
  return (
    <div className="max-w-64">
      <Month day={day} today={asDate('2027-01-12')} onPick={setDay} />
    </div>
  );
}

export function DatesSection() {
  return (
    <Section
      id="datas"
      description="Datas são escritas como dia, mês e ano. O calendário abre só quando ajuda."
    >
      <Sample of="date-field">
        <DateFields />
      </Sample>
      <div className="grid gap-6 lg:grid-cols-2">
        <Sample of="calendar">
          <CalendarSample />
        </Sample>
        <Sample of="month">
          <MonthSample />
        </Sample>
      </div>
      <Sample of="date-picker-panel">
        <PanelSample />
      </Sample>
    </Section>
  );
}

function ToastButtons() {
  const toast = useToast();
  return (
    <div className="flex flex-wrap gap-2">
      <Button variant="outline" onClick={() => toast({ message: 'Projeto salvo.' })}>
        Confirmação
      </Button>
      <Button
        variant="outline"
        onClick={() => toast({ message: 'Projeto arquivado.', undo: nothing })}
      >
        Com desfazer
      </Button>
      <Button
        variant="outline"
        onClick={() =>
          toast({ message: 'Projeto criado.', actionLabel: 'Abrir', actionHref: '/board' })
        }
      >
        Com link
      </Button>
      <Button
        variant="outline"
        onClick={() => toast({ message: 'Não foi possível salvar.', problem: true })}
      >
        Problema
      </Button>
    </div>
  );
}

function OfflineSample() {
  const [off, setOff] = useState(false);
  return (
    <>
      <Button
        variant="outline"
        disabled={off}
        onClick={() => {
          setOff(true);
          onlineManager.setOnline(false);
          setTimeout(() => {
            onlineManager.setOnline(true);
            setOff(false);
          }, 4000);
        }}
      >
        Simular quatro segundos sem rede
      </Button>
      <OfflineNotice />
    </>
  );
}

export function NoticesSection() {
  return (
    <Section
      id="avisos"
      description="Primeiro o que aconteceu, depois o que fazer. Erros dizem o motivo em uma frase simples."
    >
      <Sample of="notice" className="space-y-3">
        <Notice tone="info" title="Convites pendentes" actionLabel="Ver convites">
          Duas pessoas ainda não aceitaram o convite.
        </Notice>
        <Notice tone="warning" actionLabel="Definir data">
          Este projeto está sem data de entrega.
        </Notice>
        <Notice tone="error" actionLabel="Tentar de novo">
          Não foi possível salvar a alteração.
        </Notice>
        <Notice>Um aviso sem botão.</Notice>
      </Sample>
      <Sample of="alert" className="space-y-3">
        <Alert>
          <Info aria-hidden="true" />
          <AlertTitle>Sua organização pede dois fatores</AlertTitle>
          <AlertDescription>Ative a verificação em Segurança.</AlertDescription>
        </Alert>
        <Alert variant="destructive">
          <Info aria-hidden="true" />
          <AlertTitle>O convite venceu</AlertTitle>
          <AlertDescription>Peça outro a quem convidou você.</AlertDescription>
        </Alert>
      </Sample>
      <Sample of="toast">
        {/* Transformed, so that the fixed position of the notices is counted from here. */}
        <div className="relative h-40 transform-gpu">
          <Toast message="Projeto salvo." duration={0} />
          <Toast
            message="Projeto arquivado."
            actionLabel="Desfazer"
            onAction={nothing}
            duration={0}
          />
        </div>
      </Sample>
      <Sample of="toast-provider">
        <ToastButtons />
      </Sample>
      <Sample of="empty-state" className="grid p-0 sm:grid-cols-2">
        <EmptyState
          headingLevel={3}
          icon={Inbox}
          title="Nenhum projeto ainda"
          action={<Button>Criar projeto</Button>}
        >
          Os projetos da organização aparecem aqui.
        </EmptyState>
        <EmptyState headingLevel={3} icon={Search} title="Nada encontrado">
          Tente outra palavra ou limpe os filtros.
        </EmptyState>
      </Sample>
      <div className="grid gap-6 lg:grid-cols-2">
        <Sample of="skeleton">
          <div className="flex max-w-sm items-center gap-3">
            <Skeleton className="size-10 rounded-full" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-3 w-2/3" />
              <Skeleton className="h-3 w-1/2" />
            </div>
          </div>
        </Sample>
        <Sample of="offline-notice">
          <OfflineSample />
        </Sample>
      </div>
    </Section>
  );
}

function DialogSample() {
  const id = useId();
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline">Abrir janela</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Novo projeto</DialogTitle>
          <DialogDescription>Informe o nome do projeto.</DialogDescription>
        </DialogHeader>
        <div className="space-y-1.5 px-6 py-3">
          <FieldLabel htmlFor={id} required>
            Nome
          </FieldLabel>
          <Input id={id} autoComplete="off" />
        </div>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="outline">Cancelar</Button>
          </DialogClose>
          <DialogClose asChild>
            <Button>Criar</Button>
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function ConfirmSample() {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)}>
        Excluir projeto
      </Button>
      <ConfirmDialog
        open={open}
        destructive
        title="Excluir o Projeto Aurora?"
        description="As tarefas dele também saem. Não dá para desfazer."
        confirmLabel="Excluir"
        onConfirm={close}
        onCancel={close}
      />
    </>
  );
}

export function DialogsSection() {
  return (
    <Section
      id="janelas"
      description="Uma janela por vez, com um título que diz a tarefa e o botão que a termina."
    >
      <div className="grid gap-6 lg:grid-cols-2">
        <Sample of="dialog">
          <DialogSample />
        </Sample>
        <Sample of="alert-dialog" className="flex flex-wrap gap-2">
          {(['default', 'sm'] as const).map((size) => (
            <AlertDialog key={size}>
              <AlertDialogTrigger asChild>
                <Button variant="outline">
                  {size === 'sm' ? 'Confirmação pequena' : 'Confirmação'}
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent size={size}>
                <AlertDialogHeader>
                  <AlertDialogTitle>Arquivar o projeto?</AlertDialogTitle>
                  <AlertDialogDescription>
                    Ele sai do quadro e pode voltar depois.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancelar</AlertDialogCancel>
                  <AlertDialogAction>Arquivar</AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          ))}
        </Sample>
        <Sample of="confirm-dialog">
          <ConfirmSample />
        </Sample>
        <Sample of="return-focus">
          <p className="text-body text-ink-muted">
            Não desenha nada. Abra uma das janelas com o teclado e feche com Esc: o foco volta para
            o botão, ou para o vizinho se ele tiver saído da tela.
          </p>
        </Sample>
      </div>
    </Section>
  );
}

function MenuSample() {
  const [columns, setColumns] = useState(true);
  const [order, setOrder] = useState('name');
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline">
          Opções
          <ChevronDown aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-60">
        <DropdownMenuLabel>Projeto Aurora</DropdownMenuLabel>
        <DropdownMenuItem>
          <Pencil aria-hidden="true" />
          Editar
        </DropdownMenuItem>
        <DropdownMenuItem disabled>
          <Archive aria-hidden="true" />
          Arquivar
        </DropdownMenuItem>
        <DropdownMenuSub>
          <DropdownMenuSubTrigger>
            <Download aria-hidden="true" />
            Exportar
          </DropdownMenuSubTrigger>
          <DropdownMenuSubContent>
            <DropdownMenuItem>Planilha</DropdownMenuItem>
            <DropdownMenuItem>Documento</DropdownMenuItem>
          </DropdownMenuSubContent>
        </DropdownMenuSub>
        <DropdownMenuSeparator />
        <DropdownMenuCheckboxItem checked={columns} onCheckedChange={setColumns}>
          Mostrar etiquetas
        </DropdownMenuCheckboxItem>
        <DropdownMenuSeparator />
        <DropdownMenuRadioGroup value={order} onValueChange={setOrder}>
          <DropdownMenuRadioItem value="name">Ordenar por nome</DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="date">Ordenar por data</DropdownMenuRadioItem>
        </DropdownMenuRadioGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive">
          <Trash2 aria-hidden="true" />
          Excluir
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

const commandItem =
  'data-[selected=true]:bg-selection flex min-h-7.5 cursor-pointer items-center gap-2 rounded-lg px-2.5';

export function MenusSection() {
  return (
    <Section
      id="menus"
      description="O que abre preso a um botão. Esc fecha e devolve o foco. Em tela estreita sobem da base da tela."
    >
      <div className="grid gap-6 lg:grid-cols-2">
        <Sample of="dropdown-menu">
          <MenuSample />
        </Sample>
        <Sample of="popover">
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="outline">Detalhes</Button>
            </PopoverTrigger>
            <PopoverContent aria-label="Detalhes" className="space-y-1">
              <p className="font-medium">Projeto Aurora</p>
              <p className="text-ink-muted">
                Entrega em 15 de janeiro, com três pessoas na equipe.
              </p>
            </PopoverContent>
          </Popover>
        </Sample>
        <Sample of="tooltip" className="flex flex-wrap gap-2">
          <TooltipProvider>
            {(['top', 'bottom', 'right'] as const).map((side) => (
              <Tooltip key={side}>
                <TooltipTrigger asChild>
                  <Button variant="outline" size="icon" aria-label="Copiar endereço">
                    <CopyIcon aria-hidden="true" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent side={side}>Copiar endereço</TooltipContent>
              </Tooltip>
            ))}
          </TooltipProvider>
        </Sample>
        <Sample of="command" className="p-0">
          {/* `Command` scrolls the page to its chosen item when drawn: none is, until an arrow or the mouse. */}
          <Command
            className="border-line h-56 rounded-lg border"
            label="Buscar projeto ou pessoa"
            defaultValue="-"
          >
            <CommandInput placeholder="Buscar" />
            <CommandList>
              <CommandEmpty>Nada encontrado.</CommandEmpty>
              {[
                ['Projetos', ['Projeto Aurora', 'Projeto Bússola']],
                ['Pessoas', ['Pessoa Exemplo', 'Bruno Modelo']],
              ].map(([group, items]) => (
                <CommandGroup key={group as string}>
                  {(items as string[]).map((item) => (
                    <CommandItem key={item} value={item} className={commandItem}>
                      {item}
                      <span className="text-ink-tertiary ml-auto text-xs">{group}</span>
                    </CommandItem>
                  ))}
                </CommandGroup>
              ))}
            </CommandList>
          </Command>
        </Sample>
      </div>
    </Section>
  );
}

const status = {
  active: { state: 'today', label: 'Ativo' },
  waiting: { state: 'noTask', label: 'Aguardando' },
  inactive: { state: 'future', label: 'Inativo' },
} as const;

export function TableSection() {
  return (
    <Section
      id="tabela"
      description="Números à direita, textos à esquerda. Em tela estreita ela rola para o lado."
    >
      <Sample of="table" className="p-0">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Nome</TableHead>
              <TableHead>E-mail</TableHead>
              <TableHead>Grupo</TableHead>
              <TableHead>Situação</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {records.slice(0, 5).map(({ id, name, email, groupId, status: is }, index) => (
              <TableRow key={id} data-state={index === 1 ? 'selected' : undefined}>
                <TableCell className="font-title">{name}</TableCell>
                <TableCell>{email}</TableCell>
                <TableCell>{groupName(groupId)}</TableCell>
                <TableCell>
                  <StateBadge {...status[is]} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Sample>
    </Section>
  );
}
