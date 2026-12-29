/** Le langage du métier. Aucun import : ce fichier ne dépend de rien. */

export type Id = string;

export type RoleOrganisation = 'organisateur' | 'regisseur';
export type Invitation = 'aucune' | 'envoyee' | 'acceptee';

export interface Regie {
  id: Id;
  nom: string;
}

export interface Personne {
  id: Id;
  /** Prénom ou surnom, tel qu'on l'entend au casque. */
  prenom: string;
  contact: string;
  roles: RoleOrganisation[];
  invitation: Invitation;
  /** Code personnel qui ouvre l'événement. Seuls ceux qui gèrent l'équipe le voient. */
  cle: string;
}

export interface Consigne {
  id: Id;
  texte: string;
  /** En minutes depuis le début de la séquence : la consigne suit le vrai GO, pas l'horloge. */
  debut: number;
  /** `null` : jusqu'à la fin de la séquence, même si sa durée change. */
  fin: number | null;
}

export interface Sequence {
  id: Id;
  nom: string;
  /** En minutes. */
  duree: number;
  /** Rang dans la palette du déroulé. */
  teinte: number;
  /** Régies présentes dans la séquence, avec leurs consignes. */
  consignes: Record<Id, Consigne[]>;
}

export interface SequenceJouee {
  sequenceId: Id;
  debut: number;
  fin: number;
}

/** Ce que « Retour » sait restaurer. */
export interface EtatDuShow {
  enCours: { sequenceId: Id; debut: number; ajustement: number } | null;
  ordre: Id[];
  passees: SequenceJouee[];
  sautees: Id[];
  prets: Id[];
  finPrevue: number;
}

/** Le show en train de se jouer. Tous les instants sont en millisecondes. */
export interface Direct extends EtatDuShow {
  repetition: boolean;
  dernierGo: number;
  termineA: number | null;
  historique: EtatDuShow[];
}

export interface Evenement {
  id: Id;
  nom: string;
  type: string;
  /** AAAA-MM-JJ, ou vide. */
  date: string;
  lieu: string;
  /** Minutes depuis minuit. */
  debut: number;
  regies: Regie[];
  personnes: Personne[];
  /** Pour chaque régie, la personne qui la tient. */
  affectations: Record<Id, Id>;
  sequences: Sequence[];
  direct: Direct | null;
  /** Augmente à chaque changement. */
  version: number;
}

/** Celui qui agit. Le « maître » est l'appareil qui héberge l'événement. */
export type Acteur = { type: 'maitre' } | { type: 'personne'; personneId: Id };

export const MAITRE: Acteur = { type: 'maitre' };

export class ErreurMetier extends Error {
  override readonly name = 'ErreurMetier';
}
