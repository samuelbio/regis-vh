import { Component, computed, effect, inject, input, untracked } from '@angular/core';
import { injectDispatch } from '@ngrx/signals/events';
import { FenetreCreneau } from './fenetre-creneau';
import { FenetreSequence } from './fenetre-sequence';
import { Gantt } from './gantt';
import { preparerEvents } from './preparer.events';
import { PreparerStore } from './preparer.store';
import { ReglageConsigne } from './reglage-consigne';

/** Le déroulé en Gantt. En haut le zoom, en bas la consigne choisie. */
@Component({
  selector: 'ef-preparer',
  imports: [FenetreCreneau, FenetreSequence, Gantt, ReglageConsigne],
  providers: [PreparerStore],
  host: { class: 'ef ef-gantt' },
  template: `
    @if (store.organise() && store.fige()) { <p class="fige" role="status">Le show est ouvert : l’ordre et les durées sont figés. Tu peux encore changer les consignes et les personnes.</p> }
    <div class="outils">
      <div class="ef-select" role="group" aria-label="Zoom">
        <button type="button" [attr.aria-pressed]="!store.zoom()" (click)="ici.zoomChange(false)">Tout l’événement</button>
        <button type="button" [attr.aria-pressed]="store.zoom()" (click)="ici.zoomChange(true)">Zoom sur {{ store.courante()?.sequence?.nom || 'la séquence' }}</button>
      </div>
      @if (store.organise() && !store.fige()) { <button type="button" class="ef-btn ef-btn--principal" [disabled]="!store.enLigne()" (click)="ici.fenetreOuverte({ type: 'sequence' })">+ Ajouter une séquence</button> }
    </div>
    <main aria-label="Déroulé"><ef-gantt /></main>
    <section class="reglage" aria-label="Consigne choisie">
      @for (c of cible(); track c.sequenceId + c.regieId + c.consigneId) { <ef-reglage-consigne [cible]="c" /> }
      @empty { <p class="doux">{{ aide() }}</p> }
    </section>
    @if (store.fenetre(); as f) {
      @if (f.type === 'sequence') { <ef-fenetre-sequence [sequenceId]="f.sequenceId" /> } @else { <ef-fenetre-creneau [demande]="f" /> }
    }
  `,
  styles: `
    :host { flex: 1; display: flex; flex-direction: column; background: var(--piste); }
    .outils { flex: none; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px 16px; padding: 10px 20px; border-bottom: 1px solid var(--fond); background: var(--surface); }
    .outils .ef-select { max-width: 100%; } .outils .ef-select button { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .fige { flex: none; padding: 10px 20px; background: var(--selection-fond); font-size: 16px; }
    main { flex: 1; min-width: 0; }
    .reglage { flex: none; display: grid; align-content: center; min-height: 106px; padding: 12px 20px; border-top: 1px solid var(--fond); background: var(--surface); }
    /* Le Gantt défile seul : les heures restent en haut, la consigne choisie en bas. */
    @media (min-height: 600px) and (min-width: 601px) { :host { flex-basis: 0; min-height: 460px; } main { min-height: 0; overflow-y: auto; scrollbar-width: thin; scrollbar-color: var(--bordure-champ) transparent; } }
    /* Sur un téléphone, toute la page défile : le Gantt garde la hauteur de l'écran. */
    @media (max-width: 600px) { .outils { padding: 10px 12px; } .outils .ef-select button { padding: 0 10px; font-size: 14px; } .outils .ef-select button:first-child { flex: none; } .reglage { position: sticky; bottom: 0; z-index: 5; min-height: 0; padding: 12px; } }
  `,
})
export class Preparer {
  /** ?sequence=…&regie=… : ce que l'adresse demande de montrer. */
  readonly sequence = input<string>();
  readonly regie = input<string>();
  protected readonly store = inject(PreparerStore);
  protected readonly ici = injectDispatch(preparerEvents);

  /** Une liste d'un élément : changer de consigne refait le panneau, sans mélanger les saisies. */
  protected readonly cible = computed(() => { const c = this.store.cible(); return c && this.store.choisie() ? [c] : []; });
  protected readonly aide = computed(() => {
    if (this.store.organise()) return 'Touche la ligne d’une régie pour ajouter une consigne. Fais glisser une barre pour changer son moment, tire son bord droit pour changer sa durée.';
    return this.store.mesRegies().length ? 'Touche ta ligne pour ajouter une consigne, ou une barre pour la lire.' : 'Touche une barre pour lire la consigne.';
  });

  constructor() {
    effect(() => {
      const demandee = this.sequence(), regieId = this.regie();
      untracked(() => {
        const lignes = this.store.lignes(), miennes = this.store.mesRegies(), existe = (id?: string) => lignes.find((l) => l.sequence.id === id);
        const l = existe(demandee) ?? existe(this.store.sequenceId()) ?? lignes.find((x) => miennes.some((r) => x.sequence.consignes[r])) ?? lignes[0];
        if (l) this.ici.adresseLue({ sequenceId: l.sequence.id, regieId: regieId && l.sequence.consignes[regieId] ? regieId : undefined });
      });
    });
    // La séquence regardée vient d'être supprimée, ou son ajout annulé.
    effect(() => {
      const id = this.store.courante()?.sequence.id;
      if (id && this.store.sequenceId() && id !== this.store.sequenceId()) untracked(() => this.ici.sequenceChoisie(id));
    });
  }
}
