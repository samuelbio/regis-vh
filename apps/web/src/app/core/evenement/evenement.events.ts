import { type } from '@ngrx/signals';
import { eventGroup } from '@ngrx/signals/events';
import type { Acteur, Commande, Evenement, Id } from '@eventflow/domaine';
import type { Connexion } from './evenement.passerelle';

/** Ce que l'utilisateur vient de faire. Envoyé par les layouts, les patterns et les features. */
export const evenementEvents = eventGroup({
  source: 'Événement',
  events: {
    ouvert: type<{ id: Id; cle?: string }>(),
    quitte: type<void>(),
    commandeDemandee: type<Commande>(),
    annulationDemandee: type<void>(),
    erreurFermee: type<void>(),
  },
});

/** Ce que la passerelle vient d'annoncer. Envoyé uniquement par `EvenementStore`. */
export const sessionEvents = eventGroup({
  source: 'Session',
  events: {
    evenementRecu: type<{ evenement: Evenement; acteur: Acteur }>(),
    /** Écart avec l'heure de référence, en ms. */
    decalageMesure: type<number>(),
    presenceRecue: type<{ presents: Id[] | null; postes: number }>(),
    connexionChangee: type<Connexion>(),
    accesRefuse: type<string>(),
    /** `avant` : l'événement tel qu'on le voyait en envoyant la commande. */
    commandeAcceptee: type<{ commande: Commande; version: number; avant: Evenement | null }>(),
    commandeRefusee: type<{ commande: Commande; message: string }>(),
  },
});
