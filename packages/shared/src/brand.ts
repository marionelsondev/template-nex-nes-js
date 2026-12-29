/**
 * The name of the product. It is the only place to change it: screens, e-mails, the authenticator
 * app and the OAuth metadata read it from here (`pnpm run setup --name "Meu Produto"` writes it).
 */
export const brand = {
  name: 'Template',
  /** Said on the screens while this is still the template, and not a product. */
  description: 'Modelo reutilizável com NestJS, Next.js, multi-tenant e OAuth 2.0',
} as const;
