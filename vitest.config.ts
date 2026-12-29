import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Les tests chargent des services Angular : il faut les décorateurs, comme dans tsconfig.base.json.
  oxc: { decorator: { legacy: true } },
  resolve: { alias: { '@eventflow/domaine': fileURLToPath(new URL('./libs/domaine/src/index.ts', import.meta.url)) } },
  test: { include: ['libs/**/*.spec.ts', 'apps/**/*.spec.ts', 'outils/**/*.spec.ts'], environment: 'node' },
});
