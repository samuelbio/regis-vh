import { creneauDe, etager, horsSequence, type Consigne, type Creneau } from '@eventflow/domaine';

/** La partie du temps que montre la piste. Tout est en minutes depuis minuit. */
export interface Echelle {
  debut: number;
  fin: number;
  /** Largeur de la piste, en pixels. */
  largeur: number;
  marques: number[];
}

const PAS = [1, 2, 5, 10, 15, 30, 60, 120, 180, 360];
/** Place d'une heure écrite, avec de l'air autour. */
const LARGEUR_MARQUE = 84;

/** `serree` : une seule séquence, avec un peu d'air de chaque côté. */
export function echelleDe(debut: number, fin: number, largeur: number, serree: boolean): Echelle {
  const duree = Math.max(fin - debut, 1), air = serree ? Math.max(0.6, duree * 0.04) : 0;
  const bornes = { debut: debut - air, fin: serree ? fin + air : debut + duree * 1.02 };
  const nombre = Math.min(9, Math.max(1, Math.floor(largeur / LARGEUR_MARQUE)));
  const pas = PAS.find((p) => duree / p <= nombre) ?? PAS.at(-1)!, marques: number[] = [];
  for (let m = Math.ceil(debut / pas) * pas; m <= fin; m += pas) marques.push(m);
  return { ...bornes, largeur, marques };
}

export const pourcent = (e: Echelle, minutes: number): number => (minutes / (e.fin - e.debut)) * 100;
export const gauche = (e: Echelle, heure: number): number => pourcent(e, heure - e.debut);
export const pixels = (e: Echelle, minutes: number): number => (minutes / (e.fin - e.debut)) * e.largeur;
export const enMinutes = (e: Echelle, px: number): number => (px / Math.max(e.largeur, 1)) * (e.fin - e.debut);

export interface Barre extends Creneau {
  consigne: Consigne;
  etage: number;
  /** Commence après la fin de la séquence : dessinée au bord, en rouge. */
  tardive: boolean;
  /** Début de la barre suivante sur le même étage. */
  suivante: number;
}

export function barresDe(consignes: readonly Consigne[], duree: number): Barre[] {
  const rangees = etager(consignes.map((c) => (horsSequence(c, duree) ? { ...c, debut: duree - 1, fin: null } : c)), duree);
  return rangees.map(({ consigne: dessinee, etage }) => {
    const consigne = consignes.find((c) => c.id === dessinee.id)!, creneau = creneauDe(dessinee, duree);
    const suivantes = rangees.filter((r) => r.etage === etage && r.consigne.debut >= creneau.fin).map((r) => r.consigne.debut);
    return { consigne, etage, tardive: horsSequence(consigne, duree), ...creneau, suivante: Math.min(...suivantes, Infinity) };
  });
}

/** Le texte tient dans la barre, à côté, ou nulle part : il reste alors dans l'infobulle. */
export function placeDuTexte(e: Echelle, base: number, b: Barre, texte: string): 'dedans' | 'dehors' | 'cache' {
  const besoin = texte.length * 7.4 + 24;
  if (pixels(e, b.fin - b.debut) >= Math.min(besoin, 80)) return 'dedans';
  return pixels(e, Math.min(base + b.suivante, e.fin) - base - b.fin) >= besoin ? 'dehors' : 'cache';
}
