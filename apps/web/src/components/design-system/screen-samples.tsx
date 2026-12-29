'use client';

import { ChartColumn } from 'lucide-react';
import { useState } from 'react';
import { useToast } from '@/components/layout/toast-provider';
import { HomeAgenda } from '@/components/screens/home/home-agenda';
import { threadsOf } from '@/components/screens/inbox/mail';
import { MailList } from '@/components/screens/inbox/mail-list';
import { MailMessages } from '@/components/screens/inbox/mail-messages';
import { MailRecipients } from '@/components/screens/inbox/mail-recipients';
import { CancellationsBlock } from '@/components/screens/insights/cancellations-block';
import { DeliveriesBlock } from '@/components/screens/insights/deliveries-block';
import { FunnelBlock } from '@/components/screens/insights/funnel-block';
import { BlockEmpty, InsightsBlock } from '@/components/screens/insights/insights-block';
import { InsightsFilterBar } from '@/components/screens/insights/insights-filters';
import { MetricBlocks } from '@/components/screens/insights/metric-blocks';
import { OriginsBlock } from '@/components/screens/insights/origins-block';
import { StageTimesBlock } from '@/components/screens/insights/stage-times-block';
import { DensitySwitch } from '@/components/screens/list/view-menu';
import { Section as FoldedPart } from '@/components/screens/list/section';
import {
  OwnerPicker,
  PriorityPicker,
  SchedulePicker,
  TypePicker,
  type TaskSchedule,
} from '@/components/screens/tasks/task-controls';
import {
  PriorityIcon,
  priorityNames,
  TaskTypeGlyph,
  typeNames,
} from '@/components/screens/tasks/task-looks';
import { TaskRow } from '@/components/screens/tasks/task-row';
import { useStable } from '@/lib/use-stable';
import { readInsights, type InsightsFilters } from '@/mock/insights';
import { threadMemory } from '@/mock/messages';
import { tasks as startTasks, type MockTask, type TaskPriority, type TaskType } from '@/mock/tasks';
import { DAY } from './example';
import { Labeled, Sample, Section } from './parts';

const nothing = () => undefined;
const row = 'flex flex-wrap items-end gap-x-6 gap-y-4';
const everything: InsightsFilters = { period: 'last_90_days', from: '', to: '', ownerId: null };
const insights = readInsights(everything, DAY);

function InsightsFilterSample() {
  const [filters, setFilters] = useState(everything);
  return (
    <InsightsFilterBar
      filters={filters}
      shown={readInsights(filters, DAY).period}
      today={DAY}
      onChange={(next) => setFilters((now) => ({ ...now, ...next }))}
    />
  );
}

export function ChartsSection() {
  return (
    <Section
      id="graficos"
      description="As cores dos gráficos são as mesmas do tema. Todo gráfico tem um título, os valores escritos e um estado vazio."
    >
      <Sample of="insights-filters">
        <InsightsFilterSample />
      </Sample>
      <Sample of="metric-blocks" className="overflow-hidden p-0">
        <div className="bg-line grid gap-px sm:grid-cols-2">
          <MetricBlocks data={insights} />
        </div>
      </Sample>
      <Sample of="deliveries-block" className="p-0">
        <DeliveriesBlock deliveries={insights.deliveries} />
      </Sample>
      <div className="grid gap-6 lg:grid-cols-2">
        <Sample of="funnel-block" className="p-0">
          <FunnelBlock steps={insights.funnel} />
        </Sample>
        <Sample of="cancellations-block" className="p-0">
          <CancellationsBlock data={insights.cancellations} />
        </Sample>
        <Sample of="origins-block" className="p-0">
          <OriginsBlock origins={insights.origins} />
        </Sample>
        <Sample of="insights-block" className="p-0">
          <InsightsBlock icon={ChartColumn} title="Um bloco sem dados">
            <BlockEmpty>Nenhuma entrega no período.</BlockEmpty>
          </InsightsBlock>
        </Sample>
      </div>
      <Sample of="stage-times-block" className="overflow-hidden p-0">
        <StageTimesBlock data={insights.stageTimes} />
      </Sample>
    </Section>
  );
}

