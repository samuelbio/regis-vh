import { Component, computed, inject, input, linkedSignal } from '@angular/core';
import { injectDispatch } from '@ngrx/signals/events';
import { codeEnTexte, messageDInvitation, type Evenement, type Id, type Personne } from '@eventflow/domaine';
import { evenementEvents } from '../../core/evenement/evenement.events';
import { EvenementStore } from '../../core/evenement/evenement.store';
import { EquipeStore } from './equipe.store';
import { etatDuCode } from './textes';

type Geste = '' | 'demande' | 'message' | 'code' | 'renouvele';

/** Le code d'une personne, à lui donner à la main. */
@Component({
  selector: 'ef-code-personnel',
  template: `
    @let g = geste();
    <div class="ligne">
      <h3>Code de {{ personne().prenom || 'cette personne' }}</h3>
      <span class="etat" [class.present]="etat().entre">{{ etat().texte }}</span>
    </div>
    <div class="ligne">
      <output class="code">{{ code() }}</output>
      @if (g !== 'demande') { <button type="button" class="ef-btn" (click)="geste.set('demande')">Nouveau code</button> }
    </div>
    @if (g === 'demande') {
      <p>L’ancien code ne marchera plus, et {{ personne().prenom || 'cette personne' }} devra entrer le nouveau.</p>
      <div class="suite">
        <button type="button" class="ef-btn" (click)="geste.set('')">Garder l’ancien</button>
        <button type="button" class="ef-btn ef-btn--danger" (click)="renouveler()">Changer le code</button>
      </div>
    } @else {
      <div class="suite">
        <button type="button" class="ef-btn ef-btn--principal" [disabled]="!personne().prenom" (click)="copier('message', message())">{{ g === 'message' ? '✓ Message copié' : 'Copier le message' }}</button>
        <button type="button" class="ef-btn" (click)="copier('code', code())">{{ g === 'code' ? '✓ Code copié' : 'Copier le code' }}</button>
      </div>
      <p class="doux" role="status">{{ aide() }}</p>
    }
  `,
  styles: `
    :host { display: grid; gap: 10px; padding: 14px 16px; border-radius: var(--rayon-carte); border: 1px solid var(--bordure); background: var(--fond); }
    .ligne { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 4px 8px; }
    .ligne .ef-btn { padding: 0 12px; }
    h3 { font-size: 17px; line-height: 24px; font-weight: 600; }
    .etat { font-weight: 600; color: var(--texte-doux); }
    .present { color: var(--go-texte); }
    .code { font-size: 28px; line-height: 44px; font-weight: 600; letter-spacing: .5px; white-space: nowrap; user-select: all; }
  `,
})
export class CodePersonnel {
  readonly evenement = input.required<Evenement>();
  readonly personne = input.required<Personne>();
  private readonly dispatch = injectDispatch(evenementEvents);
  private readonly store = inject(EvenementStore);
  private readonly equipe = inject(EquipeStore);

  private readonly id = computed(() => this.personne().id);
  /** Le dernier geste sur ce code. Changer de personne l'efface. */
  protected readonly geste = linkedSignal<Id, Geste>({ source: this.id, computation: () => '' });
  protected readonly code = computed(() => codeEnTexte(this.personne().cle));
  protected readonly etat = computed(() => etatDuCode(this.personne(), this.store.presents()));
  protected readonly message = computed(() => messageDInvitation(this.evenement().nom, this.personne().prenom, this.personne().cle, this.equipe.adresse()));
  protected readonly aide = computed(() => {
    const { prenom } = this.personne();
    if (!prenom) return 'Écris d’abord son prénom.';
    if (this.geste() === 'renouvele') return 'Nouveau code prêt. Pense à l’envoyer.';
    if (!this.geste() && this.etat().entre) return `${prenom} est dans l’événement.`;
    return 'Colle-le dans un SMS ou WhatsApp.';
  });

  protected renouveler(): void {
    this.dispatch.commandeDemandee({ type: 'renouvelerCode', personneId: this.personne().id });
    this.geste.set('renouvele');
  }
  protected async copier(quoi: 'message' | 'code', texte: string): Promise<void> {
    // Sans https, le navigateur interdit la copie automatique.
    try { await navigator.clipboard.writeText(texte); } catch { window.prompt('Copie ce texte :', texte); }
    this.geste.set(quoi);
    if (this.personne().invitation === 'aucune') this.dispatch.commandeDemandee({ type: 'noterInvitation', personneId: this.personne().id });
  }
}
