import type { Request, Response } from 'express';
import type { AppConfig } from '../config/config.module.js';
import { Cookies } from './cookies.js';

const cookies = (WEB_URL: string) => new Cookies({ WEB_URL } as AppConfig);
const request = (cookie?: string) => ({ headers: { cookie } }) as Request;
const token = 'a'.repeat(43);
const planted = 'b'.repeat(43);

describe('Cookies', () => {
  const secure = cookies('https://app.example.com');
  const local = cookies('http://localhost:3400');

  it('uses the prefix that only https gives, and does not read the name without it', () => {
    expect(secure.read(request(`x=1; __Host-app-session=${token}`), 'session')).toBe(token);
    expect(secure.read(request(`app-session=${token}`), 'session')).toBeNull();
    expect(local.read(request(`app-session=${token}`), 'session')).toBe(token);
    expect(local.read(request(`app-session=${token}`), 'flow')).toBeNull();
  });

  it('refuses both when two have the same name', () => {
    const pair = `app-session=${planted}; app-session=${token}`;
    expect(local.read(request(pair), 'session')).toBeNull();
  });

  it.each([undefined, '', 'app-session=', 'app-session=short', `app-session=${token}"`])(
    'reads nothing from %j',
    (header) => {
      expect(local.read(request(header), 'session')).toBeNull();
    },
  );

  it('writes what the browser needs to protect it', () => {
    const written: unknown[] = [];
    const response = { cookie: (...args: unknown[]) => written.push(...args) };
    const expires = new Date();
    secure.write(response as unknown as Response, 'session', token, expires);
    expect(written).toEqual([
      '__Host-app-session',
      token,
      { httpOnly: true, secure: true, sameSite: 'lax', path: '/', expires },
    ]);
  });
});
