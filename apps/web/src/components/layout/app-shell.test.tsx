import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AppShell } from '@/components/app-shell';
import { SIDEBAR_KEY } from '@/lib/sidebar';
import { me, renderInApp } from '@/test/render';
import { navigationState, routerMock } from '@/test/router';

const open = (pathname: string, person = me) => {
  navigationState.pathname = pathname;
  return renderInApp(<AppShell>Conteúdo</AppShell>, person);
};
const menu = () => screen.getByRole('navigation', { name: 'Navegação principal' });

afterEach(() => localStorage.clear());

describe('side menu', () => {
  it('has the screens in order, and marks the open one', () => {
    open('/records');
    const links = within(menu()).getAllByRole('link');
    expect(links.map((link) => link.getAttribute('href'))).toEqual([
      '/home',
      '/board',
      '/inbox',
      '/tasks',
      '/records',
      '/groups',
      '/insights',
      '/design-system',
      '/settings',
    ]);
    expect(links.filter((link) => link.hasAttribute('aria-current'))).toEqual([
      within(menu()).getByRole('link', { name: 'Registros' }),
    ]);
  });

  it('keeps in the browser that it was collapsed', async () => {
    open('/home');
    await userEvent.click(screen.getByRole('button', { name: 'Recolher o menu' }));
    expect(localStorage.getItem(SIDEBAR_KEY)).toBe('collapsed');
    expect(screen.getByRole('button', { expanded: false, name: /menu|barra/ })).toBeInTheDocument();
  });
});

describe('settings', () => {
  it('have a menu of their own, with one screen marked', () => {
    open('/settings/members');
    const settings = screen.getByRole('navigation', { name: 'Configurações' });
    const current = within(settings)
      .getAllByRole('link')
      .filter((link) => link.hasAttribute('aria-current'));
    expect(current).toEqual([within(settings).getByRole('link', { name: 'Usuários' })]);
    expect(screen.getByRole('link', { name: 'Voltar ao app' })).toHaveAttribute('href', '/home');
  });

  it('only show what the API says this person may open', () => {
    open('/settings', {
      ...me,
      permissions: {
        canManageTenant: false,
        canManageMembers: false,
        canManageApps: false,
        assignableRoles: [],
      },
    });
    expect(screen.getByRole('link', { name: 'Perfil' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Aplicativos' })).not.toBeInTheDocument();
  });
});

describe('search', () => {
  it('opens with Ctrl+K, finds without accents and opens with Enter', async () => {
    const user = userEvent.setup();
    open('/home');
    await user.keyboard('{Control>}k{/Control}');
    await user.type(await screen.findByRole('combobox'), 'fabio');
    expect(screen.getByRole('option', { selected: true })).toHaveTextContent('Fábio Exemplo');
    await user.keyboard('{Enter}');
    expect(routerMock.push).toHaveBeenCalledWith('/records?open=r6');
  });
});

describe('account menu', () => {
  it('shows the organizations and changes to another one', async () => {
    const user = userEvent.setup();
    const send = vi.fn<typeof fetch>(() => Promise.resolve(Response.json({}, { status: 500 })));
    vi.stubGlobal('fetch', send);
    open('/home');
    await user.click(screen.getByRole('button', { name: 'Menu da conta' }));
    expect(screen.getByRole('menuitemradio', { name: 'Organização Exemplo' })).toBeChecked();
    expect(screen.getByRole('menuitem', { name: 'Sair' })).toBeInTheDocument();
    await user.click(screen.getByRole('menuitemradio', { name: 'Outra Organização' }));
    expect(send).toHaveBeenCalledWith(
      '/api/tenants/tenant-2/activate',
      expect.objectContaining({ method: 'POST' }),
    );
    expect(await screen.findByRole('alert')).toBeInTheDocument();
  });

  it('offers the sign-in in the demonstration', async () => {
    open('/tasks', { ...me, demo: true });
    await userEvent.click(screen.getByRole('button', { name: 'Menu da conta' }));
    expect(screen.getByRole('menuitem', { name: 'Entrar' })).toHaveAttribute(
      'href',
      '/login?returnTo=%2Ftasks',
    );
    expect(screen.queryByRole('menuitem', { name: 'Sair' })).not.toBeInTheDocument();
  });
});
