import type {
  AuthOptions,
  AuthStep,
  ConsentBody,
  ConsentResult,
  ConsentView,
  ForgotPasswordBody,
  ReauthenticateBody,
  ResetPasswordBody,
  SignInBody,
  SignUpBody,
} from '@app/shared/web';
import type { QueryClient } from '@tanstack/react-query';
import { withReturn } from './access';
import { apiRequest } from './api-client';
import { navigateTo } from './browser';

const post = <T = void>(path: string, body?: unknown) =>
  apiRequest<T>(`/api/auth/${path}`, { method: 'POST', body });

export const authOptionsKey = ['auth-options'] as const;
export const fetchAuthOptions = () => apiRequest<AuthOptions>('/api/auth/options');

export const signUp = (body: SignUpBody) => post<AuthStep>('sign-up', body);
export const confirmSignUp = (code: string) => post<AuthStep>('sign-up/confirm', { code });
export const signIn = (body: SignInBody) => post<AuthStep>('sign-in', body);
export const confirmSecondFactor = (code: string) => post<AuthStep>('mfa', { code });
export const resendCode = () => post<AuthStep>('resend');
export const forgotPassword = (body: ForgotPasswordBody) => post<AuthStep>('password/forgot', body);
export const resetPassword = (body: ResetPasswordBody) => post<AuthStep>('password/reset', body);
export const reauthenticate = (body: ReauthenticateBody) => post('reauthenticate', body);
export const signOut = () => post('sign-out');

/** The address that takes the browser to a provider, and brings it back to `returnTo`. */
export const providerHref = (
  id: string,
  purpose: 'sign_in' | 'link' | 'reauthenticate',
  returnTo: string,
) => withReturn(`/api/auth/provider/${encodeURIComponent(id)}/start?purpose=${purpose}`, returnTo);

/**
 * Another person or another organization starts here: nothing of the previous one stays in memory,
 * because the cache is emptied and a new document is opened.
 */
export function startFresh(queryClient: QueryClient, path: string): void {
  queryClient.clear();
  navigateTo(path);
}

const consentPath = (request: string) => `/api/oauth/consent/${encodeURIComponent(request)}`;
export const fetchConsent = (request: string) => apiRequest<ConsentView>(consentPath(request));
export const decideConsent = (request: string, body: ConsentBody) =>
  apiRequest<ConsentResult>(consentPath(request), { method: 'POST', body });
