import { lightPalette, palette } from '@app/ui-tokens';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it, vi } from 'vitest';
import { Providers } from '@/components/providers';
import { THEME_KEY, themeScript } from '@/lib/theme';
import { ThemePicker } from './theme-picker';

afterEach(() => {
  Reflect.deleteProperty(document, 'startViewTransition');
  localStorage.removeItem(THEME_KEY);
  delete document.documentElement.dataset.theme;
});

const option = (name: string) => screen.getByRole('radio', { name });

it('the bars of the device follow the theme chosen by hand', async () => {
  const bars = () => document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')?.content;
  localStorage.setItem(THEME_KEY, 'dark');
  window.eval(themeScript);
  expect(bars()).toBe(palette.surfaceCanvas.toLowerCase());
  render(<ThemePicker collapsed={false} />);
  await userEvent.click(option('Claro'));
  expect(bars()).toBe(lightPalette.surfaceCanvas.toLowerCase());
  await userEvent.click(option('Auto'));
  expect(bars()).toBeUndefined();
});

it('starts in Auto, keeps the choice and forgets it when going back to Auto', async () => {
  const user = userEvent.setup();
  render(<ThemePicker collapsed={false} />);
  expect(option('Auto')).toBeChecked();
  await user.click(option('Claro'));
  expect(document.documentElement).toHaveAttribute('data-theme', 'light');
  expect(localStorage.getItem(THEME_KEY)).toBe('light');
  await user.click(option('Escuro'));
  expect(localStorage.getItem(THEME_KEY)).toBe('dark');
  await user.keyboard('{ArrowLeft}');
  expect(option('Auto')).toBeChecked();
  expect(document.documentElement).not.toHaveAttribute('data-theme');
  expect(localStorage.getItem(THEME_KEY)).toBeNull();
});

it('follows a change made in another tab', async () => {
  document.documentElement.dataset.theme = 'dark';
  render(
    <Providers>
      <ThemePicker collapsed />
    </Providers>,
  );
  expect(option('Escuro')).toBeChecked();
  window.dispatchEvent(new StorageEvent('storage', { key: THEME_KEY, newValue: 'light' }));
  await waitFor(() => expect(option('Claro')).toBeChecked());
});

it('changes the theme even if the browser blocks the storage', async () => {
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new Error('blocked');
  });
  render(<ThemePicker collapsed={false} />);
  await userEvent.click(option('Escuro'));
  expect(document.documentElement).toHaveAttribute('data-theme', 'dark');
});

it('keeps the chosen theme in a page without the script of the initial HTML', () => {
  localStorage.setItem(THEME_KEY, 'dark');
  render(
    <Providers>
      <ThemePicker collapsed />
    </Providers>,
  );
  expect(document.documentElement).toHaveAttribute('data-theme', 'dark');
  expect(option('Escuro')).toBeChecked();
});
