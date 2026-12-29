import { TEINTES } from './creneau';
import type { Consigne, Evenement, Sequence } from './modele';

type Ancienne = Omit<Sequence, 'teinte' | 'consignes'> & { teinte?: number; consignes: Record<string, (string | Consigne)[]> };

/**
 * Relit un événement rangé par une version précédente.
 * Les consignes étaient de simples textes : elles durent toute la séquence. Leur identifiant vient de leur place,
 * pour que tous les appareils trouvent le même tant que rien n'est enregistré.
 */
export const relire = (brut: Evenement): Evenement => ({
  ...brut,
  sequences: (brut.sequences as Ancienne[]).map((s, i) => ({
    ...s,
    teinte: s.teinte ?? i % TEINTES,
    consignes: Object.fromEntries(Object.entries(s.consignes).map(([regie, liste]) => [regie, liste.map((c, j) => (typeof c === 'string' ? { id: `${regie}-${j + 1}`, texte: c, debut: 0, fin: null } : c))])),
  })),
});
