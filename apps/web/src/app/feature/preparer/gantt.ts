import { afterNextRender, Component, computed, DestroyRef, effect, type ElementRef, inject, Injector, viewChild } from '@angular/core';
import { injectDispatch } from '@ngrx/signals/events';
import { heureDeMinutes } from '@eventflow/domaine';
import { ChoixPersonne } from './choix-personne';
import { gauche, pixels } from './echelle';
import { LigneRegie } from './ligne-regie';
import { LigneSequence } from './ligne-sequence';
import { preparerEvents } from './preparer.events';
import { PreparerStore } from './preparer.store';

/** Les séquences l'une sous l'autre, sur une même échelle de temps. Une séquence ouverte montre ses régies. */
@Component({
  selector: 'ef-gantt',
  imports: [ChoixPersonne, LigneRegie, LigneSequence],
  template: `
    <div class="fond" aria-hidden="true">
      @for (m of marques(); track m.heure) { <i [style.left.%]="m.gauche"></i> }
      @if (repere(); as r) { <i class="repere" [style.left.%]="r.gauche"></i> }
    </div>
    <div class="ef-rang axe">
      <p>Séquences et régies</p>
      <div class="ef-piste" #piste>
        @for (m of marques(); track m.heure) { <span [style.left.%]="m.gauche" [class.bout]="m.bout">{{ m.texte }}</span> }
        @if (repere(); as r) { <b [style.left.%]="r.gauche" [class.bout]="r.bout">{{ r.texte }}</b> }
      </div>
    </div>
    @for (l of lignes(); track l.sequence.id) {
      <ef-ligne-sequence [ligne]="l" [ouverte]="l.ouverte" />
      @if (l.ouverte) {
        @for (r of l.presentes; track r.id) {
          <ef-ligne-regie [id]="'ligne-' + l.sequence.id + '-' + r.id" [ligne]="l" [regie]="r" [rang]="$index / max(l.presentes.length - 1, 4)" />
          @if (store.organise() && store.qui()?.sequenceId === l.sequence.id && store.qui()?.regieId === r.id) { <ef-choix-personne [regie]="r" [sequenceId]="l.sequence.id" /> }
        }
        @if (store.organise()) {
          <div class="ef-rang"><button type="button" class="ef-nu ajout" [disabled]="!store.enLigne()" (click)="ici.fenetreOuverte({ type: 'creneau', sequenceId: l.sequence.id })">+ Ajouter une régie</button></div>
        } @else if (!l.presentes.length) { <p class="doux vide">Aucune régie dans cette séquence pour l’instant.</p> }
      }
    }
  `,
  styles: `
    :host { position: relative; display: block; min-height: 100%; }
    .fond { position: absolute; inset: 0 0 0 var(--gauche); overflow: hidden; border-left: 1px solid var(--fond); }
    .fond i { position: absolute; top: 0; bottom: 0; width: 1px; background: var(--trait); }
    .fond .repere { width: 2px; background: var(--texte); }
    .axe { position: sticky; top: 0; z-index: 4; height: 48px; background: var(--surface); border-bottom-color: var(--fond); }
    .axe p { display: flex; align-items: center; min-width: 0; padding-left: 20px; font-size: 14px; line-height: 18px; font-weight: 600; color: var(--texte-doux); }
    .axe span { position: absolute; top: 0; bottom: 0; padding: 5px 0 0 7px; border-left: 1px solid var(--bordure-bouton); font-size: 15px; line-height: 38px; font-weight: 600; }
    /* Au bord droit, l'heure s'écrit à gauche de son trait. */
    .axe .bout { translate: -100% 0; } .axe span.bout { padding: 5px 6px 0 0; border: 0; border-right: 1px solid var(--bordure-bouton); }
    .axe b { position: absolute; top: 8px; height: 30px; padding: 0 10px; border-radius: 6px; background: var(--texte); color: var(--fond); font-size: 15px; line-height: 30px; font-weight: 600; }
    .ajout { height: 44px; padding: 0 0 0 34px; border-radius: 0; background: var(--piste); color: var(--selection-texte); text-align: left; font-size: 15px; font-weight: 600; }
    .vide { position: relative; padding: 12px 20px 12px 34px; }
    @media (max-width: 600px) { .axe p { padding-left: 10px; } .ajout { padding-left: 10px; white-space: nowrap; overflow: visible; background: none; } }
  `,
})
export class Gantt {
  protected readonly store = inject(PreparerStore);
  protected readonly ici = injectDispatch(preparerEvents);
  private readonly piste = viewChild.required<ElementRef<HTMLElement>>('piste');
  protected readonly max = Math.max;

  protected readonly lignes = computed(() => {
    const e = this.store.evenement()!, courante = this.store.courante()?.sequence.id;
    return this.store.lignes().map((l) => ({
      ...l,
      presentes: e.regies.filter((r) => l.sequence.consignes[r.id]),
      // En zoom, une seule séquence a la place de montrer ses régies.
      ouverte: this.store.ouvertes().includes(l.sequence.id) && (!this.store.zoom() || l.sequence.id === courante),
    }));
  });
  private marque(heure: number, place: number) {
    const e = this.store.echelle();
    return { heure, gauche: gauche(e, heure), texte: heureDeMinutes(heure), bout: pixels(e, e.fin - heure) < place };
  }
  protected readonly marques = computed(() => this.store.echelle().marques.map((m) => this.marque(m, 52)));
  /** Le début de la consigne choisie, d'un bout à l'autre du Gantt : on voit qui part en même temps. */
  protected readonly repere = computed(() => {
    const c = this.store.choisie(), e = this.store.echelle();
    if (!c) return null;
    const r = this.marque(c.ligne.debut + c.creneau.debut, 66);
    return r.heure >= e.debut && r.heure <= e.fin ? r : null;
  });

  constructor() {
    const retrait = inject(DestroyRef), injecteur = inject(Injector);
    afterNextRender(() => {
      const mesure = new ResizeObserver(([{ contentRect }]) => this.ici.pisteMesuree(Math.round(contentRect.width)));
      mesure.observe(this.piste().nativeElement);
      retrait.onDestroy(() => mesure.disconnect());
    });
    // Le lien « régies sans personne » arrive parfois sur une ligne hors de l'écran.
    effect(() => {
      const q = this.store.qui();
      if (q) afterNextRender(() => document.getElementById(`ligne-${q.sequenceId}-${q.regieId}`)?.scrollIntoView({ block: 'nearest' }), { injector: injecteur });
    });
  }
}
