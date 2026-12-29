import { modeleRegie, TYPES_EVENEMENT } from './bibliotheque';
import type { Contexte } from './commandes';
import { ErreurMetier, type Evenement, type Id } from './modele';

export interface NouvelEvenement {
  id: Id;
  nom: string;
  type: string;
  date?: string;
  lieu?: string;
  debut?: number;
  regies: string[];
  /** Prénom de la personne qui crée l'événement. */
  createur?: string;
}

export const majuscule = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

/** « Photo et vidéo » → « photo-et-video » */
export const idDepuisNom = (nom: string): Id =>
  modeleRegie(nom)?.id ?? (nom.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'regie');

export function creerEvenement(n: NouvelEvenement, ctx: Contexte): Evenement {
  const nom = n.nom.trim();
  if (!nom) throw new ErreurMetier('Donne d’abord un nom à l’événement.');
  const debut = n.debut ?? 16 * 60;
  exigerHeure(debut);
  exigerDate(n.date ?? '');
  return {
    id: n.id,
    nom,
    type: TYPES_EVENEMENT.some((t) => t.nom === n.type) ? n.type : 'Autre',
    date: n.date ?? '',
    lieu: n.lieu?.trim() ?? '',
    debut,
    regies: [...new Map(n.regies.map((r) => majuscule(r.trim())).filter(Boolean).map((r) => [idDepuisNom(r), { id: idDepuisNom(r), nom: r }])).values()],
    personnes: [{ id: 'moi', prenom: majuscule(n.createur?.trim() || 'Moi'), contact: '', roles: ['organisateur', 'regisseur'], invitation: 'acceptee', cle: ctx.nouvelleCle() }],
    affectations: {},
    sequences: [{ id: 'ouverture', nom: 'Ouverture', duree: 5, teinte: 0, consignes: {} }],
    direct: null,
    version: 1,
  };
}

/** AAAA-MM-JJ, ou vide tant que la date n'est pas choisie. */
export function exigerDate(date: string): void {
  if (!date) return;
  const d = new Date(`${date}T12:00:00Z`);
  // Le 31 février deviendrait le 3 mars : on compare avec ce qui a été écrit.
  if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== date) throw new ErreurMetier('Cette date n’existe pas.');
}

export function exigerHeure(m: number): void {
  if (!Number.isInteger(m) || m < 0 || m >= 1440) throw new ErreurMetier('L’heure de début n’est pas valable.');
}
