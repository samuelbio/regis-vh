import '@angular/compiler';
import { createEnvironmentInjector, type EnvironmentInjector, Injector } from '@angular/core';
import { Dispatcher, provideDispatcher } from '@ngrx/signals/events';
import { ErreurMetier, executer, exempleConcert, MAITRE, type Commande } from '@eventflow/domaine';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { evenementEvents, sessionEvents } from './evenement.events';
import { PASSERELLE, type Ecouteur, type PasserelleEvenements } from './evenement.passerelle';
import { EvenementSession } from './evenement.session';
import { EvenementStore } from './evenement.store';

const concert = exempleConcert('e1', { maintenant: 0, nouvelleCle: () => 'cle' });
const GO: Commande = { type: 'go', attendu: null };

/** Une passerelle pilotée par le test : `reseau` joue le rôle du serveur. */
function monter() {
  let reseau!: Ecouteur;
  const fermer = vi.fn(), executer = vi.fn<(c: Commande) => Promise<number>>().mockResolvedValue(2);
  const observer = vi.fn((_id: string, _cle: string | undefined, ecouteur: Ecouteur) => { reseau = ecouteur; return { executer, fermer }; });
  const passerelle = { observer } as unknown as PasserelleEvenements;
  const injecteur = createEnvironmentInjector([provideDispatcher(), EvenementSession, EvenementStore, { provide: PASSERELLE, useValue: passerelle }], Injector.NULL as EnvironmentInjector);
  const store = injecteur.get(EvenementStore), dispatcher = injecteur.get(Dispatcher);
  return { store, dispatcher, observer, executer, fermer, reseau: () => reseau, injecteur };
}

