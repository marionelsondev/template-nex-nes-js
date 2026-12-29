import { me } from '@/mock/people';
import { contactName, type MockDraft, type MockMessage, type MockThread } from '@/mock/messages';

export type Folder = 'inbox' | 'sent' | 'drafts' | 'archived';

const inFolder: Record<Folder, (thread: MockThread) => boolean> = {
  inbox: ({ archived, messages }) => !archived && messages.some(({ from }) => from !== me.email),
  sent: ({ messages }) => messages.some(({ from }) => from === me.email),
  drafts: (thread) => isDrafting(thread),
  archived: ({ archived }) => archived,
};

/** An answer that was opened and left blank is not a draft. */
export const isDrafting = ({ draft, messages }: MockThread) =>
  !!draft && (!messages.length || !!draft.text.trim());

const lastOf = ({ messages, draft }: MockThread, folder: Folder) => {
  const last = messages.at(-1);
  return (folder === 'drafts' ? (draft ?? last) : (last ?? draft))!;
};

/** The conversations of a folder, the newest first, each with the day and the time it shows. */
export const threadsOf = (all: MockThread[], channel: MockThread['channel'], folder: Folder) =>
  all
    .filter((thread) => thread.channel === channel && inFolder[folder](thread))
    .map((thread) => {
      const { dayIn, time } = lastOf(thread, folder);
      return { thread, dayIn, time };
    })
    .sort((a, b) => b.dayIn - a.dayIn || b.time.localeCompare(a.time));
export type ThreadLine = ReturnType<typeof threadsOf>[number];

/** Everyone in the conversation but who is reading it. */
export function participants({ messages, draft }: MockThread): string[] {
  const all = messages.flatMap(({ from, to, cc }) => [from, ...to, ...cc]);
  const others = new Set(all.length ? all : [...(draft?.to ?? []), ...(draft?.cc ?? [])]);
  others.delete(me.email);
  return [...others];
}
export function participantNames(thread: MockThread): string {
  const names = participants(thread).map(contactName);
  if (names.length <= 3) return names.join(', ');
  return `${names.slice(0, 2).join(', ')} e mais ${names.length - 2}`;
}

export const dayGroup = (dayIn: number) => {
  if (dayIn >= 0) return 'Hoje';
  if (dayIn === -1) return 'Ontem';
  if (dayIn >= -7) return 'Últimos 7 dias';
  return dayIn >= -30 ? 'Últimos 30 dias' : 'Mais antigas';
};

export const rightNow = () => ({
  dayIn: 0,
  time: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
});

export const newDraft = (): MockDraft => ({
  to: [],
  cc: [],
  bcc: [],
  subject: '',
  text: '',
  ...rightNow(),
});

/** To who wrote it, or to everyone. An own message goes again to the same people. */
export function replyDraft(thread: MockThread, message: MockMessage, all: boolean): MockDraft {
  const mine = message.from === me.email;
  const others = [...message.to, ...message.cc].filter(
    (email) => email !== me.email && email !== message.from,
  );
  return {
    ...newDraft(),
    to: mine ? message.to : [message.from],
    cc: all && !mine ? others : [],
    subject: /^re:/i.test(thread.subject) ? thread.subject : `Re: ${thread.subject}`,
  };
}

/** Typed or pasted: commas, semicolons, spaces and line breaks separate the addresses. */
export const splitRecipients = (text: string) => text.split(/[,;\s]+/).filter(Boolean);
export const uniqueEmails = (values: string[]) => [
  ...new Set(values.map((value) => value.toLowerCase())),
];

/** What the API of a real product would answer: the browser does not decide what is valid. */
export function refusalOf({ to, cc, bcc }: MockDraft): string | null {
  const all = [...to, ...cc, ...bcc];
  if (!all.length) return 'Escreva pelo menos um destinatário.';
  const wrong = all.find((email) => !/^\S+@\S+\.\S+$/.test(email));
  return wrong ? `Confira o endereço ${wrong}.` : null;
}
