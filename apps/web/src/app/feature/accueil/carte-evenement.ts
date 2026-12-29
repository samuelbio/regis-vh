import { Component, computed, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { injectDispatch } from '@ngrx/signals/events';
import { dateEnTexte, etatEquipe, type Evenement } from '@eventflow/domaine';
import { accueilEvents } from './accueil.events';
import { AccueilStore } from './accueil.store';
import { Modification } from './modification';

const pluriel = (n: number, mot: string) => `${n} ${mot}${n > 1 ? 's' : ''}`;

@Component({
  selector: 'ef-carte-evenement',
  imports: [Modification, RouterLink],
  template: `
    @let e = evenement();
    <article [attr.aria-labelledby]="'titre-' + e.id">
      <div class="infos">
        <h3 class="titre" [id]="'titre-' + e.id">{{ e.nom }}</h3>
        <p>{{ quand() }}</p>
        <p class="etat">@if (e.direct) { <b>Live ouvert</b> } @else { {{ resume() }} }</p>
      </div>
      @if (store.enEdition() === e.id) {
        <ef-modification class="edition" [evenement]="e" />
      } @else {
        <div class="suite">
          @if (confirmer()) {
            <button type="button" class="ef-btn" (click)="confirmer.set(false)">Garder</button>
            <button type="button" class="ef-btn ef-btn--danger" (click)="dispatch.suppressionDemandee(e.id)">Supprimer pour de bon</button>
          } @else {
            @if (!e.direct) { <button type="button" class="ef-lien" [attr.aria-label]="'Supprimer ' + e.nom" (click)="confirmer.set(true)">Supprimer</button> }
            <button type="button" class="ef-btn" [attr.aria-label]="(e.date ? 'Modifier ' : 'Ajouter une date à ') + e.nom" (click)="dispatch.editionOuverte(e.id)">{{ e.date ? 'Modifier' : 'Ajouter une date' }}</button>
            <a class="ef-btn" [attr.aria-label]="'Équipe de ' + e.nom" [routerLink]="['/e', e.id, 'equipe']">Équipe</a>
            <a class="ef-btn ef-btn--principal" [attr.aria-label]="'Préparer ' + e.nom" [routerLink]="['/e', e.id]">Préparer</a>
          }
        </div>
      }
    </article>
  `,
  styles: `
    :host { display: block; }
    article { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 16px 24px; padding: 20px 24px; border-radius: var(--rayon-carte); border: 1px solid var(--bordure); background: var(--surface); }
    .infos { flex: 1 1 260px; min-width: 0; overflow-wrap: anywhere; }
    .infos p { margin-top: 4px; font-size: 16px; color: var(--texte-doux); }
    .etat b { font-weight: 600; color: var(--go-texte); }
    .edition { flex: 1 1 100%; }
    @media (max-width: 600px) { article { padding: 16px; } }
  `,
})
export class CarteEvenement {
  readonly evenement = input.required<Evenement>();
  protected readonly store = inject(AccueilStore);
  protected readonly dispatch = injectDispatch(accueilEvents);
  protected readonly confirmer = signal(false);

  protected readonly quand = computed(() => dateEnTexte(this.evenement().date));
  protected readonly resume = computed(() => {
    const e = this.evenement(), { regies, regiesTenues } = etatEquipe(e), vides = regies - regiesTenues;
    return `${e.type === 'Autre' ? '' : `${e.type}, `}${pluriel(e.sequences.length, 'séquence')}, ${!regies ? 'aucune régie' : vides ? `${pluriel(vides, 'régie')} sans personne` : 'équipe complète'}`;
  });
}
