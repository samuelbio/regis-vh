import { type } from '@ngrx/signals';
import { eventGroup } from '@ngrx/signals/events';
import type { Acces, Id } from '@eventflow/domaine';

export const rejoindreEvents = eventGroup({
  source: 'Rejoindre',
  events: {
    affiche: type<void>(),
    codeSoumis: type<string>(),
    codeModifie: type<void>(),
    /** « Ce n'est pas moi » */
    accesRefuse: type<Id>(),
  },
});

export const rejoindreApiEvents = eventGroup({
  source: 'Rejoindre API',
  events: {
    accesGardesRecus: type<Acces[]>(),
    accesTrouve: type<Acces>(),
    codeRefuse: type<string>(),
  },
});
