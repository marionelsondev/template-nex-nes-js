import { z } from 'zod';

/** An empty line of the `.env` is the same as a missing one. */
const optional = z
  .string()
  .trim()
  .optional()
  .transform((value) => value || undefined);

const secretKey = (name: string) =>
  z
    .string({ error: `${name} ausente.` })
    .trim()
    .regex(/^[\w-]+$/, `${name}: use base64url.`)
    .transform((value) => Buffer.from(value, 'base64url'))
    .refine((key) => key.length === 32, `${name}: são necessários exatamente 32 bytes.`);

const flag = (byDefault: boolean) =>
  z
    .enum(['0', '1'])
    .default(byDefault ? '1' : '0')
    .transform((value) => value === '1');

const databaseUrl = z.string().regex(/^postgres(ql)?:\/\//, 'Informe um endereço postgresql://.');

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    API_PORT: z.coerce.number().int().min(1).max(65535).default(3401),
    LOG_LEVEL: z
      .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
      .default('info'),
    /** Only the origin: cookies, redirects and OAuth addresses are built from it. */
    WEB_URL: z.url({ protocol: /^https?$/ }).transform((value) => new URL(value).origin),
    DATABASE_URL: databaseUrl,
    DATABASE_URL_AUTH: databaseUrl,
    AUTH_PEPPER: secretKey('AUTH_PEPPER'),
    AUTH_ENCRYPTION_KEYS: z
      .string({ error: 'AUTH_ENCRYPTION_KEYS ausente.' })
      .transform((value) => value.split(','))
      .pipe(z.array(secretKey('AUTH_ENCRYPTION_KEYS')).min(1)),
    TRUSTED_PROXY_HOPS: z.coerce.number().int().min(0).max(5).default(1),
    AUTH_BREACHED_PASSWORDS: flag(true),
    GOOGLE_CLIENT_ID: optional,
    GOOGLE_CLIENT_SECRET: optional,
    OIDC_NAME: optional,
    OIDC_ISSUER: optional,
    OIDC_CLIENT_ID: optional,
    OIDC_CLIENT_SECRET: optional,
    SMTP_URL: optional,
    EMAIL_FROM: optional,
    /** Development and tests: also writes each message, as a JSON line, in this file. */
    EMAIL_OUTBOX_FILE: optional,
  })
  .superRefine((env, context) => {
    const refuse = (path: string, message: string) =>
      context.addIssue({ code: 'custom', path: [path], message });
    if (Boolean(env.GOOGLE_CLIENT_ID) !== Boolean(env.GOOGLE_CLIENT_SECRET))
      refuse('GOOGLE_CLIENT_ID', 'Informe também GOOGLE_CLIENT_SECRET (ou nenhum dos dois).');
    const oidc = [env.OIDC_ISSUER, env.OIDC_CLIENT_ID, env.OIDC_CLIENT_SECRET];
    if (oidc.some(Boolean) && !oidc.every(Boolean))
      refuse('OIDC_ISSUER', 'Informe OIDC_ISSUER, OIDC_CLIENT_ID e OIDC_CLIENT_SECRET juntos.');
    if (env.DATABASE_URL === env.DATABASE_URL_AUTH)
      refuse('DATABASE_URL_AUTH', 'Precisa usar um papel diferente do de DATABASE_URL.');
    if (env.NODE_ENV !== 'production') return;
    if (!env.WEB_URL.startsWith('https://')) refuse('WEB_URL', 'Em produção precisa ser https.');
    if (env.OIDC_ISSUER && !env.OIDC_ISSUER.startsWith('https://'))
      refuse('OIDC_ISSUER', 'Em produção precisa ser https.');
    if (!env.SMTP_URL) refuse('SMTP_URL', 'Obrigatório em produção: os códigos vão por e-mail.');
    if (!env.EMAIL_FROM) refuse('EMAIL_FROM', 'Obrigatório em produção.');
    if (env.EMAIL_OUTBOX_FILE) refuse('EMAIL_OUTBOX_FILE', 'Não pode existir em produção.');
  });

export type AppConfig = z.output<typeof envSchema>;

export class InvalidEnvironmentError extends Error {}

/** Lists everything that is wrong at once, never the values. */
export function parseConfig(source: NodeJS.ProcessEnv): AppConfig {
  const result = envSchema.safeParse(source);
  if (result.success) return result.data;
  const problems = result.error.issues.map((issue) => {
    const name = issue.path.join('.');
    return `  - ${name}: ${issue.message}`;
  });
  throw new InvalidEnvironmentError(
    `Configuração inválida (veja .env.example):\n${problems.join('\n')}`,
  );
}
