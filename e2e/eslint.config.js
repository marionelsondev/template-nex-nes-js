import { nodeConfig } from '@app/config/eslint/node';
import { globalIgnores } from 'eslint/config';

export default nodeConfig(import.meta.dirname, [
  globalIgnores(['playwright-report/**', 'test-results/**']),
]);
