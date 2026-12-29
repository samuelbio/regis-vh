import { inject } from '@angular/core';
import { signalStore, withState } from '@ngrx/signals';
import { Events, on, withEventHandlers, withReducer } from '@ngrx/signals/events';
import { ErreurMetier, type Acces } from '@eventflow/domaine';
import { catchError, exhaustMap, from, map, of, switchMap } from 'rxjs';
import { PASSERELLE } from '../../core/evenement/evenement.passerelle';
import { rejoindreApiEvents, rejoindreEvents } from './rejoindre.events';

interface Etat {
  /** L'événement qu'ouvre le code. */
  trouve: Acces | null;
  /** Déjà ouverts sur cet appareil. */
  gardes: Acces[];
  occupe: boolean;
  erreur: string;
}

const VIDE: Etat = { trouve: null, gardes: [], occupe: false, erreur: '' };

export const RejoindreStore = signalStore(
  withState(VIDE),
  withReducer(
    on(rejoindreEvents.affiche, () => VIDE),
    on(rejoindreApiEvents.accesGardesRecus, ({ payload: gardes }) => ({ gardes })),
    on(rejoindreEvents.codeSoumis, () => ({ occupe: true, erreur: '' })),
    on(rejoindreEvents.codeModifie, () => ({ erreur: '' })),
    on(rejoindreApiEvents.accesTrouve, ({ payload: trouve }) => ({ trouve, occupe: false })),
    on(rejoindreApiEvents.codeRefuse, ({ payload: erreur }) => ({ erreur, occupe: false })),
    on(rejoindreEvents.accesRefuse, () => ({ trouve: null })),
  ),
  withEventHandlers((_, events = inject(Events), passerelle = inject(PASSERELLE)) => ({
    gardes$: events.on(rejoindreEvents.affiche).pipe(switchMap(() => from(passerelle.mesAcces()).pipe(map((l) => rejoindreApiEvents.accesGardesRecus(l))))),
    verifier$: events.on(rejoindreEvents.codeSoumis).pipe(
      exhaustMap(({ payload }) => from(passerelle.rejoindre(payload)).pipe(
        map((a) => rejoindreApiEvents.accesTrouve(a)),
        catchError((e: unknown) => {
          if (!(e instanceof ErreurMetier)) console.error(e);
          return of(rejoindreApiEvents.codeRefuse(e instanceof ErreurMetier ? e.message : 'Une erreur inattendue s’est produite.'));
        }),
      )),
    ),
    oublier$: events.on(rejoindreEvents.accesRefuse).pipe(
      switchMap(({ payload }) => from(passerelle.oublierAcces(payload).then(() => passerelle.mesAcces())).pipe(map((l) => rejoindreApiEvents.accesGardesRecus(l)))),
    ),
  })),
);
