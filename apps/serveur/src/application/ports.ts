import type { Evenement, Id } from '@eventflow/domaine';

/** Où sont rangés les événements. Le reste du serveur ne sait pas que c'est SQLite. */
export interface DepotEvenements {
  lister(): Evenement[];
  lire(id: Id): Evenement | undefined;
  enregistrer(e: Evenement): void;
  supprimer(id: Id): void;
}

export interface Horloge {
  maintenant(): number;
}

export interface GenerateurDeCles {
  /** Le code personnel d'une personne. */
  nouvelleCle(): string;
  nouvelId(): string;
}

export const DEPOT = Symbol('DepotEvenements');
export const HORLOGE = Symbol('Horloge');
export const CLES = Symbol('GenerateurDeCles');
