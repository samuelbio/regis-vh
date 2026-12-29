import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { heureCourte, type Bloc, type Id, type VueDirect } from '@eventflow/domaine';
import { EvenementStore } from '../../application/evenement.store';

/** Le conducteur complet, ligne par ligne. */
@Component({
  selector: 'ef-liste-live',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ol>
      @for (l of lignes(); track l.id) {
        <li [class]="l.etat">
          <span class="heure">{{ l.heure }}</span>
          <div class="nom"><b>{{ l.nom }}</b>@if (l.libelle) { <small>{{ l.libelle }}</small> }</div>
          @if (l.etat === 'avenir' || l.etat === 'sautee') { <button type="button" class="ef-btn" [attr.aria-label]="(l.etat === 'sautee' ? 'Rétablir ' : 'Jouer ensuite ') + l.nom" (click)="jouer.emit(l.id)">{{ l.etat === 'sautee' ? 'Rétablir' : 'Jouer ensuite' }}</button> }
          @if (l.etat !== 'passee' && l.etat !== 'sautee') { <div class="consignes">@for (c of l.consignes; track c.regie) { <p><small>{{ c.regie }}</small>{{ c.texte }}</p> }</div> }
        </li>
      }
    </ol>
  `,
  styles: `
    :host { display: block; overflow-y: auto; background: var(--piste); scrollbar-width: thin; scrollbar-color: var(--bordure-champ) transparent; }
    ol { list-style: none; margin: 0; padding: 0; }
    li { display: grid; grid-template-columns: 52px minmax(120px, 220px) minmax(0, 1fr) 124px; gap: 4px 16px; align-items: center; min-height: 58px; padding: 8px 16px; border-bottom: 1px solid var(--trait); background: var(--surface); }
    .heure { font-weight: 600; } .nom b { display: block; font-size: 17px; line-height: 22px; font-weight: 600; } .nom small { font-size: 14px; font-weight: 600; }
    .consignes { grid-column: 3; grid-row: 1; display: grid; grid-template-columns: repeat(auto-fill, minmax(170px, 1fr)); gap: 6px 16px; font-size: 15px; line-height: 20px; }
    .consignes small { display: block; font-size: 13px; line-height: 17px; font-weight: 600; color: var(--texte-doux); }
    .ef-btn { grid-column: 4; grid-row: 1; padding: 0; }
    .passee, .sautee { min-height: 44px; background: var(--piste); color: var(--texte-discret); } .sautee b { text-decoration: line-through; }
    .encours { background: var(--selection-plein); box-shadow: inset 0 0 0 2px var(--selection); } .encours .nom b { font-size: 22px; line-height: 28px; } .encours small { color: var(--texte); }
    .ensuite { background: var(--standby-fond); box-shadow: inset 0 0 0 2px var(--standby); } .ensuite .nom small { color: var(--standby); } .ensuite .nom b { font-size: 20px; line-height: 26px; }
    @media (max-width: 760px) { li { grid-template-columns: 48px minmax(0, 1fr) 116px; } .ef-btn { grid-column: 3; } .consignes { grid-column: 2 / -1; grid-row: 2; } }
  `,
})
export class ListeLive {
  readonly vue = input.required<VueDirect>();
  readonly jouer = output<Id>();
  private readonly store = inject(EvenementStore);

  protected readonly lignes = computed(() => {
    const regies = this.store.evenement()!.regies, libelles: Record<Bloc['etat'], string> = { passee: '', encours: '▶ En cours', ensuite: 'Ensuite', avenir: '', sautee: 'Sautée' };
    return [...this.vue().blocs, ...this.vue().sautees].map((b) => ({
      id: b.sequence.id, etat: b.etat, nom: b.sequence.nom || 'Sans nom', heure: b.debut ? heureCourte(b.debut) : '', libelle: libelles[b.etat],
      consignes: regies.filter((r) => b.sequence.consignes[r.id]).map((r) => ({ regie: r.nom, texte: b.sequence.consignes[r.id].map((c) => c.texte).join(', ') || 'À compléter' })),
    }));
  });
}
