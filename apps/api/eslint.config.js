import { nodeConfig } from '@app/config/eslint/node';
import { globalIgnores } from 'eslint/config';

// The Prism client is generated (apps/api/src/generated) and does not pass the lint.
export default nodeConfig(import.meta.dirname, [globalIgnores(['src/generated/**'])]);
