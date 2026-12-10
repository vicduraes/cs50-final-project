import path from 'node:path';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { alias: { '@': path.resolve(__dirname, 'src') } },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
    // The user is in Brazil (UTC-3): date helpers must be tested in a non-UTC time zone
    env: { TZ: 'America/Sao_Paulo' },
  },
});
