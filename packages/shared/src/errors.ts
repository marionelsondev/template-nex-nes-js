import { z } from 'zod';

/** Stable codes: the screens and the integrations decide by them, never by the message. */
export const API_ERROR_CODES = [
  'validation_failed',
  'unauthenticated',
  'invalid_credentials',
  'invalid_code',
  'flow_expired',
  'password_breached',
  'too_many_requests',
  'forbidden',
  'cross_site_request',
  'reauthentication_required',
  'mfa_required',
  'mfa_already_enabled',
  'tenant_required',
  'not_found',
  'conflict',
  'last_owner',
  'invitation_invalid',
  'invitation_email_mismatch',
  'insufficient_scope',
  'internal_error',
] as const;
export type ApiErrorCode = (typeof API_ERROR_CODES)[number];

export const apiErrorSchema = z.object({
  statusCode: z.number().int(),
  code: z.enum(API_ERROR_CODES),
  /** In Portuguese, ready to be shown. */
  message: z.string(),
  /** What each field of the body needs, by its name. */
  fieldMessages: z.record(z.string(), z.string()).optional(),
  /** Seconds until it may be tried again (429). */
  retryAfter: z.number().int().optional(),
});
export type ApiErrorBody = z.infer<typeof apiErrorSchema>;
