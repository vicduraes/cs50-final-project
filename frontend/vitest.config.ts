import path from 'node:path';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { alias: { '@': path.resolve(__dirname, 'src') } },
  // tsconfig has "jsx": "preserve" (Next compiles JSX itself); Vitest has to do it here
  esbuild: { jsx: 'automatic' },
  test: {
    // Logic tests run in plain Node. A component test opts in to the browser-like
    // environment with a `// @vitest-environment jsdom` comment on its first line.
    environment: 'node',
    include: ['src/**/*.test.{ts,tsx}'],
    // The user is in Brazil (UTC-3): date helpers must be tested in a non-UTC time zone
    env: { TZ: 'America/Sao_Paulo' },
  },
});
