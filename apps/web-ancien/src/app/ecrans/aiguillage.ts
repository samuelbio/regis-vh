import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { EvenementStore } from '../application/evenement.store';

/** Emmène chacun sur son écran : le régisseur au live, l'organisateur à la préparation, une régie sur son téléphone. */
@Component({ selector: 'ef-aiguillage', changeDetection: ChangeDetectionStrategy.OnPush, template: '' })
export class Aiguillage {
  constructor() {
    const s = inject(EvenementStore);
    const ecran = s.peutPiloter() && s.evenement()?.direct ? 'live' : s.peutPreparer() ? 'preparer' : 'suivre';
    void inject(Router).navigate([ecran], { relativeTo: inject(ActivatedRoute).parent, replaceUrl: true });
  }
}
