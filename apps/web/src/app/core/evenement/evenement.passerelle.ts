import { InjectionToken } from '@angular/core';
import type { Acces, Acteur, ChangementsEvenement, Commande, Evenement, Id, NouvelEvenement } from '@eventflow/domaine';

export type Mode = 'serveur' | 'firebase' | 'appareil';
export type Connexion = 'connexion' | 'en-ligne' | 'hors-ligne';

/** Ce qu'une session raconte à l'application. */
export interface Ecouteur {
  recu(evenement: Evenement, acteur: Acteur): void;
  /** Écart entre l'heure de référence et celle de cet appareil, en ms. */
  decalage(ms: number): void;
  /** Personnes connectées. `null` si le mode ne sait pas le dire. */
  presence(personnes: Id[] | null, postes: number): void;
  connexion(etat: Connexion): void;
  /** Lien refusé, événement supprimé, personne retirée. */
  refus(message: string): void;
}

export interface Session {
  /** Rend la version obtenue. Lève une ErreurMetier si la demande est refusée. */
  executer(commande: Commande): Promise<number>;
  fermer(): void;
}

/**
 * Le port de sortie de l'application web.
 * Le reste du front ne connaît que lui : ni socket.io, ni Firebase, ni localStorage.
 */
export interface PasserelleEvenements {
  readonly mode: Mode;
  lister(): Promise<Evenement[]>;
  creer(n: Omit<NouvelEvenement, 'id'>): Promise<Evenement>;
  creerExemple(createur?: string): Promise<Evenement>;
  /** Change la fiche (nom, date, lieu, début) sans ouvrir l'événement. */
  modifier(id: Id, changements: ChangementsEvenement): Promise<Evenement>;
  supprimer(id: Id): Promise<void>;
  /** Sans clé, on demande l'accès complet (l'appareil qui héberge). */
  observer(id: Id, cle: string | undefined, ecouteur: Ecouteur): Session;
  /** Échange un code contre un accès, et le garde pour la prochaine fois. */
  rejoindre(code: string): Promise<Acces>;
  mesAcces(): Promise<Acces[]>;
  oublierAcces(id: Id): Promise<void>;
  /** Adresses possibles pour les liens des téléphones, la meilleure d'abord. */
  adresses(): Promise<string[]>;
}

export const PASSERELLE = new InjectionToken<PasserelleEvenements>('PasserelleEvenements');
