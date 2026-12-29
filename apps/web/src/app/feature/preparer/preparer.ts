import { Component, computed, inject } from '@angular/core';
import { injectDispatch } from '@ngrx/signals/events';
import { heureDeMinutes, lignesDePreparation, type Sequence } from '@eventflow/domaine';
import { evenementEvents } from '../../core/evenement/evenement.events';
import { EvenementStore } from '../../core/evenement/evenement.store';

/** Première tranche : le déroulé et la durée de chaque séquence. */
@Component({
  selector: 'ef-preparer',
  template: `
    <main class="ef">
      <ol>
        @for (l of lignes(); track l.sequence.id) {
          <li>
            <span class="doux">{{ heure(l.debut) }}</span>
            <b>{{ l.sequence.nom || 'Sans nom' }}</b>
            <span class="duree">
              @if (modifiable()) { <button type="button" class="ef-btn" [attr.aria-label]="'Une minute de moins, ' + l.sequence.nom" [disabled]="l.sequence.duree === 1" (click)="changerDuree(l.sequence, -1)">−</button> }
              {{ l.sequence.duree }} min
              @if (modifiable()) { <button type="button" class="ef-btn" [attr.aria-label]="'Une minute de plus, ' + l.sequence.nom" (click)="changerDuree(l.sequence, 1)">+</button> }
            </span>
          </li>
        } @empty { <li class="doux">Aucune séquence pour l’instant</li> }
      </ol>
    </main>
  `,
  styles: `
    main { max-width: 760px; margin: 0 auto; padding: 20px; }
    ol { list-style: none; margin: 0; padding: 0; }
    li { display: grid; grid-template-columns: 56px minmax(0, 1fr) auto; align-items: center; gap: 16px; min-height: 60px; border-bottom: 1px solid var(--trait); }
    .duree { display: flex; align-items: center; gap: 12px; }
  `,
})
export class Preparer {
  private readonly store = inject(EvenementStore);
  private readonly dispatch = injectDispatch(evenementEvents);
  protected readonly heure = heureDeMinutes;

  protected readonly lignes = computed(() => {
    const e = this.store.evenement();
    return e ? lignesDePreparation(e) : [];
  });
  /** Le déroulé est figé pendant le live. */
  protected readonly modifiable = computed(() => this.store.peutPreparer() && !this.store.evenement()?.direct);

  protected changerDuree({ id, duree }: Sequence, pas: -1 | 1): void {
    this.dispatch.commandeDemandee({ type: 'modifierSequence', sequenceId: id, duree: duree + pas });
  }
}
