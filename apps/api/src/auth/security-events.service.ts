import { Inject, Injectable } from '@nestjs/common';
import type { SecurityEventView } from '@app/shared';
import { deviceOf, type Visitor } from '../common/visitor.js';
import { APP_CONFIG, type AppConfig } from '../config/config.module.js';
import { AuthDatabase } from '../database/auth-database.js';
import { EmailService } from '../email/email.service.js';
import { messages } from '../email/messages.js';
import type { Prisma } from '../generated/prisma/client.js';

const LABELS = {
  account_created: 'Conta criada',
  signed_in: 'Entrou na conta',
  sign_in_failed: 'Tentativa de entrada com senha errada',
  second_factor_failed: 'Código de verificação errado',
  reauthenticated: 'Confirmou a identidade',
  signed_out: 'Saiu da conta',
  session_revoked: 'Encerrou uma sessão',
  other_sessions_revoked: 'Encerrou as outras sessões',
  password_changed: 'Senha alterada',
  password_reset: 'Senha redefinida por e-mail',
  mfa_enabled: 'Verificação em duas etapas ativada',
  mfa_disabled: 'Verificação em duas etapas desativada',
  recovery_code_used: 'Código de recuperação usado',
  recovery_codes_replaced: 'Códigos de recuperação trocados',
  identity_linked: 'Conta externa vinculada',
  identity_unlinked: 'Conta externa desvinculada',
  app_authorized: 'Aplicativo autorizado',
  app_revoked: 'Acesso de aplicativo removido',
  oauth_reuse_detected: 'Acesso de aplicativo encerrado por uso repetido de um token',
} as const;
export type SecurityEventType = keyof typeof LABELS;

/** The person also hears about these by e-mail: they are what somebody who took the account does. */
const NOTIFIED: ReadonlySet<SecurityEventType> = new Set([
  'password_changed',
  'password_reset',
  'mfa_enabled',
  'mfa_disabled',
  'recovery_code_used',
  'recovery_codes_replaced',
  'identity_linked',
  'identity_unlinked',
  'app_authorized',
  'oauth_reuse_detected',
]);

/** Said in the same e-mail, when the advice for every notice is not enough. */
const DETAILS: Partial<Record<SecurityEventType, string>> = {
  password_reset:
    'Todas as sessões e todos os aplicativos autorizados foram encerrados, e as contas externas foram desvinculadas.',
  identity_linked:
    'Se não foi você, remova a conta externa em Configurações: trocar a senha não a remove.',
};

/** Anybody who knows the e-mail can cause the first one, so they never take the place of the others. */
const FAILURES: SecurityEventType[] = ['sign_in_failed', 'second_factor_failed'];

/** Append only: the role of the API has no permission to change or delete what is here. */
@Injectable()
export class SecurityEvents {
  constructor(
    private readonly db: AuthDatabase,
    private readonly email: EmailService,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  async record(
    type: SecurityEventType,
    userId: string,
    visitor: Visitor | null,
    details: Record<string, string> = {},
  ): Promise<void> {
    await this.db.client.securityEvent.create({
      data: { type, userId, details, ip: visitor?.ip, userAgent: visitor?.userAgent },
    });
    if (!NOTIFIED.has(type)) return;
    const user = await this.db.client.user.findUnique({ where: { id: userId } });
    if (user)
      this.email.send(
        user.email,
        messages.securityNotice(
          [`${LABELS[type]} na sua conta.`, DETAILS[type]].filter(Boolean).join(' '),
          `${this.config.WEB_URL}/settings/security`,
        ),
      );
  }

  async list(userId: string): Promise<SecurityEventView[]> {
    const newest = (type: Prisma.StringFilter, take: number) =>
      this.db.client.securityEvent.findMany({
        where: { userId, type },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take,
      });
    const [events, failures] = await Promise.all([
      newest({ notIn: FAILURES }, 50),
      newest({ in: FAILURES }, 10),
    ]);
    const all = [...events, ...failures].sort(
      (one, other) => other.createdAt.getTime() - one.createdAt.getTime(),
    );
    return all.map((event) => ({
      id: event.id,
      type: event.type,
      label: LABELS[event.type as SecurityEventType] ?? event.type,
      device: deviceOf(event.userAgent),
      ip: event.ip,
      createdAt: event.createdAt.toISOString(),
    }));
  }
}
