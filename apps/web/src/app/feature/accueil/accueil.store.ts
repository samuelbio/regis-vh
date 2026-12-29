import { computed, inject } from '@angular/core';
import { Router } from '@angular/router';
import { signalStore, withComputed, withState } from '@ngrx/signals';
import { type EventCreator, Events, on, withEventHandlers, withReducer } from '@ngrx/signals/events';
import { ErreurMetier, rangerEvenements, type Evenement, type Id } from '@eventflow/domaine';
import { catchError, concatMap, exhaustMap, from, map, mergeMap, of, switchMap, tap, timer } from 'rxjs';
import { PASSERELLE } from '../../core/evenement/evenement.passerelle';
import { accueilApiEvents, accueilEvents } from './accueil.events';

interface Etat {
  /** `null` tant que la liste n'est pas arrivée. */
  evenements: Evenement[] | null;
  /** Pourquoi la liste ne peut pas s'afficher. */
  indisponible: string;
  /** Une création est en route. Reste vrai jusqu'à l'ouverture : un clic de trop ne crée rien. */
  occupe: boolean;
  /** Événement dont la fiche est ouverte. */
  enEdition: Id;
  /** Ce qui vient de réussir. */
  annonce: string;
  /** Message passager. */
  erreur: string;
}

const VIDE: Etat = { evenements: null, indisponible: '', occupe: false, enEdition: '', annonce: '', erreur: '' };
const DUREE_ERREUR = 6_000;

const enErreur = (evenement: EventCreator<string, string>) => (e: unknown) => {
  if (!(e instanceof ErreurMetier)) console.error(e);
  return of(evenement(e instanceof ErreurMetier ? e.message : 'Une erreur inattendue s’est produite.'));
};
const echec = enErreur(accueilApiEvents.demandeEchouee);

export const AccueilStore = signalStore(
  withState(VIDE),
  withComputed(({ evenements }) => ({
    ranges: computed(() => rangerEvenements(evenements() ?? [], Date.now())),
    /** Prénom déjà donné lors d'une création précédente. */
    prenom: computed(() => {
      const moi = evenements()?.findLast((e) => e.personnes[0]?.id === 'moi' && e.personnes[0].prenom !== 'Moi');
      return moi?.personnes[0].prenom ?? '';
    }),
  })),
  withReducer(
    on(accueilEvents.affiche, () => ({ indisponible: '', erreur: '', annonce: '', occupe: false, enEdition: '' })),
    on(accueilApiEvents.listeRecue, ({ payload: evenements }) => ({ evenements })),
    on(accueilApiEvents.listeIndisponible, ({ payload: indisponible }) => ({ indisponible, evenements: null })),

    on(accueilEvents.exempleDemande, accueilEvents.creationDemandee, () => ({ occupe: true, erreur: '', annonce: '' })),

    on(accueilEvents.editionOuverte, ({ payload: enEdition }) => ({ enEdition, annonce: '' })),
    on(accueilEvents.editionFermee, () => ({ enEdition: '' })),
    on(accueilApiEvents.evenementModifie, ({ payload: e }, { evenements, enEdition }) => ({
      evenements: evenements?.map((x) => (x.id === e.id ? e : x)) ?? null,
      enEdition: enEdition === e.id ? '' : enEdition,
      annonce: `« ${e.nom} » est à jour.`,
    })),
    on(accueilApiEvents.evenementSupprime, ({ payload: id }, { evenements }) => ({
      evenements: evenements?.filter((e) => e.id !== id) ?? null,
      annonce: `« ${evenements?.find((e) => e.id === id)?.nom ?? 'L’événement'} » est supprimé.`,
    })),

    on(accueilApiEvents.demandeEchouee, ({ payload: erreur }) => ({ erreur, occupe: false })),
    on(accueilEvents.erreurFermee, () => ({ erreur: '' })),
  ),
  withEventHandlers((_, events = inject(Events), passerelle = inject(PASSERELLE), router = inject(Router)) => ({
    // catchError reste dans le flux interne : une erreur ne doit pas couper l'écoute.
    charger$: events
      .on(accueilEvents.affiche)
      .pipe(switchMap(() => from(passerelle.lister()).pipe(map((l) => accueilApiEvents.listeRecue(l)), catchError(enErreur(accueilApiEvents.listeIndisponible))))),
    creerExemple$: events
      .on(accueilEvents.exempleDemande)
      .pipe(exhaustMap(() => from(passerelle.creerExemple()).pipe(map((e) => accueilApiEvents.evenementCree(e)), catchError(echec)))),
    // exhaustMap : un double clic ne crée pas deux événements.
    creer$: events
      .on(accueilEvents.creationDemandee)
      .pipe(exhaustMap(({ payload }) => from(passerelle.creer(payload)).pipe(map((e) => accueilApiEvents.evenementCree(e)), catchError(echec)))),
    preparer$: events.on(accueilApiEvents.evenementCree).pipe(tap(({ payload }) => void router.navigate(['/e', payload.id, 'preparer']))),
    // concatMap : deux modifications de la même fiche s'enregistrent dans l'ordre.
    modifier$: events
      .on(accueilEvents.modificationDemandee)
      .pipe(concatMap(({ payload: { id, changements } }) => from(passerelle.modifier(id, changements)).pipe(map((e) => accueilApiEvents.evenementModifie(e)), catchError(echec)))),
    supprimer$: events
      .on(accueilEvents.suppressionDemandee)
      .pipe(mergeMap(({ payload: id }) => from(passerelle.supprimer(id)).pipe(map(() => accueilApiEvents.evenementSupprime(id)), catchError(echec)))),
    effacerErreur$: events.on(accueilApiEvents.demandeEchouee).pipe(
      switchMap(() => timer(DUREE_ERREUR)),
      map(() => accueilEvents.erreurFermee()),
    ),
  })),
);
