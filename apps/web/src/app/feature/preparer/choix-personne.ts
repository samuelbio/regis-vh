import { Component, computed, inject, input, signal } from '@angular/core';
import { injectDispatch } from '@ngrx/signals/events';
import { personneDe, regiesTenues, type Id, type Regie } from '@eventflow/domaine';
import { evenementEvents } from '../../core/evenement/evenement.events';
import { nouvelId } from '../../core/identifiants';
import { preparerEvents } from './preparer.events';
import { PreparerStore } from './preparer.store';

/** Sous la ligne d'une régie : qui la tient pour tout l'événement. */
@Component({
  selector: 'ef-choix-personne',
  template: `
    @let r = regie();
    <p>{{ personne() ? 'Qui tient ' + r.nom + ' pendant tout l’événement ?' : 'Choisis qui tient ' + r.nom + '. Tu pourras ensuite placer ses consignes.' }}</p>
    <div class="suite">
      @for (x of equipe(); track x.id) { <button type="button" class="ef-pastille" [attr.aria-pressed]="x.id === personne()?.id" [disabled]="!store.enLigne()" (click)="attribuer(x.id)">{{ x.prenom }}@if (x.regies) {<span> · {{ x.regies }}</span>}</button> }
      <form class="suite" (submit)="$event.preventDefault(); inviter(nouveau.value)">
        <input #nouveau class="champ" [attr.aria-label]="'Autre prénom pour ' + r.nom" placeholder="Autre prénom" maxlength="40" autocomplete="off">
        <button type="submit" class="ef-btn" [disabled]="!store.enLigne()">Choisir</button>
      </form>
      <button type="button" class="ef-btn ef-btn--danger" [disabled]="!store.enLigne()" (click)="retirer()">{{ sur() ? 'Oui, effacer ses consignes' : 'Retirer la régie' }}</button>
    </div>
  `,
  styles: `
    :host { position: relative; z-index: 1; display: grid; gap: 10px; padding: 14px 20px 16px 34px; background: var(--surface-haute); border-bottom: 1px solid var(--fond); }
    .champ { width: 160px; height: 44px; padding: 0 12px; border: 1px solid var(--bordure-champ); border-radius: var(--rayon-bouton); background: var(--fond); color: var(--texte); font-size: 16px; }
    @media (max-width: 600px) { :host { padding: 14px 16px 16px; } }
  `,
})
export class ChoixPersonne {
  readonly regie = input.required<Regie>();
  readonly sequenceId = input.required<Id>();
  protected readonly store = inject(PreparerStore);
  private readonly ici = injectDispatch(preparerEvents);
  private readonly dispatch = injectDispatch(evenementEvents);
  protected readonly sur = signal(false);

  protected readonly personne = computed(() => { const e = this.store.evenement()!; return personneDe(e, e.affectations[this.regie().id]); });
  protected readonly equipe = computed(() => {
    const e = this.store.evenement()!;
    return e.personnes.map((p) => ({ id: p.id, prenom: p.prenom || 'Sans prénom', regies: regiesTenues(e, p.id).map((r) => r.nom).join(', ') }));
  });

  protected attribuer(personneId: Id): void {
    if (personneId !== this.personne()?.id) this.dispatch.commandeDemandee({ type: 'attribuerRegie', regieId: this.regie().id, personneId });
    this.ici.personneDemandee(null);
  }
  /** Un prénom inconnu entre dans l'équipe, avec son code. */
  protected inviter(saisie: string): void {
    const prenom = saisie.trim();
    if (!prenom) return;
    const connue = this.store.evenement()!.personnes.find((p) => p.prenom.toLowerCase() === prenom.toLowerCase());
    if (connue) return this.attribuer(connue.id);
    this.dispatch.commandeDemandee({ type: 'ajouterPersonne', personneId: nouvelId(), prenom, regieId: this.regie().id });
    this.ici.personneDemandee(null);
  }
  protected retirer(): void {
    const sequence = this.store.evenement()!.sequences.find((s) => s.id === this.sequenceId());
    if (sequence?.consignes[this.regie().id]?.length && !this.sur()) return this.sur.set(true);
    this.dispatch.commandeDemandee({ type: 'fermerRegie', sequenceId: this.sequenceId(), regieId: this.regie().id });
    this.ici.personneDemandee(null);
  }
}
