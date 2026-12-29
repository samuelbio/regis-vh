import { Component, computed, DestroyRef, inject, input } from '@angular/core';
import { injectDispatch } from '@ngrx/signals/events';
import { changerDebut, changerFin, cran, dureeEnTexte, heureDeMinutes, horsSequence, pasDe, type Creneau } from '@eventflow/domaine';
import { evenementEvents } from '../../core/evenement/evenement.events';
import { ChampHeure } from './champ-heure';
import { preparerEvents, type Cible } from './preparer.events';
import { PreparerStore } from './preparer.store';

/** La consigne choisie : ce qu'il faut faire, et de quand à quand. Une instance par consigne. */
@Component({
  selector: 'ef-reglage-consigne',
  imports: [ChampHeure],
  template: `
    @if (store.choisie(); as c) {
      <div class="ligne">
        <b>{{ c.regie.nom }}{{ c.personne ? ', ' + (c.personne.prenom || 'sans prénom') : '' }}</b>
        @if (ecrit()) {
          <input #texte class="champ" aria-label="Consigne" placeholder="Écris la consigne" maxlength="200" autocomplete="off" [readOnly]="!store.enLigne()" [value]="c.consigne.texte" (input)="taper(texte.value)" (blur)="garder()" (keydown.enter)="texte.blur()">
          <ef-champ-heure libelle="De" [heure]="c.ligne.debut + c.creneau.debut" [bloque]="!store.enLigne()" (cran)="debut(cran('debut', $event))" (ecrite)="debut($event - c.ligne.debut)" />
          <ef-champ-heure libelle="à" [heure]="c.ligne.debut + c.creneau.fin" [bloque]="!store.enLigne()" (cran)="fin(cran('fin', $event))" (ecrite)="fin($event - c.ligne.debut)" />
          <button type="button" class="ef-btn ef-btn--danger" [disabled]="!store.enLigne()" (click)="retirer()">Retirer</button>
        } @else { <p class="lue">{{ c.consigne.texte || 'Consigne à écrire' }}, de {{ heure(c.ligne.debut + c.creneau.debut) }} à {{ heure(c.ligne.debut + c.creneau.fin) }}</p> }
      </div>
      <p role="status" [class.tardive]="tardive()">{{ info() }}</p>
    }
  `,
  styles: `
    :host { display: grid; gap: 8px; }
    .ligne { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 20px; }
    b { font-size: 17px; font-weight: 600; }
    .champ { flex: 1 1 260px; min-width: 0; height: 44px; padding: 0 12px; border: 1px solid var(--bordure-champ); border-radius: var(--rayon-bouton); background: var(--fond); color: var(--texte); font-size: 16px; }
    p { font-size: 15px; line-height: 21px; color: var(--texte-doux); } .lue { font-size: 16px; color: var(--texte); } .tardive { color: var(--danger); }
    @media (max-width: 600px) { .ligne { justify-content: space-between; gap: 8px; } b { flex: 1; } .champ { order: 1; flex-basis: 100%; } ef-champ-heure { order: 2; } }
  `,
})
export class ReglageConsigne {
  readonly cible = input.required<Cible>();
  protected readonly store = inject(PreparerStore);
  private readonly ici = injectDispatch(preparerEvents);
  private readonly dispatch = injectDispatch(evenementEvents);
  protected readonly heure = heureDeMinutes;
  private brouillon: string | null = null;

  protected readonly ecrit = computed(() => this.store.organise() || this.store.mesRegies().includes(this.cible().regieId));
  protected readonly tardive = computed(() => { const c = this.store.choisie(); return !!c && horsSequence(c.consigne, c.ligne.sequence.duree); });
  protected readonly info = computed(() => {
    const { creneau, voisines, ligne } = this.store.choisie()!;
    if (this.tardive()) return `Après la fin de la séquence, à ${heureDeMinutes(ligne.debut + ligne.sequence.duree)} : change son heure.`;
    const autres = voisines.map((v) => `${v.regie.nom}, ${(v.consigne.texte || 'consigne à écrire').replace(/^./, (x) => x.toLowerCase())}`).join(' ; ');
    return `Pendant ${dureeEnTexte(creneau.fin - creneau.debut)}.${autres ? ` En même temps : ${autres}.` : ''}`;
  });

  constructor() {
    // Choisir une autre barre, ou quitter la page, garde ce qui vient d'être tapé.
    inject(DestroyRef).onDestroy(() => this.garder());
  }

  /** La barre change pendant la frappe ; l'enregistrement attend la fin. */
  protected taper(texte: string): void {
    this.brouillon = texte;
    this.ici.apercuChange({ type: 'modifierConsigne', ...this.cible(), texte });
  }
  protected garder(): void {
    const texte = this.brouillon;
    if (texte === null) return;
    this.brouillon = null;
    this.dispatch.commandeDemandee({ type: 'modifierConsigne', ...this.cible(), texte });
  }

  /** Lit le store, pas l'écran : deux clics rapides font deux pas. */
  protected cran(bord: keyof Creneau, sens: -1 | 1): number {
    const { ligne, creneau } = this.store.choisie()!;
    return cran(ligne.debut, creneau[bord], pasDe(ligne.sequence.duree), sens);
  }
  protected debut(vers: number): void {
    const { creneau, ligne } = this.store.choisie()!;
    this.placer(changerDebut(creneau, ligne.sequence.duree, vers));
  }
  protected fin(vers: number): void {
    const { creneau, ligne } = this.store.choisie()!;
    this.placer(changerFin(creneau, ligne.sequence.duree, vers));
  }
  private placer({ debut, fin }: Creneau): void {
    const { creneau } = this.store.choisie()!;
    if (debut !== creneau.debut || fin !== creneau.fin) this.dispatch.commandeDemandee({ type: 'modifierConsigne', ...this.cible(), debut, fin });
  }
  protected retirer(): void {
    this.brouillon = null;
    this.dispatch.commandeDemandee({ type: 'retirerConsigne', ...this.cible() });
    this.ici.consigneChoisie(null);
  }
}
