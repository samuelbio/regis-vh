import '@angular/compiler';
import { createEnvironmentInjector, type EnvironmentInjector, Injector, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Dispatcher, provideDispatcher } from '@ngrx/signals/events';
import { exempleConcert, executer, type Commande, type Evenement } from '@eventflow/domaine';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { evenementEvents, sessionEvents } from '../../core/evenement/evenement.events';
import { EvenementStore } from '../../core/evenement/evenement.store';
import { preparerEvents } from './preparer.events';
import { PreparerStore } from './preparer.store';

const ctx = { maintenant: 0, nouvelleCle: () => 'cle' };
const maitre = { type: 'maitre' } as const;
const cible = { sequenceId: 's3', regieId: 'com', consigneId: 'com-2' };
const deplacer = (debut: number, fin: number): Commande => ({ type: 'modifierConsigne', ...cible, debut, fin });

function monter() {
  const evenement = signal<Evenement>(exempleConcert('test', ctx)), navigate = vi.fn();
  const source = { evenement, acteur: signal(maitre), connexion: signal('en-ligne'), peutPreparer: signal(true) };
  const injecteur = createEnvironmentInjector([provideDispatcher(), PreparerStore, { provide: EvenementStore, useValue: source }, { provide: Router, useValue: { navigate } }], Injector.NULL as EnvironmentInjector);
  const store = injecteur.get(PreparerStore), dispatcher = injecteur.get(Dispatcher);
  /** La base accepte, puis renvoie l'événement. */
  const recevoir = (c: Commande) => { evenement.set(executer(evenement(), c, maitre, ctx)); dispatcher.dispatch(sessionEvents.evenementRecu({ evenement: evenement(), acteur: maitre })); };
  return { store, evenement, navigate, recevoir, envoyer: dispatcher.dispatch.bind(dispatcher) };
}

describe('écran Préparer', () => {
  let m: ReturnType<typeof monter>;
  const debut = () => m.store.choisie()?.creneau.debut;
  beforeEach(() => {
    m = monter();
    m.envoyer(preparerEvents.adresseLue({ sequenceId: 's3' }));
    m.envoyer(preparerEvents.consigneChoisie(cible));
  });

  it('montre le geste en cours sans rien enregistrer', () => {
    m.envoyer(preparerEvents.apercuChange(deplacer(8, 16)));
    expect([debut(), m.evenement().sequences[2].consignes['com'][1].debut]).toEqual([8, 5]);
    m.envoyer(preparerEvents.apercuChange(null));
    expect(debut()).toBe(5);
  });

  it('garde la barre en place jusqu’au retour de la base, dans un ordre comme dans l’autre', () => {
    for (const receptionDabord of [true, false]) {
      const vers = receptionDabord ? 8 : 9, c = deplacer(vers, vers + 8), version = m.evenement().version + 1;
      m.envoyer(evenementEvents.commandeDemandee(c));
      expect(debut()).toBe(vers);
      const accepter = () => m.envoyer(sessionEvents.commandeAcceptee({ commande: c, version, avant: null }));
      if (!receptionDabord) accepter();
      expect(debut()).toBe(vers);
      m.recevoir(c);
      if (receptionDabord) accepter();
      expect(debut()).toBe(vers);
    }
    // Plus rien en attente : le changement de quelqu'un d'autre s'affiche.
    m.recevoir(deplacer(2, 4));
    expect(debut()).toBe(2);
  });

  it('un refus remet la barre où elle était', () => {
    const c = deplacer(8, 16);
    m.envoyer(evenementEvents.commandeDemandee(c));
    m.envoyer(sessionEvents.commandeRefusee({ commande: c, message: 'Non' }));
    expect(debut()).toBe(5);
  });

  it('l’échelle ne bouge pas pendant qu’on étire une séquence', () => {
    const avant = m.store.echelle();
    m.envoyer(preparerEvents.apercuChange({ type: 'modifierSequence', sequenceId: 's3', duree: 60 }));
    expect(m.store.echelle()).toEqual(avant);
    expect(m.store.lignes()[3].debut).toBe(m.store.lignes()[2].debut + 60);
  });

  it('en zoom, choisir une autre séquence l’ouvre ; la rechoisir la ferme', () => {
    m.envoyer(preparerEvents.zoomChange(true));
    m.envoyer(preparerEvents.sequenceBasculee('s5'));
    expect([m.store.sequenceId(), m.store.ouvertes(), m.store.cible()]).toEqual(['s5', ['s3', 's5'], null]);
    m.envoyer(preparerEvents.sequenceBasculee('s3'));
    expect(m.store.ouvertes()).toEqual(['s3', 's5']);
    m.envoyer(preparerEvents.sequenceBasculee('s3'));
    expect(m.store.ouvertes()).toEqual(['s5']);
    expect(m.navigate).toHaveBeenLastCalledWith([], { queryParams: { sequence: 's3' }, replaceUrl: true });
  });

  it('l’alerte « sans personne » ouvre la ligne de la régie, en zoom', () => {
    m.envoyer(preparerEvents.adresseLue({ sequenceId: 's5', regieId: 'pla' }));
    expect(m.store.zoom()).toBe(true);
    expect(m.store.qui()).toEqual({ sequenceId: 's5', regieId: 'pla' });
  });
});
