import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

const fichiers = (dossier: string) =>
  readdirSync(dossier, { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('.ts') && !f.endsWith('.spec.ts')).map((f) => join(dossier, f));
const imports = (fichier: string) => [...readFileSync(fichier, 'utf8').matchAll(/(?:from|import)\s*\(?\s*'([^']+)'/g)].map((m) => m[1]);
const fautes = (dossier: string, permis: (chemin: string) => boolean) =>
  fichiers(dossier).flatMap((f) => imports(f).filter((i) => !permis(i)).map((i) => `${f} → ${i}`));

/** Les dépendances vont toujours vers le domaine. Ces tests cassent si quelqu'un inverse une flèche. */
describe('architecture', () => {
  it('le domaine ne dépend de rien', () => {
    expect(fautes('libs/domaine/src', (i) => i.startsWith('./'))).toEqual([]);
  });

  it('les cas d’usage du serveur ignorent NestJS et SQLite', () => {
    expect(fautes('apps/serveur/src/application', (i) => i === '@eventflow/domaine' || i.startsWith('./'))).toEqual([]);
  });
});

const WEB = 'apps/web/src';
/** Ce que chaque type a le droit d'importer, en plus de lui-même et du domaine. */
const PERMIS: Record<string, string[]> = {
  main: ['app'],
  app: ['core', 'layout', 'routes'],
  core: [],
  ui: [],
  layout: ['core', 'ui', 'pattern'],
  pattern: ['core', 'ui'],
  feature: ['core', 'ui', 'pattern'],
  routes: ['core', 'ui', 'pattern', 'routes'],
};
/** `feature/live/live.ts` → { type: 'feature', nom: 'live' } */
const situer = (fichier: string): { type: string; nom: string } => {
  const [, type = '', nom = ''] = /^app\/([^/]+)\/(?:([^/]+)\/)?/.exec(fichier) ?? [];
  if (fichier === 'main.ts') return { type: 'main', nom: '' };
  if (/^app\/app(\.\w+)*\.ts$/.test(fichier)) return { type: 'app', nom: '' };
  if (/^app\/feature\/[^/]+\/[^/]+\.routes\.ts$/.test(fichier)) return { type: 'routes', nom };
  if (['feature', 'pattern'].includes(type)) return nom ? { type, nom } : { type: 'inconnu', nom: fichier };
  return ['core', 'ui', 'layout'].includes(type) ? { type, nom: '' } : { type: 'inconnu', nom: fichier };
};
const fichiersWeb = () => fichiers(WEB).map((f) => relative(WEB, f));
const importsWeb = (f: string) => imports(join(WEB, f)).map((i) => ({ i, cible: i.startsWith('.') ? `${join(dirname(f), i)}.ts` : null }));
const chercher = (motif: RegExp, sauf: RegExp) => fichiersWeb().filter((f) => !sauf.test(f) && motif.test(readFileSync(join(WEB, f), 'utf8')));

/** Le skill .claude/skills/architecture-angular explique ces règles. */
describe('architecture du front', () => {
  it('chaque fichier est à une place connue', () => {
    expect(fichiersWeb().filter((f) => situer(f).type === 'inconnu')).toEqual([]);
  });

  it('les dépendances vont dans un seul sens, et une feature n’en importe pas une autre', () => {
    const fautes = fichiersWeb().flatMap((f) => {
      const de = situer(f);
      return importsWeb(f).filter(({ cible }) => {
        if (!cible) return false;
        const vers = situer(cible);
        const chezSoi = de.nom === vers.nom && (de.type === vers.type || [de.type, vers.type].every((t) => ['feature', 'routes'].includes(t)));
        return !chezSoi && !PERMIS[de.type]?.includes(vers.type);
      }).map(({ i }) => `${f} → ${i}`);
    });
    expect(fautes).toEqual([]);
  });

  it('seule la fabrique connaît les adaptateurs', () => {
    const fautes = fichiersWeb().filter((f) => !/adaptateurs\/|passerelle\.fabrique/.test(f)).flatMap((f) => importsWeb(f).filter(({ i }) => /adaptateurs\/|socket\.io|firebase/.test(i)).map(({ i }) => `${f} → ${i}`));
    expect(fautes).toEqual([]);
  });

  it('les adaptateurs ignorent Angular et NgRx', () => {
    const fautes = fichiersWeb().filter((f) => f.includes('adaptateurs/')).flatMap((f) => importsWeb(f).filter(({ i }) => /^@(angular|ngrx)/.test(i)).map(({ i }) => `${f} → ${i}`));
    expect(fautes).toEqual([]);
  });

  it('l’état ne change que par un événement', () => {
    expect(chercher(/\bpatchState\b|\bwithMethods\b/, /^$/)).toEqual([]);
  });

  it('ui n’injecte rien et n’envoie aucun événement', () => {
    expect(chercher(/\binject(Dispatch)?\(/, /^(?!app\/ui\/)/)).toEqual([]);
  });
});
