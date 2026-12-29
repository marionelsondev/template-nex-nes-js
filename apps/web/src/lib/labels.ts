import type { OAuthScope, Role } from '@app/shared/web';

const roleLabels: Record<Role, string> = {
  owner: 'Proprietário',
  admin: 'Administrador',
  member: 'Membro',
};

export const roleLabel = (role: Role) => roleLabels[role];

/** What an application may do, in the settings. The consent screen gets these texts from the API. */
export const scopeLabels: Record<OAuthScope, string> = {
  'profile:read': 'Ver o nome, o e-mail e a organização de quem autoriza',
  'members:read': 'Ver quem faz parte da organização',
  'items:read': 'Ver os itens da organização',
  'items:write': 'Criar, alterar e excluir itens da organização',
};

const providerFailed = 'Não foi possível concluir com o provedor. Tente de novo.';

/** `?error=` that the API puts in the address when it comes back from a provider. */
export function providerErrorText(code: string, { linking = false } = {}): string {
  if (code === 'account_exists')
    return linking
      ? 'Esta conta do provedor já está vinculada a uma conta daqui.'
      : 'Já existe uma conta com este e-mail. Entre com a senha e vincule o provedor em Configurações, Segurança.';
  if (code === 'provider_email_unverified')
    return 'O provedor não confirmou o seu e-mail. Entre de outra forma.';
  return providerFailed;
}
