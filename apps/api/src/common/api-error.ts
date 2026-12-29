import { HttpException } from '@nestjs/common';
import type { ApiErrorBody, ApiErrorCode } from '@app/shared';

const DEFAULTS: Readonly<Record<ApiErrorCode, readonly [status: number, message: string]>> = {
  validation_failed: [400, 'Confira os dados informados.'],
  unauthenticated: [401, 'Entre para continuar.'],
  invalid_credentials: [401, 'E-mail ou senha incorretos.'],
  invalid_code: [400, 'Código incorreto ou já usado.'],
  flow_expired: [400, 'O tempo desta etapa acabou. Comece de novo.'],
  password_breached: [
    400,
    'Esta senha aparece em vazamentos conhecidos de outros sites. Escolha outra.',
  ],
  too_many_requests: [429, 'Muitas tentativas. Aguarde um pouco e tente de novo.'],
  forbidden: [403, 'Você não tem permissão para fazer isso.'],
  cross_site_request: [403, 'Pedido recusado: ele não veio deste site.'],
  reauthentication_required: [403, 'Confirme que é você para continuar.'],
  mfa_required: [403, 'Esta organização exige a verificação em duas etapas.'],
  mfa_already_enabled: [409, 'A verificação em duas etapas já está ativa.'],
  tenant_required: [403, 'Escolha ou crie uma organização para continuar.'],
  not_found: [404, 'Não encontrado.'],
  conflict: [409, 'Os dados mudaram enquanto você trabalhava. Atualize e tente de novo.'],
  last_owner: [409, 'A organização precisa de pelo menos um proprietário.'],
  invitation_invalid: [404, 'Este convite não vale mais. Peça outro a quem convidou.'],
  invitation_email_mismatch: [403, 'Este convite foi enviado para outro e-mail.'],
  insufficient_scope: [403, 'O aplicativo não tem permissão para fazer isso.'],
  internal_error: [500, 'Algo deu errado do nosso lado. Tente de novo.'],
};

type Extras = Partial<Pick<ApiErrorBody, 'message' | 'fieldMessages' | 'retryAfter'>>;

export const errorBody = (code: ApiErrorCode, extras: Extras = {}, status?: number) => ({
  statusCode: status ?? DEFAULTS[code][0],
  code,
  message: DEFAULTS[code][1],
  ...extras,
});

/** The one error the services throw: the code decides the status and the message. */
export class ApiError extends HttpException {
  constructor(
    readonly code: ApiErrorCode,
    extras?: Extras,
  ) {
    super(errorBody(code, extras), DEFAULTS[code][0]);
  }
}
