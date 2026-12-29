import type { Page } from '@playwright/test';

/**
 * Gathers what the browser complains about from now on: errors of the console or of a script, and
 * anything the Content-Security-Policy stopped.
 */
export async function watchProblems(page: Page): Promise<string[]> {
  const problems: string[] = [];
  page.on('pageerror', (error) => problems.push(`${page.url()}: ${error.message}`));
  page.on('console', (message) => {
    if (message.type() === 'error')
      problems.push(`${page.url()}: ${message.text()} (${message.location().url})`);
  });
  // Not every violation reaches the console as an error.
  await page.addInitScript(() =>
    document.addEventListener('securitypolicyviolation', (event) =>
      console.error(`CSP: ${event.violatedDirective} ${event.blockedURI}`),
    ),
  );
  return problems;
}

/** What the browser writes when the server answers 4xx, which some screens expect. */
export const isRefusal = (problem: string) =>
  /Failed to load resource: the server responded with a status of 4\d\d/.test(problem);
