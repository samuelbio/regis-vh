import { inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Events, injectDispatch } from '@ngrx/signals/events';
import type { Commande } from '@eventflow/domaine';
import { evenementEvents, sessionEvents } from '../../core/evenement/evenement.events';

/** Une fenêtre ne se ferme qu'une fois sa commande acceptée : un refus garde ce qui a été tapé. */
export function injectEnvoi() {
  const dispatch = injectDispatch(evenementEvents), enRoute = signal(false), refus = signal('');
  let attendue: Commande | null = null, reussite: () => void = () => undefined;
  inject(Events).on(sessionEvents.commandeAcceptee, sessionEvents.commandeRefusee).pipe(takeUntilDestroyed()).subscribe(({ payload }) => {
    if (payload.commande !== attendue) return;
    attendue = null;
    enRoute.set(false);
    if ('message' in payload) refus.set(payload.message);
    else reussite();
  });
  return {
    enRoute: enRoute.asReadonly(),
    /** Ce qui bloque, à montrer dans la fenêtre. */
    refus,
    envoyer(commande: Commande, ensuite: () => void): void {
      attendue = commande;
      reussite = ensuite;
      refus.set('');
      enRoute.set(true);
      dispatch.commandeDemandee(commande);
    },
  };
}
