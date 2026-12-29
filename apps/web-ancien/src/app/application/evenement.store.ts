import { computed, inject } from '@angular/core';
import { patchState, signalStore, withComputed, withMethods, withState } from '@ngrx/signals';
import { ErreurMetier, peutPiloter, peutPreparer, personneDe, regiesSansPersonne, regiesTenues, vueDirect, type Acteur, type Commande, type Evenement, type Id, type Preparation } from '@eventflow/domaine';
import { Horloge } from './horloge';
import { PASSERELLE, type Connexion, type Session } from './ports';

interface Etat {
  evenement: Evenement | null;
  acteur: Acteur | null;
  presents: Id[] | null;
  postes: number;
  connexion: Connexion;
  /** Accès impossible : on n'affiche plus l'événement. */
  refus: string;
  /** Message passager. */
  erreur: string;
  pile: { avant: Preparation; version: number }[];
}

const VIDE: Etat = { evenement: null, acteur: null, presents: null, postes: 0, connexion: 'connexion', refus: '', erreur: '', pile: [] };

const preparationDe = ({ nom, date, lieu, debut, regies, personnes, affectations, sequences }: Evenement): Preparation => ({ nom, date, lieu, debut, regies, personnes, affectations, sequences });

/** L'événement ouvert, tel que cet appareil a le droit de le voir. */
export const EvenementStore = signalStore(
  { providedIn: 'root' },
  withState(VIDE),
  withComputed(({ evenement, acteur, presents, pile }, horloge = inject(Horloge)) => {
    const droit = (f: typeof peutPiloter) => () => { const e = evenement(), a = acteur(); return !!e && !!a && f(e, a); };
    return {
      vue: computed(() => { const e = evenement(); return e && vueDirect(e, horloge.maintenant()); }),
      peutPiloter: computed(droit(peutPiloter)),
      peutPreparer: computed(droit(peutPreparer)),
      moi: computed(() => { const e = evenement(), a = acteur(); return e && a?.type === 'personne' ? (personneDe(e, a.personneId) ?? null) : null; }),
      mesRegies: computed(() => { const e = evenement(), a = acteur(); return e && a?.type === 'personne' ? regiesTenues(e, a.personneId) : []; }),
      regiesVides: computed(() => { const e = evenement(); return e ? regiesSansPersonne(e) : []; }),
      annulable: computed(() => pile().length > 0 && !evenement()?.direct),
      absent: computed(() => (id: Id | undefined) => !!id && !!presents() && !presents()!.includes(id)),
    };
  }),
  withMethods((store, passerelle = inject(PASSERELLE), horloge = inject(Horloge)) => {
    let session: Session | null = null, minuteur = 0;

    const signaler = (e: unknown) => {
      if (!(e instanceof ErreurMetier)) console.error(e);
      patchState(store, { erreur: e instanceof ErreurMetier ? e.message : 'Une erreur inattendue s’est produite.' });
      clearTimeout(minuteur);
      minuteur = window.setTimeout(() => patchState(store, { erreur: '' }), 6_000);
    };
    const fermer = () => { session?.fermer(); session = null; patchState(store, VIDE); };

    /** Pour le live et les actions qu'on n'annule pas. Rend vrai si c'est passé. */
    const executer = async (c: Commande): Promise<boolean> => {
      if (!session) return false;
      try { await session.executer(c); return true; } catch (e) { signaler(e); return false; }
    };

    return {
      ouvrir(id: Id, cle?: string): void {
        fermer();
        session = passerelle.observer(id, cle, {
          recu: (evenement, acteur) => { horloge.rafraichir(); patchState(store, { evenement, acteur, refus: '' }); },
          decalage: (ms) => horloge.recaler(ms),
          presence: (presents, postes) => patchState(store, { presents, postes }),
          connexion: (connexion) => patchState(store, { connexion }),
          refus: (refus) => patchState(store, { refus, evenement: null }),
        });
      },
      fermer,
      executer,
      /** Comme `executer`, mais « Annuler » saura revenir en arrière. */
      async preparer(...commandes: Commande[]): Promise<boolean> {
        const e = store.evenement();
        if (!session || !e) return false;
        const avant = preparationDe(e);
        let version = 0;
        try {
          for (const c of commandes) version = await session.executer(c);
        } catch (x) { signaler(x); if (!version) return false; }
        if (version !== e.version) patchState(store, ({ pile }) => ({ pile: [...pile, { avant, version }].slice(-50) }));
        return true;
      },
      async annuler(): Promise<void> {
        const derniere = store.pile().at(-1);
        if (!session || !derniere) return;
        try {
          const version = await session.executer({ type: 'restaurerPreparation', siVersion: derniere.version, preparation: derniere.avant });
          // L'état restauré est celui d'après le geste précédent : lui aussi redevient annulable.
          patchState(store, ({ pile }) => ({ pile: pile.slice(0, -1).map((p, i, l) => (i === l.length - 1 ? { ...p, version } : p)) }));
        } catch (e) { patchState(store, { pile: [] }); signaler(e); }
      },
      effacerErreur: () => patchState(store, { erreur: '' }),
      signaler,
    };
  }),
);
