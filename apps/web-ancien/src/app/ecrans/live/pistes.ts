import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { heureCourte, type VueDirect } from '@eventflow/domaine';
import { EvenementStore } from '../../application/evenement.store';
import { Horloge } from '../../application/horloge';

const MIN = 60_000;
const FENETRE = 60 * MIN;

/** Une heure de show, une piste par régie. La fenêtre suit la séquence en cours, sans zoom. */
@Component({
  selector: 'ef-pistes',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="tetes">
      <div class="regle"></div><div class="tete">Séquences</div>
      @for (t of pistes(); track t.id) { <div class="piste entete"><b>{{ t.qui }}</b><small>{{ t.nom }}</small></div> }
    </div>
    <div class="temps">
      <div class="regle">@for (g of graduations(); track g.t) { <div class="trait" [style.left.%]="g.x">{{ g.texte }}</div> }</div>
      <div class="tete rangee">
        @for (b of blocs(); track b.id) { <div class="ef-bloc bloc" [class]="'ef-bloc--' + b.etat" [style.left.%]="b.x" [style.width.%]="b.l"><b>{{ b.l < 7.5 ? '' : b.nom }}</b><small>{{ b.l < 7.5 ? '' : b.horaire }}</small></div> }
      </div>
      @for (t of pistes(); track t.id) {
        <div class="piste rangee">
          @for (b of blocs(); track b.id) { @if (b.consignes[t.id]; as c) { <div class="ef-bloc bloc consigne" [class]="'ef-bloc--' + b.etat" [style.left.%]="b.x" [style.width.%]="b.l"><span>{{ b.l < 10 ? '' : c }}</span></div> } }
        </div>
      }
      <div class="aiguille" [style.left.%]="aiguille()"></div>
    </div>
  `,
  styles: `
    :host { display: grid; grid-template-columns: 124px minmax(0, 1fr); overflow-y: auto; background: var(--piste); scrollbar-width: thin; scrollbar-color: var(--bordure-champ) transparent; }
    .tetes, .temps { display: flex; flex-direction: column; }
    .tetes { background: var(--surface); border-right: 1px solid #000; }
    .temps { position: relative; overflow: hidden; }
    .regle { flex: none; height: 32px; position: relative; background: var(--surface); border-bottom: 1px solid #000; }
    .trait { position: absolute; inset-block: 0; padding: 7px 0 0 6px; border-left: 1px solid var(--bordure-bouton); font-size: 13px; line-height: 18px; color: var(--texte-doux); }
    .tete { flex: none; height: 64px; position: relative; border-bottom: 1px solid #000; }
    .tetes .tete { display: flex; align-items: center; padding-left: 16px; font-weight: 600; }
    .piste { flex: 1 0 56px; max-height: 96px; position: relative; border-bottom: 1px solid #000; }
    .entete { display: flex; flex-direction: column; justify-content: center; padding-left: 16px; }
    .entete b { font-size: 16px; font-weight: 600; } .entete small { font-size: 14px; line-height: 18px; color: var(--texte-doux); }
    .bloc { position: absolute; top: 5px; bottom: 5px; min-height: 0; padding: 5px 8px; border-right-width: 1px; background-clip: padding-box; }
    .consigne { display: flex; align-items: center; border-width: 1px; font-size: 15px; line-height: 19px; white-space: normal; }
    .aiguille { position: absolute; inset-block: 0; width: 2px; margin-left: -1px; background: var(--blanc); }
    .aiguille::before { content: ''; position: absolute; top: 0; left: -7px; width: 16px; height: 12px; background: var(--blanc); clip-path: polygon(0 0, 100% 0, 50% 100%); }
  `,
})
export class Pistes {
  readonly vue = input.required<VueDirect>();
  private readonly store = inject(EvenementStore);
  private readonly maintenant = inject(Horloge).maintenant;

  protected readonly pistes = computed(() => {
    const e = this.store.evenement()!;
    return e.regies.filter((r) => e.sequences.some((s) => s.consignes[r.id])).map((r) => ({ id: r.id, nom: r.nom, qui: e.personnes.find((p) => p.id === e.affectations[r.id])?.prenom || '…' }));
  });
  /** L'aiguille avance dans la fenêtre, puis la fenêtre avance avec elle sur les longues séquences. */
  private readonly debut = computed(() => { const v = this.vue(), t = this.maintenant(); return Math.max((v.enCours?.debut ?? v.ensuite?.debut ?? t) - FENETRE / 6, t - FENETRE / 2); });
  private readonly x = (t: number) => ((t - this.debut()) / FENETRE) * 100;

  protected readonly aiguille = computed(() => this.x(this.maintenant()));
  protected readonly graduations = computed(() => {
    const d = this.debut();
    return Array.from({ length: 6 }, (_, i) => (Math.ceil(d / (10 * MIN)) + i) * 10 * MIN).map((t) => ({ t, x: this.x(t), texte: heureCourte(t) }));
  });
  protected readonly blocs = computed(() => {
    const d = this.debut(), f = d + FENETRE;
    return this.vue().blocs.filter((b) => b.fin > d && b.debut < f).map((b) => {
      const a = Math.max(b.debut, d), z = Math.min(b.fin, f), l = ((z - a) / FENETRE) * 100;
      return { id: `${b.sequence.id}-${b.debut < d ? 0 : b.etat}`, etat: b.etat, nom: b.sequence.nom, horaire: l > 14 ? `${heureCourte(b.debut)} à ${heureCourte(b.fin)}` : heureCourte(b.debut), x: this.x(a), l, consignes: Object.fromEntries(Object.entries(b.sequence.consignes).map(([k, c]) => [k, c.map((x) => x.texte).join(', ') || 'À compléter'])) };
    });
  });
}
