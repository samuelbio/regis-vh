import type { Acces, Id } from '@eventflow/domaine';

const CLE = 'eventflow.acces';

/** Les accès obtenus sur cet appareil. Avec un vrai back-end et des comptes, ils viendraient du serveur. */
export const accesGardes = {
  lire(): Acces[] {
    try { return JSON.parse(localStorage.getItem(CLE) ?? '[]'); } catch { return []; }
  },
  garder(a: Acces): Acces {
    ecrire([a, ...accesGardes.lire().filter((x) => x.id !== a.id)].slice(0, 20));
    return a;
  },
  oublier(id: Id): void {
    ecrire(accesGardes.lire().filter((x) => x.id !== id));
  },
};

function ecrire(l: Acces[]): void {
  try { localStorage.setItem(CLE, JSON.stringify(l)); } catch { /* navigation privée : il faudra retaper le code */ }
}
