import { afterNextRender, Component, input, linkedSignal } from '@angular/core';
import { form, FormRoot } from '@angular/forms/signals';
import { injectDispatch } from '@ngrx/signals/events';
import type { Evenement } from '@eventflow/domaine';
import { accueilEvents } from './accueil.events';
import { ChampsFiche, ficheDe, ficheValide, versDomaine } from './fiche';

/** La fiche d'un événement déjà créé, ouverte dans sa carte. */
@Component({
  selector: 'ef-modification',
  imports: [ChampsFiche, FormRoot],
  host: { '(keydown.escape)': 'dispatch.editionFermee()' },
  template: `
    <form [formRoot]="formulaire" [attr.aria-label]="'Modifier ' + evenement().nom">
      <ef-champs-fiche [fiche]="formulaire" [prefixe]="evenement().id" />
      <div class="suite">
        <button type="submit" class="ef-btn ef-btn--principal">Enregistrer</button>
        <button type="button" class="ef-btn" (click)="dispatch.editionFermee()">Annuler</button>
      </div>
    </form>
  `,
  styles: `form { display: grid; gap: 16px; max-width: 560px; }`,
})
export class Modification {
  readonly evenement = input.required<Evenement>();
  protected readonly dispatch = injectDispatch(accueilEvents);

  protected readonly formulaire = form(linkedSignal(() => ficheDe(this.evenement())), ficheValide, {
    submission: {
      action: async (f) => this.dispatch.modificationDemandee({ id: this.evenement().id, changements: versDomaine(f().value()) }),
      onInvalid: () => this.formulaire().errorSummary()[0]?.fieldTree().focusBoundControl(),
    },
  });

  constructor() {
    // Sans date, c'est elle qu'on vient ajouter.
    afterNextRender(() => (this.evenement().date ? this.formulaire.nom : this.formulaire.date)().focusBoundControl());
  }
}
