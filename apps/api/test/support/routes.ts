import { RequestMethod } from '@nestjs/common';
import { ModulesContainer, Reflector } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import type { Router } from 'express';
import { type Access, ACCESS, STEP_UP } from '../../src/access/decorators.js';
import type { Response } from 'supertest';
import type { Browser } from './app.js';

export interface Route {
  /** As docs/api.md writes it: `DELETE /api/items/:id`. */
  name: string;
  /** What the class and the method say. Exactly one of them has to speak. */
  access: Access[];
  stepUp: boolean;
}

/** Every route of the controllers of Nest, found by itself: a new one enters the tests alone. */
export function routesOf(nest: NestExpressApplication): Route[] {
  const reflector = nest.get(Reflector);
  return [...nest.get(ModulesContainer).values()]
    .flatMap((module) => [...module.controllers.values()])
    .flatMap(({ metatype }) => {
      const controller = metatype as new () => object;
      const base = Reflect.getMetadata('path', controller) as string;
      const prototype = controller.prototype as Record<string, () => unknown>;
      return Object.getOwnPropertyNames(prototype).flatMap((key) => {
        const handler = prototype[key];
        const method = handler && (Reflect.getMetadata('method', handler) as RequestMethod);
        if (!handler || method === undefined) return [];
        const path = [base, Reflect.getMetadata('path', handler) as string]
          .flatMap((part) => part.split('/'))
          .filter(Boolean)
          .join('/');
        const prefix = path.startsWith('.well-known/') ? '' : '/api';
        return {
          name: `${RequestMethod[method]} ${prefix}/${path}`,
          access: reflector
            .getAll<(Access | undefined)[]>(ACCESS, [handler, controller])
            .filter((access) => access !== undefined),
          stepUp: Boolean(reflector.getAllAndOverride(STEP_UP, [handler, controller])),
        };
      });
    });
}

/** What Express really answers, to prove that `routesOf` misses nothing. */
export function expressRoutes(nest: NestExpressApplication): string[] {
  const { router } = nest.getHttpAdapter().getInstance() as unknown as { router: Router };
  return router.stack.flatMap(({ route }) => {
    const [method = '', ...others] = new Set(route?.stack.map((layer) => layer.method));
    // The middlewares of Nest answer to every method.
    return route && !others.length ? `${method.toUpperCase()} ${route.path}` : [];
  });
}

/** The status and the code of an error; without a code, only the status. */
export function outcome({ status, body }: Response): string {
  const { code } = (body ?? {}) as { code?: string };
  return code ? `${status} ${code}` : String(status);
}

/** Calls a route by its name, with `id` in the place of each parameter. */
export function callRoute(browser: Browser, name: string, id: string, body: object = {}) {
  const [method = '', path = ''] = name.split(' ');
  const url = path.replace(/:\w+/g, id);
  if (method === 'GET') return browser.get(url);
  if (method === 'DELETE') return browser.delete(url);
  return method === 'PATCH' ? browser.patch(url, body) : browser.post(url, body);
}
