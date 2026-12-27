import { defineConfig } from 'vitest/config';
export default defineConfig({ test: { include: ['tests/ui/**/*.spec.ts'], maxWorkers: 2 } });
