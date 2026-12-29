/**
 * Two projects: `pnpm test --selectProjects unit` needs nothing else; `e2e` starts a real Postgres
 * once per run. Nest 12 is ESM only, so Jest runs with `--experimental-vm-modules`.
 */
const common = {
  rootDir: '.',
  testEnvironment: 'node',
  extensionsToTreatAsEsm: ['.ts'],
  moduleNameMapper: { '^(\\.{1,2}/.*)\\.js$': '$1' },
  transform: {
    '^.+\\.ts$': ['ts-jest', { useESM: true, tsconfig: '<rootDir>/tsconfig.json' }],
  },
};

/** @type {import('jest').Config} */
export default {
  // Each e2e file has two pools of connections, and Postgres accepts 100 in all.
  maxWorkers: 4,
  // In ESM mode Jest does not give back the memory of each file: the worker is replaced instead.
  workerIdleMemoryLimit: '1GB',
  projects: [
    { ...common, displayName: 'unit', testMatch: ['<rootDir>/src/**/*.spec.ts'] },
    {
      ...common,
      displayName: 'e2e',
      testMatch: ['<rootDir>/test/e2e/**/*.e2e-spec.ts'],
      globalSetup: '<rootDir>/test/support/global-setup.mjs',
      globalTeardown: '<rootDir>/test/support/global-teardown.mjs',
      // `testTimeout` does not work inside a project.
      setupFilesAfterEnv: ['<rootDir>/test/support/timeout.mjs'],
    },
  ],
};
