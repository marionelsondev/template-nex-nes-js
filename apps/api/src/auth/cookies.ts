import { Inject, Injectable } from '@nestjs/common';
import type { Request, Response } from 'express';
import { APP_CONFIG, type AppConfig } from '../config/config.module.js';

/**
 * session: the signed-in person. flow: a sign-up, sign-in or reset half way. provider: gone to an
 * external provider and not back yet.
 */
export type CookieKind = 'session' | 'flow' | 'provider';

/** `__Host-` makes the browser itself refuse the cookie from a subdomain, another path or http. */
@Injectable()
export class Cookies {
  private readonly secure: boolean;

  constructor(@Inject(APP_CONFIG) config: AppConfig) {
    this.secure = config.WEB_URL.startsWith('https://');
  }

  private name(kind: CookieKind): string {
    return `${this.secure ? '__Host-' : ''}app-${kind}`;
  }

  read(request: Request, kind: CookieKind): string | null {
    const name = this.name(kind);
    const values = (request.headers.cookie ?? '')
      .split(';')
      .map((part) => part.trim())
      .filter((part) => part.startsWith(`${name}=`))
      .map((part) => part.slice(name.length + 1));
    // Two with the same name: one of them was planted.
    return values.length === 1 && /^[\w-]{43}$/.test(values[0] ?? '') ? (values[0] ?? null) : null;
  }

  write(response: Response, kind: CookieKind, value: string, expires: Date): void {
    response.cookie(this.name(kind), value, { ...this.options, expires });
  }

  clear(response: Response, kind: CookieKind): void {
    response.clearCookie(this.name(kind), this.options);
  }

  private get options() {
    return { httpOnly: true, secure: this.secure, sameSite: 'lax', path: '/' } as const;
  }
}
