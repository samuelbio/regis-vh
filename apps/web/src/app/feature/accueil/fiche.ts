import { Component, computed, input } from '@angular/core';
import { FormField, maxLength, schema, validate, type FieldTree } from '@angular/forms/signals';
import { heureDeMinutes, jourDe, lireHeure, type Evenement } from '@eventflow/domaine';

/** La fiche telle qu'on la tape : l'heure reste un texte jusqu'à l'envoi. */
export interface Fiche {
  nom: string;
  date: string;
  heure: string;
}

export const FICHE_VIDE: Fiche = { nom: '', date: '', heure: '16:00' };
export const ficheDe = (e: Evenement): Fiche => ({ nom: e.nom, date: e.date, heure: heureDeMinutes(e.debut) });
/** À n'appeler qu'une fois la fiche valide. */
export const versDomaine = ({ nom, date, heure }: Fiche) => ({ nom, date, debut: lireHeure(heure) });

export const ficheValide = schema<Fiche>((f) => {
  validate(f.nom, ({ value }) => (value().trim() ? null : { kind: 'nom', message: 'Donne d’abord un nom à l’événement.' }));
  maxLength(f.nom, 120, { message: '120 caractères au maximum.' });
  validate(f.heure, ({ value }) => (lireHeure(value()) === undefined ? { kind: 'heure', message: 'Écris l’heure comme 16:30.' } : null));
});

/** Les champs communs à la création et à la modification. */
@Component({
  selector: 'ef-champs-fiche',
  imports: [FormField],
  template: `
    @let f = fiche();
    <div class="ef-champ large">
      <label [for]="prefixe() + '-nom'">Nom</label>
      <input [id]="prefixe() + '-nom'" [formField]="f.nom" [placeholder]="exemple()" autocomplete="off" [attr.aria-invalid]="faute(f.nom) ? true : null" [attr.aria-describedby]="prefixe() + '-nom-aide'">
      <p class="ef-champ__aide" [id]="prefixe() + '-nom-aide'" aria-live="polite">{{ faute(f.nom) }}</p>
    </div>
    <div class="ef-champ" [class.large]="!avecHeure()">
      <label [for]="prefixe() + '-date'">Date</label>
      <input [id]="prefixe() + '-date'" type="date" [formField]="f.date" [attr.aria-invalid]="faute(f.date) ? true : null" [attr.aria-describedby]="prefixe() + '-date-aide'">
      <p class="ef-champ__aide" [class.note]="!faute(f.date)" [id]="prefixe() + '-date-aide'" aria-live="polite">{{ faute(f.date) || (passee() ? 'Cette date est déjà passée.' : '') }}</p>
    </div>
    @if (avecHeure()) {
      <div class="ef-champ">
        <label [for]="prefixe() + '-heure'">Début</label>
        <input [id]="prefixe() + '-heure'" [formField]="f.heure" inputmode="numeric" placeholder="16:00" autocomplete="off" [attr.aria-invalid]="faute(f.heure) ? true : null" [attr.aria-describedby]="prefixe() + '-heure-aide'">
        <p class="ef-champ__aide" [id]="prefixe() + '-heure-aide'" aria-live="polite">{{ faute(f.heure) }}</p>
      </div>
    }
  `,
  styles: `
    :host { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px 12px; }
    .large { grid-column: 1 / -1; }
    .ef-champ__aide:empty { display: none; }
    .note { color: var(--texte-doux); }
    [aria-invalid] { border-color: var(--danger); }
  `,
})
export class ChampsFiche {
  readonly fiche = input.required<FieldTree<Fiche>>();
  /** Pour relier étiquettes et champs quand deux fiches sont à l'écran. */
  readonly prefixe = input.required<string>();
  readonly exemple = input('');
  /** À la création, on ne demande que l'essentiel : l'heure se règle ensuite. */
  readonly avecHeure = input(true);

  protected readonly passee = computed(() => {
    const date = this.fiche().date().value();
    return !!date && date < jourDe(Date.now());
  });
  /** On ne reproche rien avant que la personne ait quitté le champ ou envoyé la fiche. */
  protected faute(champ: FieldTree<string>): string {
    const { touched, errors } = champ();
    const [erreur] = touched() ? errors() : [];
    // Une date à moitié tapée arrive sans message : c'est le navigateur qui la refuse.
    return erreur ? (erreur.message ?? 'Cette date n’est pas complète, ou n’existe pas.') : '';
  }
}
