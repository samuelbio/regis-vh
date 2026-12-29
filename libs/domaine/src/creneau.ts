import type { Consigne, Evenement, Id, Regie, Sequence } from './modele';

/** Une séquence courte se règle à la minute, une longue par 5 minutes. */
export const pasDe = (duree: number): number => (duree <= 30 ? 1 : 5);

/** La valeur la plus proche qui tombe sur une heure ronde. `base` : début de la séquence, en minutes depuis minuit. */
export const caler = (base: number, minute: number, pas: number): number => Math.round((base + minute) / pas) * pas - base;

/** L'heure ronde suivante ou précédente. Depuis 18:07, un cran de 5 donne 18:10 ou 18:05. */
export const cran = (base: number, minute: number, pas: number, sens: -1 | 1): number =>
  (sens > 0 ? Math.floor((base + minute) / pas) + 1 : Math.ceil((base + minute) / pas) - 1) * pas - base;

export const borner = (v: number, min: number, max: number): number => Math.min(Math.max(v, min), Math.max(min, max));

/** Une séquence raccourcie peut laisser une consigne derrière elle : on la garde, et on la signale. */
export const horsSequence = (c: Consigne, duree: number): boolean => c.debut >= duree;
export const finDe = (c: Consigne, duree: number): number => (horsSequence(c, duree) ? Math.max(c.fin ?? 0, c.debut + 1) : Math.min(c.fin ?? duree, duree));

export interface Creneau {
  debut: number;
  fin: number;
}
export const creneauDe = (c: Consigne, duree: number): Creneau => ({ debut: c.debut, fin: finDe(c, duree) });

/** Garde la longueur, et bute sur les bords de la séquence. */
export function deplacerCreneau({ debut, fin }: Creneau, duree: number, vers: number): Creneau {
  const longueur = Math.min(fin - debut, duree), d = borner(vers, 0, duree - longueur);
  return { debut: d, fin: d + longueur };
}
/** Change un seul bord. Un créneau dure toujours au moins une minute. */
export function changerDebut({ fin }: Creneau, duree: number, vers: number): Creneau {
  const debut = borner(vers, 0, duree - 1);
  return { debut, fin: Math.min(Math.max(fin, debut + 1), duree) };
}
export function changerFin(c: Creneau, duree: number, vers: number): Creneau {
  const debut = Math.min(c.debut, duree - 1);
  return { debut, fin: borner(vers, debut + 1, duree) };
}

/** Heure de début de chaque séquence, en minutes depuis minuit. */
export function debutsDesSequences(e: Pick<Evenement, 'debut' | 'sequences'>): Map<Id, number> {
  let t = e.debut;
  return new Map(e.sequences.map((s) => { const debut = t; t += s.duree; return [s.id, debut]; }));
}

export interface ConsigneEtagee {
  consigne: Consigne;
  /** 0 pour la première ligne. Deux consignes qui se chevauchent ne partagent jamais un étage. */
  etage: number;
}

export function etager(consignes: readonly Consigne[], duree: number): ConsigneEtagee[] {
  const fins: number[] = [];
  return [...consignes].sort((a, b) => a.debut - b.debut || finDe(b, duree) - finDe(a, duree)).map((consigne) => {
    const libre = fins.findIndex((fin) => fin <= consigne.debut), etage = libre < 0 ? fins.length : libre;
    fins[etage] = finDe(consigne, duree);
    return { consigne, etage };
  });
}

/** Ce que les autres régies commencent à la même minute. */
export const enMemeTemps = (e: Evenement, s: Sequence, regieId: Id, debut: number): { regie: Regie; consigne: Consigne }[] =>
  e.regies.filter((r) => r.id !== regieId).flatMap((regie) => (s.consignes[regie.id] ?? []).filter((c) => c.debut === debut).map((consigne) => ({ regie, consigne })));

/** Nombre de couleurs de la palette. Jaune, vert et rouge n'y sont pas : ils sont gardés pour le live. */
export const TEINTES = 5;

/** La couleur la moins utilisée, et jamais celle d'une voisine. */
export function teinteLibre(sequences: readonly Sequence[], rang: number): number {
  const voisines = [sequences[rang - 1]?.teinte, sequences[rang]?.teinte];
  const usage = (t: number) => sequences.filter((s) => s.teinte === t).length;
  return Array.from({ length: TEINTES }, (_, t) => t).filter((t) => !voisines.includes(t)).sort((a, b) => usage(a) - usage(b))[0];
}
