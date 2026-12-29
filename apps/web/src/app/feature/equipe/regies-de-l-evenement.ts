import { Component, computed, input, signal } from '@angular/core';
import { injectDispatch } from '@ngrx/signals/events';
import type { Evenement, Id } from '@eventflow/domaine';
import { evenementEvents } from '../../core/evenement/evenement.events';

/** Retirer les régies dont l'événement n'a pas besoin. On en ajoute depuis la fiche d'une personne. */
@Component({
  selector: 'ef-regies-de-l-evenement',
  template: `
    <h3>Régies de l’événement</h3>
    @if (aRetirer(); as r) {
      <div class="confirmation" role="alert">
        <p>Retirer {{ r.nom }} ? {{ r.consignes ? 'Ses consignes seront effacées de toutes les séquences.' : 'Tu pourras la remettre.' }}</p>
        <div class="suite">
          <button type="button" class="ef-btn" (click)="choix.set('')">Garder</button>
          <button type="button" class="ef-btn ef-btn--danger" (click)="retirer(r.id)">Retirer {{ r.nom }}</button>
        </div>
      </div>
    } @else {
      <ul class="suite">
        @for (r of evenement().regies; track r.id) {
          <li>{{ r.nom }}<button type="button" [attr.aria-label]="'Retirer la régie ' + r.nom" (click)="choix.set(r.id)">×</button></li>
        } @empty { <li class="vide">Aucune régie. Ajoutes-en depuis la fiche d’une personne.</li> }
      </ul>
    }
  `,
  styles: `
    :host { display: block; margin-top: 24px; }
    h3 { margin-bottom: 8px; font-size: 14px; font-weight: 600; color: var(--texte-doux); }
    li { display: flex; align-items: center; min-height: var(--cible-min); padding-left: 14px; border-radius: var(--rayon-pastille); border: 1px solid var(--bordure); font-weight: 600; }
    li button { width: 44px; height: 44px; border: 0; background: none; color: var(--texte-doux); font-size: 20px; }
    .vide { padding: 0; border: 0; font-weight: 400; color: var(--texte-doux); }
    .confirmation { display: grid; gap: 10px; font-size: 16px; }
  `,
})
export class RegiesDeLEvenement {
  readonly evenement = input.required<Evenement>();
  private readonly dispatch = injectDispatch(evenementEvents);
  protected readonly choix = signal<Id>('');
  protected readonly aRetirer = computed(() => {
    const { regies, sequences } = this.evenement(), r = regies.find((x) => x.id === this.choix());
    return r && { ...r, consignes: sequences.some((s) => s.consignes[r.id]?.length) };
  });

  protected retirer(regieId: Id): void {
    this.dispatch.commandeDemandee({ type: 'supprimerRegie', regieId });
    this.choix.set('');
  }
}
