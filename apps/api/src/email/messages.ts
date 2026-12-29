import { brand } from '@app/shared';

export interface Message {
  subject: string;
  /** Paragraphs, already in Portuguese. */
  lines: string[];
  /** Shown large, to copy. */
  code?: string;
  action?: { label: string; url: string };
}

const ignore = 'Se não foi você, ignore este e-mail: nada acontece sem o código.';

/** Text that somebody else wrote. The invisible joiner keeps mail programs from making a link of it. */
const quoted = (text: string) => text.replace(/\.(?=\S)/g, '.\u2060');

export const messages = {
  confirmEmail: (code: string): Message => ({
    subject: `${code} é o seu código do ${brand.name}`,
    lines: ['Use este código para confirmar o seu e-mail. Ele vale por 10 minutos.', ignore],
    code,
  }),
  accountExists: (loginUrl: string): Message => ({
    subject: `Você já tem conta no ${brand.name}`,
    lines: [
      'Alguém tentou criar uma conta com este e-mail, que já tem uma.',
      'Se foi você, entre normalmente. Se esqueceu a senha, use "Esqueceu a senha?" na tela de entrada.',
    ],
    action: { label: 'Entrar', url: loginUrl },
  }),
  resetPassword: (code: string): Message => ({
    subject: `${code} é o seu código para trocar a senha`,
    lines: [
      'Use este código para escolher uma senha nova. Ele vale por 10 minutos.',
      'Ninguém da nossa equipe pede este código. Não passe para ninguém.',
      ignore,
    ],
    code,
  }),
  invitation: (inviter: string, tenant: string, url: string): Message => ({
    subject: `Convite para ${quoted(tenant)} no ${brand.name}`,
    lines: [
      `${quoted(inviter)} convidou você para a organização ${quoted(tenant)}.`,
      'O convite vale por 7 dias e só funciona com este e-mail.',
    ],
    action: { label: 'Ver convite', url },
  }),
  securityNotice: (what: string, securityUrl: string): Message => ({
    subject: `Aviso de segurança do ${brand.name}`,
    lines: [
      what,
      'Se foi você, não precisa fazer nada. Se não foi, troque a senha agora e encerre as outras sessões.',
    ],
    action: { label: 'Rever a segurança da conta', url: securityUrl },
  }),
};

const escape = (text: string) =>
  text.replace(/[&<>"']/g, (character) => `&#${character.charCodeAt(0)};`);

export const toText = ({ lines, code, action }: Message): string =>
  [code, ...lines, action && `${action.label}: ${action.url}`, brand.name]
    .filter(Boolean)
    .join('\n\n');

export function toHtml({ lines, code, action }: Message): string {
  const paragraph = (text: string) => `<p style="margin:0 0 16px">${escape(text)}</p>`;
  return [
    '<!doctype html><html lang="pt-BR"><body style="margin:0;padding:32px 16px;background:#f7f7f7">',
    '<div style="max-width:480px;margin:auto;padding:32px;background:#fff;border-radius:12px;',
    'font:15px/1.5 Inter,Arial,sans-serif;color:#1a1a1a">',
    `<p style="margin:0 0 24px;font-weight:600">${escape(brand.name)}</p>`,
    code
      ? `<p style="margin:0 0 24px;font:600 32px/1 monospace;letter-spacing:6px">${escape(code)}</p>`
      : '',
    ...lines.map(paragraph),
    action
      ? `<p style="margin:24px 0 0"><a href="${escape(action.url)}" style="display:inline-block;padding:10px 16px;border-radius:8px;background:#1a1a1a;color:#fff;text-decoration:none">${escape(action.label)}</a></p>`
      : '',
    '</div></body></html>',
  ].join('');
}
