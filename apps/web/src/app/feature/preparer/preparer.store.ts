import { computed, inject } from '@angular/core';
import { Router } from '@angular/router';
import { signalStore, withComputed, withState } from '@ngrx/signals';
import { Events, on, withEventHandlers, withReducer } from '@ngrx/signals/events';
import { COMMANDES_DU_DIRECT, creneauDe, dureeTotale, enMemeTemps, executer, lignesDePreparation, personneDe, regiesTenues, type Commande, type Evenement, type Id } from '@eventflow/domaine';
import { tap } from 'rxjs';
import { evenementEvents, sessionEvents } from '../../core/evenement/evenement.events';
import { EvenementStore } from '../../core/evenement/evenement.store';
import { echelleDe } from './echelle';
import { preparerEvents, type Cible, type FenetreOuverte, type Place } from './preparer.events';

interface Etat {
  sequenceId: Id;
  ouvertes: Id[];
  /** Vrai : la piste ne montre que la séquence choisie. */
  zoom: boolean;
  cible: Cible | null;
  qui: Place | null;
  fenetre: FenetreOuverte | null;
  largeur: number;
  /** Commandes parties, pas encore revenues. `version` : celle de l'événement qui les contiendra. */
  enAttente: { commande: Commande; version: number }[];
  apercu: Commande | null;
}

const VIDE: Etat = { sequenceId: '', ouvertes: [], zoom: false, cible: null, qui: null, fenetre: null, largeur: 1112, enAttente: [], apercu: null };
const FERME = { cible: null, qui: null, fenetre: null };
const avec = (liste: Id[], id: Id) => (liste.includes(id) ? liste : [...liste, id]);

