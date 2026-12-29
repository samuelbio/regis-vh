import { Component, computed, input } from '@angular/core';
import { injectDispatch } from '@ngrx/signals/events';
import { dureeEnTexte, dureeTotale, heureDeMinutes, lireHeure, type Evenement } from '@eventflow/domaine';
import { evenementEvents } from '../../core/evenement/evenement.events';

/** Début, durée et fin. La fin se calcule à partir des durées. */
@Component({
  selector: 'ef-horaires',
  template: `
    <dl class="ef-etat">
      <div><dt><label for="debut">Début</label></dt><dd><input id="debut" #debut inputmode="numeric" autocomplete="off" [value]="heure(evenement().debut)" [disabled]="!!evenement().direct" (change)="changer(debut)" (keydown.enter)="debut.blur()"></dd></div>
      <div><dt>Durée</dt><dd>{{ duree(total()) }}</dd></div>
      <div><dt>Fin</dt><dd>{{ heure(evenement().debut + total()) }}</dd></div>
    </dl>
  `,
  styles: `
    dl { margin: 0; }
    input { width: 76px; padding: 0; border: 0; border-radius: 4px; background: none; color: inherit; font-size: 26px; line-height: 32px; font-weight: 600; }
    input:hover:enabled { background: var(--surface); }
    @media (max-width: 600px) {
      :host { flex: 1 1 100%; } dl { display: flex; } dl > div { flex: 1; min-width: 0; padding: 6px 14px; }
      dd, input { font-size: 20px !important; line-height: 26px !important; } input { width: 100%; }
    }
  `,
})
export class Horaires {
  readonly evenement = input.required<Evenement>();
  private readonly dispatch = injectDispatch(evenementEvents);
  protected readonly total = computed(() => dureeTotale(this.evenement()));
  protected readonly heure = heureDeMinutes;
  protected readonly duree = dureeEnTexte;

  protected changer(champ: HTMLInputElement): void {
    const debut = lireHeure(champ.value);
    // Une heure illisible laisse la place à l'heure enregistrée.
    champ.value = heureDeMinutes(debut ?? this.evenement().debut);
    if (debut !== undefined) this.dispatch.commandeDemandee({ type: 'modifierEvenement', debut });
  }
}
