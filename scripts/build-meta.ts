import { readFileSync, writeFileSync } from 'node:fs';
import { EFFECTIVE_CONFIG } from '../src/data/tuning';

const pkg = JSON.parse(readFileSync('package.json', 'utf8')) as { version: string };
const stamp = `${pkg.version}-${EFFECTIVE_CONFIG.rulesVersion}`;
writeFileSync('src/build-meta.ts', `export const BUILD_STAMP = ${JSON.stringify(stamp)};\n`, 'utf8');
