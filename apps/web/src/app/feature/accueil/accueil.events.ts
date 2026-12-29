import { type } from '@ngrx/signals';
import { eventGroup } from '@ngrx/signals/events';
import type { ChangementsEvenement, Evenement, Id, NouvelEvenement } from '@eventflow/domaine';

export const accueilEvents = eventGroup({
  source: 'Accueil',
  events: {
    affiche: type<void>(),
    exempleDemande: type<void>(),
    creationDemandee: type<Omit<NouvelEvenement, 'id'>>(),
    editionOuverte: type<Id>(),
    editionFermee: type<void>(),
    modificationDemandee: type<{ id: Id; changements: ChangementsEvenement }>(),
    suppressionDemandee: type<Id>(),
    erreurFermee: type<void>(),
  },
});

export const accueilApiEvents = eventGroup({
  source: 'Accueil API',
  events: {
    listeRecue: type<Evenement[]>(),
    listeIndisponible: type<string>(),
    evenementCree: type<Evenement>(),
    evenementModifie: type<Evenement>(),
    evenementSupprime: type<Id>(),
    demandeEchouee: type<string>(),
  },
});
