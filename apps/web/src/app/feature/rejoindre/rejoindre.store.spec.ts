import '@angular/compiler';
import { createEnvironmentInjector, type EnvironmentInjector, Injector } from '@angular/core';
import { Dispatcher, provideDispatcher } from '@ngrx/signals/events';
import { ErreurMetier, type Acces } from '@eventflow/domaine';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PASSERELLE, type PasserelleEvenements } from '../../core/evenement/evenement.passerelle';
import { rejoindreEvents } from './rejoindre.events';
import { RejoindreStore } from './rejoindre.store';

const ACCES: Acces = { id: 'a', cle: 'K7PM4XQ2', nom: 'Gala', date: '2099-01-01', prenom: 'Inès', regies: ['Vidéo'] };

describe('RejoindreStore', () => {
  const passerelle = { mesAcces: vi.fn(async () => [ACCES]), rejoindre: vi.fn(async (_: string) => ACCES), oublierAcces: vi.fn(async () => undefined) };
  let injecteur: EnvironmentInjector, store: InstanceType<typeof RejoindreStore>;
  const envoyer = async (e: Parameters<Dispatcher['dispatch']>[0]) => { injecteur.get(Dispatcher).dispatch(e); await new Promise((r) => setTimeout(r)); };

  beforeEach(async () => {
    vi.clearAllMocks();
    injecteur = createEnvironmentInjector([provideDispatcher(), RejoindreStore, { provide: PASSERELLE, useValue: passerelle as unknown as PasserelleEvenements }], Injector.NULL as EnvironmentInjector);
    store = injecteur.get(RejoindreStore);
    await envoyer(rejoindreEvents.affiche());
  });
  afterEach(() => injecteur.destroy());

  it('propose les événements déjà ouverts sur l’appareil', () => expect(store.gardes()).toEqual([ACCES]));

  it('montre l’événement que le code ouvre', async () => {
    await envoyer(rejoindreEvents.codeSoumis('K7PM-4XQ2'));
    expect([store.trouve(), store.occupe()]).toEqual([ACCES, false]);
  });

  it('explique un mauvais code, puis accepte le bon', async () => {
    passerelle.rejoindre.mockRejectedValueOnce(new ErreurMetier('Code inconnu'));
    await envoyer(rejoindreEvents.codeSoumis('ZZZZ-ZZZZ'));
    expect([store.erreur(), store.trouve()]).toEqual(['Code inconnu', null]);
    await envoyer(rejoindreEvents.codeSoumis('K7PM-4XQ2'));
    expect([store.erreur(), store.trouve()]).toEqual(['', ACCES]);
  });

  it('« Ce n’est pas moi » oublie l’accès', async () => {
    await envoyer(rejoindreEvents.codeSoumis('K7PM-4XQ2'));
    passerelle.mesAcces.mockResolvedValueOnce([]);
    await envoyer(rejoindreEvents.accesRefuse('a'));
    expect(passerelle.oublierAcces).toHaveBeenCalledWith('a');
    expect([store.trouve(), store.gardes()]).toEqual([null, []]);
  });
});
