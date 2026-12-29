// Assemble le serveur en un fichier. Les paquets npm restent à l'extérieur.
import { spawn } from 'node:child_process';
import { build, context } from 'esbuild';

const surveiller = process.argv.includes('--surveiller');
const sortie = 'dist/apps/serveur/main.js';
let processus;

const relancer = {
  name: 'relancer',
  setup(b) {
    b.onEnd((r) => {
      if (r.errors.length) return;
      processus?.kill();
      processus = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', '--enable-source-maps', sortie], { stdio: 'inherit' });
    });
  },
};

const options = {
  entryPoints: ['apps/serveur/src/main.ts'],
  outfile: sortie,
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node22',
  sourcemap: true,
  tsconfig: 'apps/serveur/tsconfig.json',
  alias: { '@eventflow/domaine': './libs/domaine/src/index.ts' },
  plugins: [
    { name: 'paquets-externes', setup: (b) => b.onResolve({ filter: /^[^./]/ }, (a) => (a.kind === 'entry-point' || a.path.startsWith('@eventflow/') ? undefined : { path: a.path, external: true })) },
    ...(surveiller ? [relancer] : []),
  ],
  logLevel: 'info',
};

if (surveiller) {
  await (await context(options)).watch();
  process.on('SIGINT', () => { processus?.kill(); process.exit(0); });
  process.on('SIGTERM', () => { processus?.kill(); process.exit(0); });
} else {
  await build(options);
}
