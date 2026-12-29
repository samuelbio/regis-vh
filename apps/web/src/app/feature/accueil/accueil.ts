import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { injectDispatch } from '@ngrx/signals/events';
import { accueilEvents } from './accueil.events';
import { AccueilStore } from './accueil.store';
import { CarteEvenement } from './carte-evenement';
import { Creation } from './creation';

@Component({
  selector: 'ef-accueil',
  imports: [CarteEvenement, Creation, RouterLink],
  template: `
    <div class="ef ecran">
      <header>
        <span class="marque">EventFlow Pro</span>
        <div class="suite">
          @if (store.prenom(); as prenom) { <span>Bonjour {{ prenom }}</span> }
          <a routerLink="/rejoindre" class="ef-btn">J’ai un code</a>
        </div>
      </header>
      <div class="corps">
        <main>
          <h1>Mes événements</h1>
          <p class="annonce" role="status">{{ store.annonce() }}</p>
          @if (store.indisponible(); as raison) {
            <div class="vide" role="alert">
              <p>{{ raison }}</p>
              <button type="button" class="ef-btn" (click)="dispatch.affiche()">Réessayer</button>
            </div>
          } @else if (store.evenements(); as evenements) {
            @for (g of groupes(); track g.titre) {
              <section>
                <h2>{{ g.titre }}</h2>
                <ul>@for (e of g.evenements; track e.id) { <li><ef-carte-evenement [evenement]="e" /></li> }</ul>
              </section>
            }
            @if (!evenements.length) {
              <div class="vide">
                <p>Aucun événement pour l’instant. Crée le tien, ou commence par l’exemple : un concert complet avec une équipe fictive.</p>
                <button type="button" class="ef-btn" [disabled]="store.occupe()" (click)="dispatch.exempleDemande()">Ouvrir l’exemple</button>
              </div>
            } @else {
              <button type="button" class="ef-lien exemple" [disabled]="store.occupe()" (click)="dispatch.exempleDemande()">Ajouter le concert d’exemple</button>
            }
          } @else {
            <p class="doux">Chargement…</p>
          }
        </main>
        @if (store.evenements()) { <aside><ef-creation /></aside> }
      </div>
      @if (store.erreur(); as erreur) {
        <button type="button" class="erreur" role="alert" (click)="dispatch.erreurFermee()">{{ erreur }}</button>
      }
    </div>
  `,
  styles: `
    header { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 4px 24px; padding: 12px 20px; background: var(--surface-haute); border-bottom: 1px solid var(--puits); font-size: 16px; line-height: 32px; }
    header .suite { align-items: center; gap: 4px 20px; }
    .marque { font-size: 18px; font-weight: 600; }
    main { flex: 999 1 520px; min-width: 0; padding: 28px 32px 32px; }
    h1 { font-size: 32px; line-height: 40px; font-weight: 600; }
    .annonce { min-height: 24px; margin: 4px 0 8px; font-size: 16px; line-height: 24px; color: var(--selection-texte); }
    section { margin-bottom: 28px; } h2 { margin-bottom: 10px; font-size: 15px; font-weight: 600; color: var(--texte-doux); }
    ul { display: grid; gap: 12px; }
    .vide { display: grid; gap: 16px; justify-items: start; max-width: 560px; font-size: 17px; line-height: 26px; }
    .exemple { margin-left: -8px; }
    aside { display: flex; flex: 1 1 400px; min-width: 0; padding: 28px 24px; background: var(--surface); border-left: 1px solid var(--puits); }
    .erreur { position: fixed; z-index: 30; left: 50%; top: 16px; translate: -50% 0; width: max-content; max-width: min(560px, calc(100vw - 32px)); padding: 14px 20px; border-radius: 12px; border: 2px solid var(--danger); background: var(--surface-haute); color: var(--texte); font-size: 16px; line-height: 22px; text-align: left; }
    @media (max-width: 600px) { main, aside { padding: 20px; } }
  `,
})
export class Accueil {
  protected readonly store = inject(AccueilStore);
  protected readonly dispatch = injectDispatch(accueilEvents);

  protected readonly groupes = computed(() => {
    const { aVenir, sansDate, passes } = this.store.ranges();
    return [
      { titre: 'À venir', evenements: aVenir },
      { titre: 'Date à définir', evenements: sansDate },
      { titre: 'Passés', evenements: passes },
    ].filter((g) => g.evenements.length);
  });

  constructor() {
    this.dispatch.affiche();
  }
}
