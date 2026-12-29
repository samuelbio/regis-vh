import type { Consigne } from '@eventflow/domaine';
import { describe, expect, it } from 'vitest';
import { barresDe, echelleDe, enMinutes, gauche, pixels, placeDuTexte } from './echelle';

const c = (id: string, debut: number, fin: number | null = null, texte = 'Consigne'): Consigne => ({ id, texte, debut, fin });
const SEIZE = 16 * 60;

describe('échelle du Gantt', () => {
  it('écrit des heures rondes, jamais plus que la place', () => {
    expect(echelleDe(SEIZE, SEIZE + 240, 1100, false).marques).toHaveLength(9);
    expect(echelleDe(SEIZE + 7, SEIZE + 27, 1100, true).marques).toEqual([970, 975, 980, 985]);
    expect(echelleDe(SEIZE, SEIZE + 240, 240, false).marques).toEqual([960, 1080, 1200]);
  });

  it('passe des pixels aux minutes, et retour', () => {
    const e = echelleDe(SEIZE, SEIZE + 100, 1020, false);
    expect(gauche(e, SEIZE)).toBe(0);
    expect(pixels(e, 10)).toBeCloseTo(100);
    expect(enMinutes(e, 100)).toBeCloseTo(10);
  });

  it('dessine au bord une consigne restée après la fin', () => {
    expect(barresDe([c('a', 0, 5), c('b', 5), c('tard', 25, 30)], 20)).toMatchObject([
      { consigne: { id: 'a' }, debut: 0, fin: 5, etage: 0, suivante: 5, tardive: false },
      { consigne: { id: 'b' }, debut: 5, fin: 20, etage: 0, suivante: Infinity },
      { consigne: { id: 'tard', debut: 25 }, debut: 19, fin: 20, etage: 1, tardive: true },
    ]);
  });

  it('sort le texte d’une barre étroite s’il y a la place à côté', () => {
    const e = echelleDe(SEIZE, SEIZE + 100, 1020, false), barres = (l: Consigne[]) => barresDe(l, 100).map((b) => placeDuTexte(e, SEIZE, b, 'Afficher les images'));
    expect(barres([c('a', 0, 2)])).toEqual(['dehors']);
    expect(barres([c('a', 0, 2), c('b', 4, 40)])).toEqual(['cache', 'dedans']);
  });
});
