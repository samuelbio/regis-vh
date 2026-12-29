import { type } from '@ngrx/signals';
import { eventGroup } from '@ngrx/signals/events';
import type { Commande, Id } from '@eventflow/domaine';

/** Une régie dans une séquence : une ligne du Gantt. */
export interface Place {
  sequenceId: Id;
  regieId: Id;
}
export interface Cible extends Place {
  consigneId: Id;
}
export type FenetreOuverte =
  /** Sans `sequenceId`, on en crée une. */
  | { type: 'sequence'; sequenceId?: Id }
  /** Sans `regieId`, on choisit aussi la régie. `debut` : la minute touchée ; sans elle, toute la séquence. */
  | { type: 'creneau'; sequenceId: Id; regieId?: Id; debut?: number };

/** Ce que l'on regarde, et ce que l'on est en train de faire. Rien ici n'est enregistré. */
export const preparerEvents = eventGroup({
  source: 'Préparer',
  events: {
    /** Ce que l'adresse de la page demande de montrer. */
    adresseLue: type<{ sequenceId: Id; regieId?: Id }>(),
    pisteMesuree: type<number>(),
    zoomChange: type<boolean>(),
    sequenceBasculee: type<Id>(),
    sequenceChoisie: type<Id>(),
    consigneChoisie: type<Cible | null>(),
    /** « Qui tient cette régie ? » */
    personneDemandee: type<Place | null>(),
    fenetreOuverte: type<FenetreOuverte>(),
    fenetreFermee: type<void>(),
    /** Pendant un geste : ce que donnerait cette commande si on relâchait maintenant. */
    apercuChange: type<Commande | null>(),
  },
});
