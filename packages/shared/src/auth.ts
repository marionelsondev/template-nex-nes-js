import { z } from 'zod';
import { EMAIL_CODE_LENGTH, PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH } from './vocabulary.js';

const email = z
  .string({ error: 'Informe o e-mail.' })
  .trim()
  .toLowerCase()
  .max(254, 'E-mail longo demais.')
  .pipe(z.email('Informe um e-mail válido.'));

/** Unicode is normalized: the same password typed on two keyboards has to give the same bytes. */
const newPassword = z
  .string({ error: 'Informe a senha.' })
  .transform((value) => value.normalize('NFKC'))
  .pipe(
    z
      .string()
      .min(PASSWORD_MIN_LENGTH, `Use pelo menos ${PASSWORD_MIN_LENGTH} caracteres.`)
      .max(PASSWORD_MAX_LENGTH, `Use no máximo ${PASSWORD_MAX_LENGTH} caracteres.`),
  );

/**
 * A password that already exists: only the size is limited, so the hash never gets a huge input. The
 * size is the one after normalizing, as in `newPassword`, or some passwords could never be typed again.
 */
const typedPassword = z
  .string({ error: 'Informe a senha.' })
  .transform((value) => value.normalize('NFKC'))
  .pipe(z.string().min(1, 'Informe a senha.').max(PASSWORD_MAX_LENGTH, 'Senha longa demais.'));

const personName = z
  .string({ error: 'Informe o nome.' })
  .trim()
  .min(1, 'Informe o nome.')
  .max(120, 'Nome longo demais.')
  // A name goes inside e-mails: no control characters and nothing that becomes a link.
  .refine((value) => !/[\p{Cc}<>]|:\/\//u.test(value), 'O nome tem caracteres não permitidos.');

const emailCode = z
  .string({ error: 'Informe o código.' })
  .trim()
  .regex(new RegExp(`^\\d{${EMAIL_CODE_LENGTH}}$`), `O código tem ${EMAIL_CODE_LENGTH} números.`);

/** Six digits of the authenticator app, or a recovery code. */
const secondFactorCode = z
  .string({ error: 'Informe o código.' })
  .trim()
  .min(6, 'Informe o código.')
  .max(32, 'Código longo demais.');

export const signUpBodySchema = z.strictObject({ name: personName, email, password: newPassword });
export const confirmCodeBodySchema = z.strictObject({ code: emailCode });
export const signInBodySchema = z.strictObject({ email, password: typedPassword });
export const mfaBodySchema = z.strictObject({ code: secondFactorCode });
export const forgotPasswordBodySchema = z.strictObject({ email });
export const resetPasswordBodySchema = z.strictObject({ code: emailCode, password: newPassword });
export const reauthenticateBodySchema = z.union([
  z.strictObject({ password: typedPassword }),
  z.strictObject({ code: secondFactorCode }),
]);
export const changePasswordBodySchema = z.strictObject({ password: newPassword });
export const updateProfileBodySchema = z.strictObject({ name: personName });

export type SignUpBody = z.infer<typeof signUpBodySchema>;
export type ConfirmCodeBody = z.infer<typeof confirmCodeBodySchema>;
export type SignInBody = z.infer<typeof signInBodySchema>;
export type MfaBody = z.infer<typeof mfaBodySchema>;
export type ForgotPasswordBody = z.infer<typeof forgotPasswordBodySchema>;
export type ResetPasswordBody = z.infer<typeof resetPasswordBodySchema>;
export type ReauthenticateBody = z.infer<typeof reauthenticateBodySchema>;
export type ChangePasswordBody = z.infer<typeof changePasswordBodySchema>;
export type UpdateProfileBody = z.infer<typeof updateProfileBodySchema>;

/** `GET /api/auth/options`: the providers configured in this installation. */
export interface AuthOptions {
  providers: { id: string; name: string }[];
}

/** What the screen does after each step of a sign-in, sign-up or password reset. */
export interface AuthStep {
  next: 'confirm_email' | 'mfa' | 'signed_in' | 'reset_code' | 'sign_in';
  /** Seconds until another code may be asked for (`confirm_email` and `reset_code`). */
  resendAfter?: number;
}

export interface SessionView {
  id: string;
  current: boolean;
  /** Such as "Chrome no Windows". */
  device: string;
  ip: string | null;
  createdAt: string;
  lastSeenAt: string;
}

/** `GET /api/me/security`. */
export interface SecurityView {
  hasPassword: boolean;
  mfa: { enabled: boolean; recoveryCodesLeft: number };
  identities: { id: string; provider: string; email: string | null; createdAt: string }[];
}

/** `POST /api/me/mfa/totp`: shown once, and only valid after `confirm`. */
export interface TotpEnrollment {
  secret: string;
  uri: string;
  /** SVG of the QR code as a `data:` address, to use in an `<img>`. */
  qr: string;
}
export interface RecoveryCodes {
  recoveryCodes: string[];
}

export interface SecurityEventView {
  id: string;
  type: string;
  /** In Portuguese, such as "Entrou na conta". */
  label: string;
  device: string;
  ip: string | null;
  createdAt: string;
}
