import { Component, computed, effect, ElementRef, inject, input, linkedSignal, output, untracked, viewChild } from '@angular/core';
import { injectDispatch } from '@ngrx/signals/events';
import { idDepuisNom, type Evenement, type Id, type Personne } from '@eventflow/domaine';
import { evenementEvents } from '../../core/evenement/evenement.events';
import { CodePersonnel } from './code-personnel';
import { droitsEnTexte, ROLES } from './textes';

@Component({
  selector: 'ef-fiche-personne',
  imports: [CodePersonnel],
  template: `
    @let e = evenement();
    @let p = personne();
    <div class="identite">
      <div class="ef-champ">
        <label for="prenom">Prénom affiché</label>
        <input #prenom id="prenom" [value]="p.prenom" (change)="dispatch.commandeDemandee({ type: 'modifierPersonne', personneId: p.id, prenom: prenom.value })" (keydown.enter)="prenom.blur()" placeholder="Prénom ou surnom" maxlength="40" autocomplete="off">
      </div>
      @if (!confirmer()) { <button type="button" class="ef-btn ef-btn--danger" [disabled]="e.personnes.length === 1" [attr.aria-label]="'Retirer ' + (p.prenom || 'cette personne') + ' de l’équipe'" (click)="confirmer.set(true)">Retirer</button> }
    </div>
    @if (confirmer()) {
      <div class="confirmation" role="alert">
        <p>Retirer {{ p.prenom || 'cette personne' }} ? Son code ne marchera plus.</p>
        <div class="suite">
          <button type="button" class="ef-btn" (click)="confirmer.set(false)">Garder</button>
          <button type="button" class="ef-btn ef-btn--danger" (click)="retirer()">Retirer de l’équipe</button>
        </div>
      </div>
    }
    @if (homonyme()) { <p class="homonyme" role="status">Ce prénom existe déjà. Ajoute une initiale pour les distinguer au casque.</p> }

    <ef-code-personnel [evenement]="e" [personne]="p" />

    <section>
      <h3>Rôle dans l’organisation</h3>
      <div class="suite">
        @for (r of roles; track r.id) { <button type="button" class="ef-pastille" [attr.aria-pressed]="p.roles.includes(r.id)" (click)="dispatch.commandeDemandee({ type: 'basculerRole', personneId: p.id, role: r.id })">{{ r.nom }}</button> }
      </div>
    </section>
    <section>
      <h3>Régies tenues</h3>
      <p class="doux">Touche une régie déjà prise pour la transférer.</p>
      <div class="suite">
        @for (r of regies(); track r.id) {
          <button type="button" class="ef-pastille" [attr.aria-pressed]="r.aLui" (click)="dispatch.commandeDemandee({ type: 'attribuerRegie', regieId: r.id, personneId: r.aLui ? null : p.id })">{{ r.nom }}@if (!r.aLui) {<span> · {{ r.par }}</span>}</button>
        }
      </div>
      <form (submit)="$event.preventDefault(); ajouterRegie(regie.value); regie.value = ''">
        <div class="ef-champ"><input #regie aria-label="Nouvelle régie" placeholder="Autre régie : danse, accueil…" maxlength="40" autocomplete="off"></div>
        <button type="submit" class="ef-btn">Ajouter</button>
      </form>
    </section>
    <p class="droits">{{ droits() }}</p>
  `,
  styles: `
    :host { display: grid; gap: 18px; }
    .identite, form { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: end; gap: 10px; }
    .identite .ef-btn, form .ef-btn { min-height: var(--hauteur-bouton); }
    form { margin-top: 12px; }
    .confirmation { display: grid; gap: 10px; font-size: 16px; }
    .homonyme { margin-top: -8px; color: var(--danger); }
    h3 { margin-bottom: 8px; font-size: 17px; line-height: 24px; font-weight: 600; }
    .doux { margin: -4px 0 10px; }
    .droits { font-size: 16px; line-height: 23px; color: var(--texte-doux); }
  `,
})
export class FichePersonne {
  readonly evenement = input.required<Evenement>();
  readonly personne = input.required<Personne>();
  readonly retiree = output<void>();
  protected readonly dispatch = injectDispatch(evenementEvents);
  protected readonly roles = ROLES;
  private readonly prenom = viewChild.required<ElementRef<HTMLInputElement>>('prenom');
  private readonly id = computed<Id>(() => this.personne().id);
  /** Changer de personne referme la question. */
  protected readonly confirmer = linkedSignal({ source: this.id, computation: () => false });

  constructor() {
    // Une personne sans prénom vient d'être ajoutée : c'est la première chose à écrire.
    effect(() => {
      this.id();
      const champ = this.prenom().nativeElement;
      if (!untracked(this.personne).prenom) champ.focus();
    });
  }

  protected readonly homonyme = computed(() => {
    const { id, prenom } = this.personne(), nom = prenom.trim().toLowerCase();
    return !!nom && this.evenement().personnes.some((p) => p.id !== id && p.prenom.trim().toLowerCase() === nom);
  });
  protected readonly regies = computed(() => {
    const { regies, affectations, personnes } = this.evenement(), moi = this.id();
    return regies.map((r) => {
      const par = personnes.find((p) => p.id === affectations[r.id]);
      return { ...r, aLui: par?.id === moi, par: par ? par.prenom || 'Sans prénom' : 'personne' };
    });
  });
  protected readonly droits = computed(() => droitsEnTexte(this.evenement(), this.personne()));

  protected retirer(): void {
    this.dispatch.commandeDemandee({ type: 'retirerPersonne', personneId: this.id() });
    this.retiree.emit();
  }
  protected ajouterRegie(nom: string): void {
    if (nom.trim()) this.dispatch.commandeDemandee({ type: 'ajouterRegie', regieId: idDepuisNom(nom), nom, personneId: this.id() });
  }
}