/** Ce que montre l'écran Préparer. L'événement lui-même reste dans `EvenementStore`. */
export const PreparerStore = signalStore(
  withState(VIDE),
  withComputed(({ enAttente, apercu }, source = inject(EvenementStore)) => {
    // Les mêmes règles que la base : l'écran suit le doigt sans attendre le réseau, et ne promet rien d'impossible.
    const appliquer = (e: Evenement, c: Commande): Evenement => {
      try { return executer(e, c, source.acteur()!, { maintenant: 0, nouvelleCle: () => '' }); } catch { return e; }
    };
    const enregistre = computed(() => {
      const e = source.evenement();
      return e && enAttente().filter((x) => x.version > e.version).reduce((suite, { commande }) => appliquer(suite, commande), e);
    });
    return {
      enregistre,
      evenement: computed(() => {
        const e = enregistre(), c = apercu();
        return e && c ? appliquer(e, c) : e;
      }),
      enLigne: computed(() => source.connexion() !== 'hors-ligne'),
      organise: source.peutPreparer,
      /** Le déroulé est figé pendant le live. Les consignes et les personnes restent modifiables. */
      fige: computed(() => !!source.evenement()?.direct),
      mesRegies: computed(() => {
        const e = source.evenement(), a = source.acteur();
        return e && a?.type === 'personne' ? regiesTenues(e, a.personneId).map((r) => r.id) : [];
      }),
    };
  }),
  withComputed(({ evenement, enregistre, sequenceId, zoom, largeur, cible }) => {
    const lignes = computed(() => { const e = evenement(); return e ? lignesDePreparation(e) : []; });
    const courante = computed(() => lignes().find((l) => l.sequence.id === sequenceId()) ?? lignes()[0]);
    return {
      lignes,
      courante,
      // Sans l'aperçu : l'échelle ne doit pas bouger sous le doigt pendant qu'on étire une séquence.
      echelle: computed(() => {
        const e = enregistre()!, l = zoom() ? lignesDePreparation(e).find((x) => x.sequence.id === courante()?.sequence.id) : undefined;
        return l ? echelleDe(l.debut, l.debut + l.sequence.duree, largeur(), true) : echelleDe(e.debut, e.debut + dureeTotale(e), largeur(), false);
      }),
      choisie: computed(() => {
        const e = evenement(), c = cible(), ligne = lignes().find((l) => l.sequence.id === c?.sequenceId);
        const consigne = ligne?.sequence.consignes[c!.regieId]?.find((x) => x.id === c!.consigneId), regie = e?.regies.find((r) => r.id === c?.regieId);
        if (!e || !ligne || !consigne || !regie) return null;
        return { ligne, consigne, regie, creneau: creneauDe(consigne, ligne.sequence.duree), personne: personneDe(e, e.affectations[regie.id]), voisines: enMemeTemps(e, ligne.sequence, regie.id, consigne.debut) };
      }),
    };
  }),
  withReducer(
    on(preparerEvents.adresseLue, ({ payload: { sequenceId, regieId } }, etat) => {
      if (regieId) return { ...FERME, sequenceId, zoom: true, ouvertes: avec(etat.ouvertes, sequenceId), qui: { sequenceId, regieId } };
      return sequenceId === etat.sequenceId ? {} : { sequenceId, ouvertes: avec(etat.ouvertes, sequenceId) };
    }),
    on(preparerEvents.pisteMesuree, ({ payload: largeur }) => ({ largeur })),
    on(preparerEvents.zoomChange, ({ payload: zoom }, { ouvertes, sequenceId }) => ({ zoom, ouvertes: zoom ? avec(ouvertes, sequenceId) : ouvertes })),
    on(preparerEvents.sequenceBasculee, ({ payload: id }, { zoom, ouvertes, sequenceId }) => {
      const fermer = ouvertes.includes(id) && (!zoom || id === sequenceId);
      return { ...FERME, sequenceId: id, ouvertes: fermer ? ouvertes.filter((x) => x !== id) : avec(ouvertes, id) };
    }),
    on(preparerEvents.sequenceChoisie, ({ payload: id }, { ouvertes }) => ({ ...FERME, sequenceId: id, ouvertes: avec(ouvertes, id) })),
    on(preparerEvents.consigneChoisie, ({ payload: cible }, { sequenceId, ouvertes }) => ({ ...FERME, cible, sequenceId: cible?.sequenceId ?? sequenceId, ouvertes: cible ? avec(ouvertes, cible.sequenceId) : ouvertes })),
    on(preparerEvents.personneDemandee, ({ payload: qui }, { sequenceId }) => ({ ...FERME, qui, sequenceId: qui?.sequenceId ?? sequenceId })),
    on(preparerEvents.fenetreOuverte, ({ payload: fenetre }, { sequenceId }) => ({ ...FERME, fenetre, sequenceId: fenetre.sequenceId ?? sequenceId })),
    on(preparerEvents.fenetreFermee, () => ({ fenetre: null })),
    on(preparerEvents.apercuChange, ({ payload: apercu }) => ({ apercu })),

    on(evenementEvents.commandeDemandee, ({ payload: commande }, { enAttente }) => (COMMANDES_DU_DIRECT.has(commande.type) ? {} : { apercu: null, enAttente: [...enAttente, { commande, version: Infinity }] })),
    on(sessionEvents.commandeAcceptee, ({ payload: { commande, version } }, { enAttente }) => ({ enAttente: enAttente.map((x) => (x.commande === commande ? { commande, version } : x)) })),
    on(sessionEvents.commandeRefusee, ({ payload: { commande } }, { enAttente }) => ({ enAttente: enAttente.filter((x) => x.commande !== commande) })),
    on(sessionEvents.evenementRecu, ({ payload: { evenement } }, { enAttente }) => ({ enAttente: enAttente.filter((x) => x.version > evenement.version) })),
  ),
  withEventHandlers(({ sequenceId }, events = inject(Events), router = inject(Router)) => ({
    // La séquence choisie est dans l'adresse : recharger ou partager la page y revient.
    adresse$: events
      .on(preparerEvents.sequenceBasculee, preparerEvents.sequenceChoisie, preparerEvents.consigneChoisie, preparerEvents.personneDemandee, preparerEvents.fenetreOuverte)
      .pipe(tap(() => void router.navigate([], { queryParams: { sequence: sequenceId() }, replaceUrl: true }))),
  })),
);
