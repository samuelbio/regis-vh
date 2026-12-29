import { computed, inject } from '@angular/core';
import { signalStore, withComputed, withState } from '@ngrx/signals';
import { Events, on, withEventHandlers, withReducer } from '@ngrx/signals/events';
import { COMMANDES_DU_DIRECT, peutPiloter, peutPreparer, preparationDe, type Acteur, type Evenement, type Id, type Preparation, type TypeCommande } from '@eventflow/domaine';
import { concatMap, EMPTY, filter, map, mergeMap, of, switchMap, timer } from 'rxjs';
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
  /** Ce que « Annuler » peut défaire : l'état d'avant, et la version obtenue. Le plus récent à la fin. */
  pile: { avant: Preparation; version: number }[];
}

const VIDE: Etat = { evenement: null, acteur: null, presents: null, postes: 0, decalage: 0, connexion: 'connexion', refus: '', erreur: '', pile: [] };
const DUREE_ERREUR = 6_000;
const PILE_MAX = 50;
/** Annuler ne doit pas ressusciter un code qu'on vient de changer. */
const SANS_RETOUR: ReadonlySet<TypeCommande> = new Set<TypeCommande>([...COMMANDES_DU_DIRECT, 'renouvelerCode', 'noterInvitation', 'accepterInvitation']);

/** L'événement ouvert, tel que cet appareil a le droit de le voir. */
export const EvenementStore = signalStore(
  { providedIn: 'root' },
  withState(VIDE),
  withComputed(({ evenement, acteur, pile }) => {
    const droit = (peut: typeof peutPiloter) => () => {
      const e = evenement(), a = acteur();
      return !!e && !!a && peut(e, a);
    };
    return {
      peutPiloter: computed(droit(peutPiloter)),
      peutPreparer: computed(droit(peutPreparer)),
      /** Faux dès que quelqu'un d'autre a modifié l'événement : on n'efface pas son travail. */
      annulable: computed(() => !evenement()?.direct && !!pile().length && pile().at(-1)?.version === evenement()?.version),
    };
  }),
  withReducer(
    on(evenementEvents.ouvert, evenementEvents.quitte, () => VIDE),
    on(sessionEvents.evenementRecu, ({ payload }) => ({ ...payload, refus: '' })),
    on(sessionEvents.decalageMesure, ({ payload: decalage }) => ({ decalage })),
    on(sessionEvents.presenceRecue, ({ payload }) => payload),
    on(sessionEvents.connexionChangee, ({ payload: connexion }) => ({ connexion })),
    on(sessionEvents.accesRefuse, ({ payload: refus }) => ({ refus, evenement: null, acteur: null })),
    on(sessionEvents.commandeAcceptee, ({ payload: { commande, version, avant } }, { pile }) => {
      if (commande.type === 'restaurerPreparation') {
        // L'état restauré est celui d'après le geste précédent : lui aussi redevient annulable.
        return { pile: pile.slice(0, -1).map((p, i, l) => (i === l.length - 1 ? { ...p, version } : p)) };
      }
      if (version === avant?.version) return {};
      // Un écart de plus d'une version : quelqu'un a écrit entre-temps, et revenir en arrière l'effacerait.
      if (SANS_RETOUR.has(commande.type) || version !== (avant?.version ?? NaN) + 1) return { pile: [] };
      return { pile: [...pile, { avant: preparationDe(avant!), version }].slice(-PILE_MAX) };
    }),
    on(sessionEvents.commandeRefusee, ({ payload }) => ({ erreur: payload.message })),
    on(evenementEvents.erreurFermee, () => ({ erreur: '' })),
  ),
  withEventHandlers((store, events = inject(Events), session = inject(EvenementSession)) => ({
    // switchMap : ouvrir un autre événement, ou quitter, ferme la session en cours.
    session$: events
      .on(evenementEvents.ouvert, evenementEvents.quitte)
      .pipe(switchMap(({ payload }) => (payload ? session.ouvrir(payload.id, payload.cle) : EMPTY))),
    // mergeMap : une commande lente ne doit jamais retenir un GO.
    direct$: events.on(evenementEvents.commandeDemandee).pipe(filter(({ payload }) => COMMANDES_DU_DIRECT.has(payload.type)), mergeMap(({ payload }) => session.executer(payload))),
    // concatMap : la préparation s'enregistre dans l'ordre. Changer d'événement vide la file.
    preparation$: events.on(evenementEvents.ouvert, evenementEvents.quitte).pipe(
      switchMap(() => events.on(evenementEvents.commandeDemandee).pipe(
        filter(({ payload }) => !COMMANDES_DU_DIRECT.has(payload.type)),
        concatMap(({ payload }) => session.executer(payload, store.evenement())),
      )),
    ),
    annuler$: events.on(evenementEvents.annulationDemandee).pipe(
      switchMap(() => {
        const derniere = store.annulable() ? store.pile().at(-1) : undefined;
        return derniere ? of(evenementEvents.commandeDemandee({ type: 'restaurerPreparation', siVersion: derniere.version, preparation: derniere.avant })) : EMPTY;
      }),
    ),
    effacerErreur$: events.on(sessionEvents.commandeRefusee).pipe(
      switchMap(() => timer(DUREE_ERREUR)),
      map(() => evenementEvents.erreurFermee()),
    ),
  })),
);