describe('EvenementStore', () => {
  let t: ReturnType<typeof monter>;
  beforeEach(() => { vi.useFakeTimers(); t = monter(); });
  afterEach(() => { t.injecteur.destroy(); vi.useRealTimers(); });

  it('ouvre une session et reçoit l’événement', () => {
    t.dispatcher.dispatch(evenementEvents.ouvert({ id: 'e1', cle: 'k' }));
    expect(t.observer).toHaveBeenCalledWith('e1', 'k', expect.anything());
    expect(t.store.connexion()).toBe('connexion');

    t.reseau().recu(concert, MAITRE);
    t.reseau().connexion('en-ligne');
    expect(t.store.evenement()).toEqual(concert);
    expect(t.store.connexion()).toBe('en-ligne');
    expect(t.store.peutPreparer()).toBe(true);
  });

  it('ferme la session et oublie l’événement quand on quitte', () => {
    t.dispatcher.dispatch(evenementEvents.ouvert({ id: 'e1' }));
    t.reseau().recu(concert, MAITRE);
    t.dispatcher.dispatch(evenementEvents.quitte());
    expect(t.fermer).toHaveBeenCalledOnce();
    expect(t.store.evenement()).toBeNull();
  });

  it('ferme la session précédente quand on ouvre un autre événement', () => {
    t.dispatcher.dispatch(evenementEvents.ouvert({ id: 'e1' }));
    t.dispatcher.dispatch(evenementEvents.ouvert({ id: 'e2' }));
    expect(t.fermer).toHaveBeenCalledOnce();
  });

  it('cache l’événement quand l’accès est refusé', () => {
    t.dispatcher.dispatch(evenementEvents.ouvert({ id: 'e1' }));
    t.reseau().recu(concert, MAITRE);
    t.reseau().refus('Lien refusé');
    expect(t.store.evenement()).toBeNull();
    expect(t.store.refus()).toBe('Lien refusé');
  });

  it('montre un refus de commande, puis l’efface, et continue d’écouter', async () => {
    t.dispatcher.dispatch(evenementEvents.ouvert({ id: 'e1' }));
    t.executer.mockRejectedValueOnce(new ErreurMetier('Pas le droit'));
    t.dispatcher.dispatch(evenementEvents.commandeDemandee(GO));
    await vi.advanceTimersByTimeAsync(0);
    expect(t.store.erreur()).toBe('Pas le droit');
    await vi.advanceTimersByTimeAsync(6_000);
    expect(t.store.erreur()).toBe('');

    t.dispatcher.dispatch(evenementEvents.commandeDemandee(GO));
    expect(t.executer).toHaveBeenCalledTimes(2);
  });

  it('n’attend pas une commande lente pour envoyer la suivante', () => {
    t.dispatcher.dispatch(evenementEvents.ouvert({ id: 'e1' }));
    t.executer.mockReturnValue(new Promise(() => undefined));
    t.dispatcher.dispatch(evenementEvents.commandeDemandee({ type: 'ajuster', minutes: 1 }));
    t.dispatcher.dispatch(evenementEvents.commandeDemandee(GO));
    expect(t.executer).toHaveBeenLastCalledWith(GO);
  });

  it('refuse une commande quand rien n’est ouvert', async () => {
    t.dispatcher.dispatch(evenementEvents.commandeDemandee(GO));
    await vi.advanceTimersByTimeAsync(0);
    expect(t.executer).not.toHaveBeenCalled();
    expect(t.store.erreur()).toBe('Aucun événement n’est ouvert.');
  });

  describe('annuler', () => {
    const renommer = (nom: string): Commande => ({ type: 'modifierSequence', sequenceId: 's1', nom });
    /** Le serveur applique la commande et prévient tout le monde. */
    const serveur = () => {
      let e = concert;
      t.executer.mockImplementation(async (c) => { e = executer(e, c, MAITRE, { maintenant: 0, nouvelleCle: () => 'neuf' }); t.reseau().recu(e, MAITRE); return e.version; });
      t.dispatcher.dispatch(evenementEvents.ouvert({ id: 'e1' }));
      t.reseau().recu(concert, MAITRE);
      return { ailleurs: (c: Commande) => { e = executer(e, c, MAITRE, { maintenant: 0, nouvelleCle: () => 'x' }); t.reseau().recu(e, MAITRE); } };
    };
    const demander = async (e: Parameters<typeof t.dispatcher.dispatch>[0]) => { t.dispatcher.dispatch(e); await vi.advanceTimersByTimeAsync(0); };
    const nom = () => t.store.evenement()!.sequences[0].nom;

    it('défait les gestes un par un, dans l’ordre inverse', async () => {
      serveur();
      const depart = nom();
      t.dispatcher.dispatch(evenementEvents.commandeDemandee(renommer('Un')));
      await demander(evenementEvents.commandeDemandee(renommer('Deux')));
      expect([nom(), t.store.annulable()]).toEqual(['Deux', true]);
      await demander(evenementEvents.annulationDemandee());
      expect([nom(), t.store.annulable()]).toEqual(['Un', true]);
      await demander(evenementEvents.annulationDemandee());
      expect([nom(), t.store.annulable()]).toEqual([depart, false]);
    });

    it('n’efface pas le travail de quelqu’un d’autre', async () => {
      const { ailleurs } = serveur();
      await demander(evenementEvents.commandeDemandee(renommer('Un')));
      ailleurs({ type: 'modifierSequence', sequenceId: 's2', nom: 'Ailleurs' });
      expect(t.store.annulable()).toBe(false);
    });

    it('ne ressuscite pas un ancien code', async () => {
      serveur();
      await demander(evenementEvents.commandeDemandee(renommer('Un')));
      await demander(evenementEvents.commandeDemandee({ type: 'renouvelerCode', personneId: 'p1' }));
      expect(t.store.annulable()).toBe(false);
    });
  });

  it('enregistre la présence', () => {
    t.dispatcher.dispatch(sessionEvents.presenceRecue({ presents: ['p1'], postes: 3 }));
    expect([t.store.presents(), t.store.postes()]).toEqual([['p1'], 3]);
  });
});
