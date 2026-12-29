import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { EvenementStore } from '../application/evenement.store';

/** Barre du haut des écrans de préparation : retour, nom, Équipe / Préparer, puis ce que l'écran y ajoute. */
@Component({
  selector: 'ef-entete',
  imports: [RouterLink, RouterLinkActive],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="ef">
      <div class="gauche">
        <a routerLink="/" class="ef-btn retour" aria-label="Tous les événements">
          <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 3L5 9l6 6" /></svg>
        </a>
        <h1>{{ store.evenement()?.nom }}</h1>
        <nav class="ef-select" aria-label="Menu de l’événement">
          <a routerLink="../equipe" routerLinkActive ariaCurrentWhenActive="page">Équipe</a>
          <a routerLink="../preparer" routerLinkActive ariaCurrentWhenActive="page">Préparer</a>
        </nav>
      </div>
      <ng-content select="[milieu]" />
      <div class="droite"><ng-content /></div>
    </header>
  `,
  styles: `
    header { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px 24px; padding: 12px 20px; background: var(--surface-haute); border-bottom: 1px solid #000; }
    .gauche { flex: 1 1 380px; display: flex; flex-wrap: wrap; align-items: center; gap: 8px 14px; }
    .retour { width: 44px; padding: 0; }
    h1 { font-size: 18px; line-height: 24px; font-weight: 600; }
    .droite { flex: 1 1 240px; display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 12px; }
  `,
})
export class Entete {
  protected readonly store = inject(EvenementStore);
}
