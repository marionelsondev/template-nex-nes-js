import { createCn } from 'cn/engine';
import tables from './cn-tables';

/** `cn` of the project, with the merge tables compiled in the build (`scripts/cn-tables.mjs`). */
export const cn = createCn(tables);
