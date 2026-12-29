import { Component, input, output } from '@angular/core';
import { heureDeMinutes, lireHeure } from '@eventflow/domaine';

/** Une heure, réglable au bouton ou au clavier. Elle se tape comme on veut : 16:33, 16h33 ou 1633. */
@Component({
  selector: 'ef-champ-heure',
  host: { role: 'group', '[attr.aria-label]': 'libelle()', '[class.grand]': 'grand()' },
  template: `
    <span aria-hidden="true">{{ libelle() }}</span>
    <button type="button" class="ef-btn ef-carre" [attr.aria-label]="libelle() + ', plus tôt'" [disabled]="bloque()" (click)="cran.emit(-1)">−</button>
    <input #champ class="ef-nu" inputmode="numeric" autocomplete="off" maxlength="5" [attr.aria-label]="libelle()" [readOnly]="bloque()" [value]="texte(heure())" (focus)="champ.select()" (change)="lire(champ)" (keydown.enter)="$event.preventDefault(); champ.blur()">
    <button type="button" class="ef-btn ef-carre" [attr.aria-label]="libelle() + ', plus tard'" [disabled]="bloque()" (click)="cran.emit(1)">+</button>
  `,
  styles: `
    :host { display: flex; align-items: center; }
    span { min-width: 22px; margin-right: 10px; font-size: 15px; font-weight: 600; }
    input { width: 64px; height: 44px; padding: 0; text-align: center; font-size: 18px; font-weight: 600; }
    .ef-carre { width: 44px; min-height: 44px; font-size: 20px; }
    @media (max-width: 600px) { span { min-width: 0; margin-right: 6px; } input { width: 54px; } }
    :host(.grand) span { min-width: 22px; font-size: 17px; }
    :host(.grand) input { width: 92px; height: 48px; font-size: 26px; }
    :host(.grand) .ef-carre { width: 48px; min-height: 48px; font-size: 22px; }
  `,
})
export class ChampHeure {
  readonly libelle = input.required<string>();
  /** En minutes depuis minuit. Dépasse 1440 quand le show passe minuit. */
  readonly heure = input.required<number>();
  readonly grand = input(false);
  readonly bloque = input(false);
  readonly cran = output<-1 | 1>();
  readonly ecrite = output<number>();
  protected readonly texte = heureDeMinutes;

  protected lire(champ: HTMLInputElement): void {
    const lue = lireHeure(champ.value), JOUR = 1440;
    // 00:30 pendant un show commencé la veille : le même jour que l'heure affichée.
    if (lue !== undefined) this.ecrite.emit(lue + Math.round((this.heure() - lue) / JOUR) * JOUR);
    // Illisible, ou ramenée dans les bornes : on remontre l'heure retenue.
    champ.value = heureDeMinutes(this.heure());
  }
}
