import { inject } from '@angular/core';
import { signalStore, withState } from '@ngrx/signals';
import { Events, on, withEventHandlers, withReducer } from '@ngrx/signals/events';
import { catchError, from, map, of, switchMap } from 'rxjs';
import { PASSERELLE } from '../../core/evenement/evenement.passerelle';
import { equipeApiEvents, equipeEvents } from './equipe.events';

/** Ce que l'équipe a besoin de savoir en plus de l'événement ouvert : l'adresse à donner avec les codes. */
export const EquipeStore = signalStore(
  withState({ adresse: location.origin }),
  withReducer(on(equipeApiEvents.adresseRecue, ({ payload: adresse }) => ({ adresse }))),
  withEventHandlers((_, events = inject(Events), passerelle = inject(PASSERELLE)) => ({
    adresse$: events.on(equipeEvents.affiche).pipe(
      switchMap(() => from(passerelle.adresses()).pipe(
        map(([adresse]) => equipeApiEvents.adresseRecue(adresse ?? location.origin)),
        catchError(() => of(equipeApiEvents.adresseRecue(location.origin))),
      )),
    ),
  })),
);
