import '@angular/compiler';
import { createEnvironmentInjector, type EnvironmentInjector, Injector } from '@angular/core';
import { Router } from '@angular/router';
import { Dispatcher, provideDispatcher } from '@ngrx/signals/events';
import { creerEvenement, ErreurMetier, type ChangementsEvenement, type Evenement, type NouvelEvenement } from '@eventflow/domaine';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PASSERELLE, type PasserelleEvenements } from '../../core/evenement/evenement.passerelle';
import { accueilEvents } from './accueil.events';
import { AccueilStore } from './accueil.store';

const nouveau = (nom: string, date = ''): Omit<NouvelEvenement, 'id'> => ({ nom, type: 'Concert', date, createur: 'Sam', regies: ['Son'] });
const evenement = (id: string, nom: string, date = ''): Evenement => creerEvenement({ ...nouveau(nom, date), id }, { maintenant: 0, nouvelleCle: () => 'cle' });

function monter() {
  const navigate = vi.fn();
  const passerelle = {
    lister: vi.fn(async () => [evenement('a', 'Ancien', '2020-01-01'), evenement('b', 'Bientôt', '2099-05-01')]),
    creer: vi.fn(async (n: Omit<NouvelEvenement, 'id'>) => evenement('c', n.nom, n.date)),
    modifier: vi.fn(async (id: string, c: ChangementsEvenement) => evenement(id, c.nom ?? 'x', c.date)),
    supprimer: vi.fn(async () => undefined),
  };
  const injecteur = createEnvironmentInjector(
    [provideDispatcher(), AccueilStore, { provide: PASSERELLE, useValue: passerelle as unknown as PasserelleEvenements }, { provide: Router, useValue: { navigate } }],
    Injector.NULL as EnvironmentInjector,
  );
  const store = injecteur.get(AccueilStore), dispatcher = injecteur.get(Dispatcher);
  /** Envoie un événement, puis laisse la passerelle répondre. */
  const envoyer = async (e: Parameters<typeof dispatcher.dispatch>[0]) => { dispatcher.dispatch(e); await vi.advanceTimersByTimeAsync(0); };
  return { store, passerelle, navigate, envoyer, injecteur };
}

describe('AccueilStore', () => {
  let t: ReturnType<typeof monter>;
  beforeEach(async () => { vi.useFakeTimers(); t = monter(); await t.envoyer(accueilEvents.affiche()); });
  afterEach(() => { t.injecteur.destroy(); vi.useRealTimers(); });
  const noms = () => t.store.evenements()?.map((e) => e.nom);

  it('charge la liste, la range et retrouve le prénom', () => {
    expect(t.store.ranges().aVenir.map((e) => e.nom)).toEqual(['Bientôt']);
    expect(t.store.ranges().passes.map((e) => e.nom)).toEqual(['Ancien']);
    expect(t.store.prenom()).toBe('Sam');
  });

  it('crée un événement, puis ouvre sa préparation', async () => {
    await t.envoyer(accueilEvents.creationDemandee(nouveau('Gala', '2099-01-01')));
    expect(t.navigate).toHaveBeenCalledExactlyOnceWith(['/e', 'c', 'preparer']);
    expect(t.store.occupe()).toBe(true);
  });

  it('un double clic ne crée qu’un événement', async () => {
    void t.envoyer(accueilEvents.creationDemandee(nouveau('Gala')));
    await t.envoyer(accueilEvents.creationDemandee(nouveau('Gala')));
    expect(t.passerelle.creer).toHaveBeenCalledOnce();
  });

  it('montre un refus, l’efface, et accepte l’essai suivant', async () => {
    t.passerelle.creer.mockRejectedValueOnce(new ErreurMetier('Refusé'));
    await t.envoyer(accueilEvents.creationDemandee(nouveau('Gala')));
    expect([t.store.erreur(), t.store.occupe()]).toEqual(['Refusé', false]);
    expect(t.navigate).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(6_000);
    expect(t.store.erreur()).toBe('');
    await t.envoyer(accueilEvents.creationDemandee(nouveau('Gala')));
    expect(t.navigate).toHaveBeenCalledOnce();
  });

  it('modifie la date et referme la fiche', async () => {
    await t.envoyer(accueilEvents.editionOuverte('a'));
    await t.envoyer(accueilEvents.modificationDemandee({ id: 'a', changements: { nom: 'Ancien', date: '2099-12-31' } }));
    expect(t.store.enEdition()).toBe('');
    expect(t.store.ranges().aVenir.map((e) => e.id)).toEqual(['b', 'a']);
  });

  it('garde la fiche ouverte si la modification échoue', async () => {
    t.passerelle.modifier.mockRejectedValueOnce(new ErreurMetier('Le show est ouvert'));
    await t.envoyer(accueilEvents.editionOuverte('a'));
    await t.envoyer(accueilEvents.modificationDemandee({ id: 'a', changements: { debut: 0 } }));
    expect([t.store.enEdition(), t.store.erreur()]).toEqual(['a', 'Le show est ouvert']);
  });

  it('supprime, et garde l’événement si le serveur refuse', async () => {
    t.passerelle.supprimer.mockRejectedValueOnce(new ErreurMetier('Non'));
    await t.envoyer(accueilEvents.suppressionDemandee('a'));
    expect(noms()).toEqual(['Ancien', 'Bientôt']);
    await t.envoyer(accueilEvents.suppressionDemandee('a'));
    expect(noms()).toEqual(['Bientôt']);
  });

  it('explique pourquoi la liste ne s’affiche pas, puis réessaie', async () => {
    t.passerelle.lister.mockRejectedValueOnce(new ErreurMetier('Ouvre le lien que tu as reçu'));
    await t.envoyer(accueilEvents.affiche());
    expect([t.store.indisponible(), t.store.evenements()]).toEqual(['Ouvre le lien que tu as reçu', null]);
    await t.envoyer(accueilEvents.affiche());
    expect([t.store.indisponible(), noms()?.length]).toEqual(['', 2]);
  });
});
