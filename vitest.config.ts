import { defineConfig } from 'vitest/config';
export default defineConfig({ test: { include: ['tests/rules/**/*.spec.ts'], maxWorkers: 2 } });
