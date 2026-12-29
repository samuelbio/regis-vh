import { computed, inject } from '@angular/core';
import { signalStore, withComputed, withState } from '@ngrx/signals';
import { Events, on, withEventHandlers, withReducer } from '@ngrx/signals/events';
import { peutPiloter, peutPreparer, type Acteur, type Evenement, type Id } from '@eventflow/domaine';
import { EMPTY, map, mergeMap, switchMap, timer } from 'rxjs';
import { evenementEvents, sessionEvents } from './evenement.events';
import type { Connexion } from './evenement.passerelle';
import { EvenementSession } from './evenement.session';

interface Etat {
  evenement: Evenement | null;
  acteur: Acteur | null;
  presents: Id[] | null;
  postes: number;
  decalage: number;
  connexion: Connexion;
  /** Accès impossible : on n'affiche plus l'événement. */
  refus: string;
  /** Message passager. */
  erreur: string;
}

const VIDE: Etat = { evenement: null, acteur: null, presents: null, postes: 0, decalage: 0, connexion: 'connexion', refus: '', erreur: '' };
const DUREE_ERREUR = 6_000;

/** L'événement ouvert, tel que cet appareil a le droit de le voir. */
export const EvenementStore = signalStore(
  { providedIn: 'root' },
  withState(VIDE),
  withComputed(({ evenement, acteur }) => {
    const droit = (peut: typeof peutPiloter) => () => {
      const e = evenement(), a = acteur();
      return !!e && !!a && peut(e, a);
    };
    return { peutPiloter: computed(droit(peutPiloter)), peutPreparer: computed(droit(peutPreparer)) };
  }),
  withReducer(
    on(evenementEvents.ouvert, evenementEvents.quitte, () => VIDE),
    on(sessionEvents.evenementRecu, ({ payload }) => ({ ...payload, refus: '' })),
    on(sessionEvents.decalageMesure, ({ payload: decalage }) => ({ decalage })),
    on(sessionEvents.presenceRecue, ({ payload }) => payload),
    on(sessionEvents.connexionChangee, ({ payload: connexion }) => ({ connexion })),
    on(sessionEvents.accesRefuse, ({ payload: refus }) => ({ refus, evenement: null, acteur: null })),
    on(sessionEvents.commandeRefusee, ({ payload }) => ({ erreur: payload.message })),
    on(evenementEvents.erreurFermee, () => ({ erreur: '' })),
  ),
  withEventHandlers((_, events = inject(Events), session = inject(EvenementSession)) => ({
    // switchMap : ouvrir un autre événement, ou quitter, ferme la session en cours.
    session$: events
      .on(evenementEvents.ouvert, evenementEvents.quitte)
      .pipe(switchMap(({ payload }) => (payload ? session.ouvrir(payload.id, payload.cle) : EMPTY))),
    // mergeMap : une commande lente ne doit jamais retenir un GO.
    commandes$: events.on(evenementEvents.commandeDemandee).pipe(mergeMap(({ payload }) => session.executer(payload))),
    effacerErreur$: events.on(sessionEvents.commandeRefusee).pipe(
      switchMap(() => timer(DUREE_ERREUR)),
      map(() => evenementEvents.erreurFermee()),
    ),
  })),
);
