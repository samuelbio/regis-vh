import { Component, inject, signal } from '@angular/core';
import { form, FormRoot } from '@angular/forms/signals';
import { injectDispatch } from '@ngrx/signals/events';
import { TYPES_EVENEMENT } from '@eventflow/domaine';
import { accueilEvents } from './accueil.events';
import { AccueilStore } from './accueil.store';
import { ChampsFiche, FICHE_VIDE, ficheValide, versDomaine } from './fiche';

/** On ne demande que le nom et la date. Tout événement part avec ces régies, à régler ensuite dans l'équipe. */
const DEPART = { type: 'Autre', regies: TYPES_EVENEMENT[0].regies };

@Component({
  selector: 'ef-creation',
  imports: [ChampsFiche, FormRoot],
  template: `
    <form [formRoot]="formulaire">
      <h2 class="titre">Créer un événement</h2>
      <ef-champs-fiche [fiche]="formulaire" prefixe="creation" [avecHeure]="false" exemple="Concert de fin d’année" />
      <button type="submit" class="ef-btn ef-btn--principal creer" [disabled]="store.occupe()">Créer l’événement</button>
    </form>
  `,
  styles: `
    :host { flex: 1; min-width: 0; }
    form { display: grid; gap: 22px; }
    .creer { min-height: 52px; font-size: 17px; }
  `,
})
export class Creation {
  protected readonly store = inject(AccueilStore);
  private readonly dispatch = injectDispatch(accueilEvents);

  /** Un échec garde ce qui a été tapé ; une réussite ouvre la préparation. */
  protected readonly formulaire = form(signal(FICHE_VIDE), ficheValide, {
    submission: {
      action: async (f) => this.dispatch.creationDemandee({ ...DEPART, ...versDomaine(f().value()), createur: this.store.prenom() }),
      onInvalid: () => this.formulaire().errorSummary()[0]?.fieldTree().focusBoundControl(),
    },
  });
}
