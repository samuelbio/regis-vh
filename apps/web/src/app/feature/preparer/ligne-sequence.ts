import { Component, computed, inject, input } from '@angular/core';
import { injectDispatch } from '@ngrx/signals/events';
import { borner, caler, dureeEnTexte, heureDeMinutes, pasDe, type Commande, type LignePreparation } from '@eventflow/domaine';
import { evenementEvents } from '../../core/evenement/evenement.events';
import { glisser } from '../../ui/glisser';
import { enMinutes, gauche, pixels, pourcent } from './echelle';
import { preparerEvents } from './preparer.events';
import { PreparerStore } from './preparer.store';

/** Une séquence dans le Gantt : son nom, et sa barre. Le bord droit change sa durée, les suivantes se décalent. */
@Component({
  selector: 'ef-ligne-sequence',
  host: { '[class]': "'ef-rang ef-teinte--' + ligne().sequence.teinte", '[class.ouverte]': 'ouverte()', '[class.choisie]': 'choisie()' },
  template: `
    @let s = ligne().sequence;
    <div class="nom">
      <button type="button" class="ef-nu bascule" [attr.aria-expanded]="ouverte()" (click)="basculer()">
        <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path [attr.d]="ouverte() ? 'M3 6l5 5 5-5' : 'M6 3l5 5-5 5'" /></svg>
        <i aria-hidden="true"></i>
        <b>{{ s.nom || 'Sans nom' }}</b>
        <small [class.manque]="ligne().aCompleter">{{ ligne().aCompleter ? 'à compléter' : ligne().regies + (ligne().regies > 1 ? ' régies' : ' régie') }}</small>
      </button>
      @if (reglable()) {
        <button type="button" class="ef-nu crayon" [attr.aria-label]="'Modifier ' + (s.nom || 'la séquence sans nom')" [disabled]="!store.enLigne()" (click)="ici.fenetreOuverte({ type: 'sequence', sequenceId: s.id })"><svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10.5 3l2.5 2.5L5.5 13H3v-2.5zM9 4.5L11.5 7" /></svg></button>
      }
    </div>
    <div class="ef-piste">
      @if (cote() === 'dedans') {
        <!-- La souris a la barre ; le clavier a le bouton du nom, qui fait la même chose. -->
        <div class="barre" [style.left.%]="place().gauche" [style.width]="'calc(' + place().largeur + '% - 2px)'" (click)="basculer()">
          @if (reglable()) { <span class="bord" title="Tirer pour changer la durée" (pointerdown)="etirer($event)"></span> }
        </div>
      }
      <span class="heure" [style]="heure().place">{{ heure().texte }}</span>
    </div>
  `,
  styles: `
    :host { height: 45px; }
    :host(.ouverte) { background: var(--surface); }
    :host(.choisie) { background: var(--selection-fond); }
    .nom { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; }
    .bascule { display: grid; grid-template-columns: 16px 12px minmax(0, 1fr) auto; align-items: center; gap: 8px; height: 44px; padding: 0 8px 0 12px; text-align: left; }
    i { width: 12px; height: 12px; border-radius: 3px; background: var(--teinte-carre); }
    b { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 16px; font-weight: 600; }
    small { font-size: 14px; color: var(--texte-doux); } .manque { color: var(--selection-texte); }
    .crayon { width: 44px; height: 44px; padding: 0; color: var(--texte-doux); }
    .barre { position: absolute; top: 9px; height: 26px; min-width: 4px; border: 1px solid var(--teinte-barre-bord); border-radius: 5px; background: var(--teinte-barre); cursor: pointer; }
    .bord { position: absolute; right: -6px; top: -8px; width: 16px; height: 40px; cursor: ew-resize; touch-action: none; }
    .bord::after { content: ''; position: absolute; left: 5px; top: 13px; width: 2px; height: 14px; border-radius: 1px; background: var(--texte); opacity: .7; }
    .heure { position: absolute; top: 0; font-size: 14px; line-height: 44px; white-space: nowrap; pointer-events: none; color: var(--texte-doux); }
    :host(.choisie) .heure { color: var(--texte); }
    @media (max-width: 1000px) { small { display: none; } .bascule { grid-template-columns: 16px 12px minmax(0, 1fr); } }
    @media (max-width: 600px) { .bascule { gap: 6px; padding: 0 0 0 8px; } b { font-size: 15px; } .crayon { width: 40px; } }
  `,
})
export class LigneSequence {
  readonly ligne = input.required<LignePreparation>();
  readonly ouverte = input.required<boolean>();
  protected readonly store = inject(PreparerStore);
  protected readonly ici = injectDispatch(preparerEvents);
  private readonly dispatch = injectDispatch(evenementEvents);

  protected readonly choisie = computed(() => this.store.courante()?.sequence.id === this.ligne().sequence.id);
  protected readonly reglable = computed(() => this.store.organise() && !this.store.fige());
  protected readonly place = computed(() => {
    const { debut, sequence } = this.ligne(), e = this.store.echelle();
    return { gauche: gauche(e, debut), largeur: pourcent(e, sequence.duree) };
  });
  protected readonly cote = computed(() => {
    const { debut, sequence } = this.ligne(), e = this.store.echelle();
    if (!this.store.zoom()) return 'dedans';
    return debut + sequence.duree <= e.debut + 0.01 ? 'avant' : debut >= e.fin - 0.01 ? 'apres' : 'dedans';
  });
  protected readonly heure = computed(() => {
    const { debut, sequence: { duree } } = this.ligne(), e = this.store.echelle(), h = heureDeMinutes, fin = debut + duree;
    if (this.cote() === 'avant') return { texte: `← ${h(debut)}`, place: 'left: 12px' };
    if (this.cote() === 'apres') return { texte: `${h(debut)} →`, place: 'right: 12px' };
    if (this.store.zoom()) return { texte: this.choisie() ? `${h(debut)} à ${h(fin)}` : '', place: `left: calc(${gauche(e, debut)}% + 12px)` };
    const texte = e.largeur > 500 ? `${h(debut)}, ${dureeEnTexte(duree)}` : h(debut);
    // À droite de la barre s'il y a la place, sinon à gauche, sinon dedans.
    const besoin = texte.length * 7.5 + 20;
    if (pixels(e, e.fin - fin) > besoin) return { texte, place: `left: calc(${gauche(e, fin)}% + 12px)` };
    return { texte, place: pixels(e, debut - e.debut) > besoin ? `right: calc(${100 - gauche(e, debut)}% + 10px)` : `left: calc(${gauche(e, debut)}% + 10px); color: var(--blanc)` };
  });

  protected basculer(): void {
    this.ici.sequenceBasculee(this.ligne().sequence.id);
  }
  protected etirer(depart: PointerEvent): void {
    if (!this.store.enLigne()) return;
    const { debut, sequence } = this.ligne(), pas = pasDe(sequence.duree), echelle = this.store.echelle();
    let commande: Commande | null = null;
    glisser(depart, {
      bouger: (dx) => {
        const duree = borner(caler(debut, sequence.duree + enMinutes(echelle, dx), pas), 1, 600);
        commande = duree === sequence.duree ? null : { type: 'modifierSequence', sequenceId: sequence.id, duree };
        this.ici.apercuChange(commande);
      },
      finir: (valide) => (valide && commande ? this.dispatch.commandeDemandee(commande) : this.ici.apercuChange(null)),
    });
  }
}
