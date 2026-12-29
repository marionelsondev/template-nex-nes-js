import { beforeEach, expect, it } from 'vitest';
import { keepInvitationToken, takeInvitationToken } from './invitation-token';

beforeEach(() => {
  sessionStorage.clear();
  window.history.replaceState(null, '', '/invite');
});

it('takes the token out of the address at once and keeps it nowhere', () => {
  window.history.replaceState(null, '', '/invite?from=email#secret-token');
  expect(takeInvitationToken()).toBe('secret-token');
  expect(window.location.href).toMatch(/\/invite\?from=email$/);
  expect(sessionStorage).toHaveLength(0);
  expect(localStorage).toHaveLength(0);
  expect(takeInvitationToken()).toBeNull();
});

it('gives back once the token kept for the sign-in', () => {
  keepInvitationToken('secret-token');
  expect(takeInvitationToken()).toBe('secret-token');
  expect(takeInvitationToken()).toBeNull();
});

it('prefers a new link, and erases the token of the old one', () => {
  keepInvitationToken('old-token');
  window.history.replaceState(null, '', '/invite#new-token');
  expect(takeInvitationToken()).toBe('new-token');
  expect(sessionStorage).toHaveLength(0);
});
