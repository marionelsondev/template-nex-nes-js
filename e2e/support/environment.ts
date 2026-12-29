import { fileURLToPath } from 'node:url';

/** Not the ones of development: the tests run beside `pnpm dev`. */
export const WEB_PORT = 3490;
export const API_PORT = 3491;
export const WEB_URL = `http://localhost:${WEB_PORT}`;
/** The same of build.env. */
export const API_URL = `http://localhost:${API_PORT}`;

const inRoot = (path: string) => fileURLToPath(new URL(`../../${path}`, import.meta.url));
export const WEB_DIRECTORY = inRoot('apps/web');
/** Everything a run leaves: the cluster, its address and the messages. Emptied at the start of the next one. */
export const DATA_DIRECTORY = inRoot('.data/e2e');
/** One JSON per line, written by the API instead of sending each message. */
export const OUTBOX = `${DATA_DIRECTORY}/outbox.jsonl`;
