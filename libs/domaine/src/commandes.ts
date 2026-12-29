import type { Evenement, Id, RoleOrganisation, Sequence } from './modele';

/** Tout ce qu'on peut demander à un événement. C'est aussi ce qui voyage sur le réseau. */
export type Commande =
  // Équipe
  | { type: 'modifierEvenement'; nom?: string; date?: string; lieu?: string; debut?: number }
  | { type: 'ajouterPersonne'; personneId: Id; prenom?: string; regieId?: Id }
  | { type: 'modifierPersonne'; personneId: Id; prenom?: string; contact?: string }
  | { type: 'basculerRole'; personneId: Id; role: RoleOrganisation }
  | { type: 'retirerPersonne'; personneId: Id }
  | { type: 'renouvelerCode'; personneId: Id }
  | { type: 'noterInvitation'; personneId: Id }
  | { type: 'accepterInvitation'; personneId: Id }
  | { type: 'ajouterRegie'; regieId: Id; nom: string; personneId?: Id }
  | { type: 'supprimerRegie'; regieId: Id }
  | { type: 'attribuerRegie'; regieId: Id; personneId: Id | null }
  // Préparation
  | { type: 'ajouterSequence'; sequenceId: Id; nom: string; duree: number; rang: number; regies: string[] }
  | { type: 'dupliquerSequence'; sequenceId: Id; copieId: Id }
  /** `regies` : les noms de toutes celles qui participent. Une régie absente de la liste quitte la séquence. */
  | { type: 'modifierSequence'; sequenceId: Id; nom?: string; duree?: number; rang?: number; regies?: string[] }
  | { type: 'deplacerSequence'; sequenceId: Id; sens: -1 | 1 }
  | { type: 'supprimerSequence'; sequenceId: Id }
  | { type: 'ouvrirRegie'; sequenceId: Id; regieId: Id; nom?: string }
  | { type: 'fermerRegie'; sequenceId: Id; regieId: Id }
  | { type: 'ajouterConsigne'; sequenceId: Id; regieId: Id; consigneId: Id; texte: string; debut: number; fin: number | null }
  /** Une régie entre dans la séquence avec sa première consigne. La régie et la personne sont créées si besoin. */
  | { type: 'placerRegie'; sequenceId: Id; nom: string; personneId: Id; prenom: string; consigneId: Id; texte: string; debut: number; fin: number | null }
  | { type: 'modifierConsigne'; sequenceId: Id; regieId: Id; consigneId: Id; texte?: string; debut?: number; fin?: number | null }
  | { type: 'retirerConsigne'; sequenceId: Id; regieId: Id; consigneId: Id }
  | { type: 'restaurerPreparation'; siVersion: number; preparation: Preparation }
  // Live
  | { type: 'ouvrirDirect'; repetition: boolean }
  | { type: 'go'; attendu: Id | null }
  | { type: 'retour' }
  | { type: 'sauter'; sequenceId: Id }
  | { type: 'jouerEnsuite'; sequenceId: Id }
  | { type: 'ajuster'; minutes: -1 | 1 }
  | { type: 'direPret'; sequenceId: Id; regieIds: Id[]; pret: boolean }
  | { type: 'fermerDirect' };

/** Ce qu'on peut changer sur la fiche d'un événement. */
export type ChangementsEvenement = Omit<Extract<Commande, { type: 'modifierEvenement' }>, 'type'>;

export type TypeCommande = Commande['type'];

export type Preparation = Pick<Evenement, 'nom' | 'date' | 'lieu' | 'debut' | 'regies' | 'personnes' | 'affectations'> & { sequences: Sequence[] };

/** Ce que « Annuler » sait remettre en place. */
export const preparationDe = ({ nom, date, lieu, debut, regies, personnes, affectations, sequences }: Evenement): Preparation => ({ nom, date, lieu, debut, regies, personnes, affectations, sequences });

/** Commandes qui ne touchent qu'au live. Elles voyagent seules : le reste de l'événement n'a pas besoin de suivre. */
export const COMMANDES_DU_DIRECT: ReadonlySet<TypeCommande> = new Set<TypeCommande>(['ouvrirDirect', 'go', 'retour', 'sauter', 'jouerEnsuite', 'ajuster', 'direPret', 'fermerDirect']);

/** Ce que le domaine demande au monde extérieur : l'heure et un code (voir `nouveauCode`). */
export interface Contexte {
  maintenant: number;
  nouvelleCle(): string;
}