function TaskRows() {
  const toast = useToast();
  const [tasks, setTasks] = useState<readonly MockTask[]>(() => startTasks.slice(0, 5));
  const actions = useStable({
    open: ({ title }: MockTask) => toast({ message: title }),
    toggle: ({ id }: MockTask) =>
      setTasks((all) => all.map((task) => (task.id === id ? { ...task, done: !task.done } : task))),
  });
  return (
    <ul>
      {tasks.map((task) => (
        <TaskRow key={task.id} owner task={task} when={task.time} actions={actions} />
      ))}
    </ul>
  );
}

function TaskPickers() {
  const [owner, setOwner] = useState('u1');
  const [priority, setPriority] = useState<TaskPriority>('high');
  const [type, setType] = useState<TaskType | null>('meeting');
  const [schedule, setSchedule] = useState<TaskSchedule>({ date: DAY, time: '10:30' });
  return (
    <>
      <Labeled label="OwnerPicker">
        <OwnerPicker value={owner} change={setOwner} />
      </Labeled>
      <Labeled label="PriorityPicker">
        <PriorityPicker value={priority} change={setPriority} />
      </Labeled>
      <Labeled label="TypePicker">
        <TypePicker value={type} change={setType} />
      </Labeled>
      <Labeled label="SchedulePicker">
        <SchedulePicker value={schedule} today={DAY} change={setSchedule} />
      </Labeled>
    </>
  );
}

const useLines = () => threadsOf(threadMemory.use(), 'email', 'inbox').slice(0, 4);

function MailSample() {
  const lines = useLines();
  const [checked, setChecked] = useState<ReadonlySet<string>>(new Set());
  const [open, setOpen] = useState<string | null>(null);
  return (
    <div className="@container">
      <MailList
        lines={lines}
        folder="inbox"
        today={DAY}
        selectedId={open}
        checked={checked}
        onCheck={(id, value) => {
          const next = new Set(checked);
          if (value) next.add(id);
          else next.delete(id);
          setChecked(next);
        }}
        onOpen={setOpen}
        onArchive={nothing}
        onRead={nothing}
      />
    </div>
  );
}

function MessagesSample() {
  const messages = useLines()[0]?.thread.messages ?? [];
  return <MailMessages messages={messages} today={DAY} onReply={nothing} />;
}

function RecipientsSample() {
  const [value, setValue] = useState({ emails: ['pessoa@example.com'], pending: '' });
  return (
    <MailRecipients
      label="Para"
      {...value}
      onChange={(emails, pending) => setValue({ emails, pending })}
    />
  );
}

function DensitySample() {
  const [compact, setCompact] = useState(false);
  return <DensitySwitch compact={compact} onChange={setCompact} />;
}

export function ScreenPartsSection() {
  return (
    <Section
      id="telas"
      description="As peças das telas de exemplo: tarefas, calendário e mensagens. Use como ponto de partida para as suas."
    >
      <Sample of="task-row" className="p-2">
        <TaskRows />
      </Sample>
      <Sample of="task-controls" className={row}>
        <TaskPickers />
      </Sample>
      <Sample of="task-looks" className={row}>
        {(Object.keys(priorityNames) as TaskPriority[]).map((priority) => (
          <Labeled key={priority} label={priorityNames[priority]}>
            <PriorityIcon priority={priority} />
          </Labeled>
        ))}
        {(Object.keys(typeNames) as TaskType[]).map((type) => (
          <Labeled key={type} label={typeNames[type]}>
            <TaskTypeGlyph type={type} />
          </Labeled>
        ))}
      </Sample>
      <Sample of="home-agenda" className="bg-background flex h-[560px] max-lg:h-auto">
        <HomeAgenda today={DAY} onClose={nothing} />
      </Sample>
      <Sample of="mail-list" className="p-2">
        <MailSample />
      </Sample>
      <Sample of="mail-messages" className="py-0">
        <MessagesSample />
      </Sample>
      <Sample of="mail-recipients" className="p-0 pb-4">
        <RecipientsSample />
      </Sample>
      <div className="grid gap-6 lg:grid-cols-2">
        <Sample of="folded-part">
          <FoldedPart title="Detalhes" count={2}>
            <p className="text-ink-muted px-2">O título abre e recolhe esta parte.</p>
          </FoldedPart>
        </Sample>
        <Sample of="density-switch">
          <DensitySample />
        </Sample>
      </div>
    </Section>
  );
}
