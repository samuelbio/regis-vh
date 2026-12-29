import { Component, computed, DestroyRef, effect, inject, input, untracked } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { injectDispatch } from '@ngrx/signals/events';
import { regiesSansPersonne, regiesTenues } from '@eventflow/domaine';
import { evenementEvents } from '../../core/evenement/evenement.events';
import { EvenementStore } from '../../core/evenement/evenement.store';
import { Horaires } from './horaires';

/** Ouvre l'événement de l'adresse, puis montre ses écrans, l'état de la connexion et les refus. */
@Component({
  selector: 'ef-evenement-layout',
  imports: [Horaires, RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    @if (store.refus(); as refus) {
      <main class="ef message">
        <h1 class="titre">On ne peut pas ouvrir cet événement</h1>
        <p>{{ refus }}</p>
        <div class="suite">
          <a routerLink="/rejoindre" class="ef-btn ef-btn--principal">Entrer un code</a>
          <a routerLink="/" class="ef-btn">Revenir à l’accueil</a>
        </div>
      </main>
    } @else if (store.evenement(); as e) {
      @if (store.connexion() === 'hors-ligne') {
        <p class="coupure" role="status">Connexion perdue. Plus rien n’arrive ni ne part. Nouvel essai en cours…</p>
      }
      <header class="ef">
        <a [routerLink]="cle() ? '/rejoindre' : '/'" class="ef-btn retour" aria-label="Tous les événements"><svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 3L5 9l6 6" /></svg></a>
        <h1>{{ e.nom }}</h1>
        @if (store.peutPreparer()) {
          <nav class="ef-select" aria-label="Menu de l’événement">
            <a routerLink="equipe" routerLinkActive ariaCurrentWhenActive="page">Équipe</a>
            <a routerLink="preparer" routerLinkActive #preparer="routerLinkActive" ariaCurrentWhenActive="page">Préparer</a>
          </nav>
          @if (preparer.isActive) { <ef-horaires [evenement]="e" /> }
          <div class="droite">
            <button type="button" class="ef-btn" [disabled]="!store.annulable()" (click)="dispatch.annulationDemandee()">Annuler</button>
            @if (preparer.isActive && regiesVides(); as v) { <a class="ef-btn ef-btn--alerte" routerLink="preparer" [queryParams]="v.ou">{{ v.nombre }} {{ v.nombre > 1 ? 'régies' : 'régie' }} sans personne</a> }
          </div>
        }
        @if (moi(); as m) { <p class="moi"><b>{{ m.prenom }}</b> {{ m.regies }}</p> }
      </header>
      <router-outlet />
    } @else {
      <main class="ef message" role="status">
        <p>{{ store.connexion() === 'hors-ligne' ? 'Le serveur ne répond pas. Vérifie que tu es sur le bon Wi-Fi. Nouvel essai en cours…' : 'Connexion…' }}</p>
      </main>
    }
    @if (store.erreur(); as erreur) {
      <button type="button" class="erreur" role="alert" (click)="dispatch.erreurFermee()">{{ erreur }}</button>
    }
  `,
  styles: `
    :host { display: flex; flex-direction: column; min-height: 100dvh; }
    header { display: flex; flex-wrap: wrap; align-items: center; gap: 12px 16px; padding: 12px 20px; background: var(--surface-haute); border-bottom: 1px solid var(--trait); }
    h1 { font-size: 18px; line-height: 24px; font-weight: 600; overflow-wrap: anywhere; }
    .retour { width: 44px; padding: 0; }
    ef-horaires { margin: 0 auto; }
    .droite { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 12px; margin-left: auto; }
    .moi { margin-left: auto; font-size: 16px; color: var(--texte-doux); } .moi b { font-weight: 600; color: var(--texte); }
    .message { max-width: 520px; margin: 15vh auto 0; padding: 0 24px; display: grid; gap: 16px; justify-items: start; font-size: 17px; line-height: 26px; }
    .coupure { position: sticky; top: 0; z-index: 20; padding: 12px 20px; background: var(--retard); color: var(--fond); font-size: 16px; font-weight: 600; text-align: center; }
    .erreur { position: fixed; z-index: 30; left: 50%; top: 16px; translate: -50% 0; width: max-content; max-width: min(560px, calc(100vw - 32px)); padding: 14px 20px; border-radius: 12px; border: 2px solid var(--danger); background: var(--surface-haute); color: var(--texte); font-size: 16px; line-height: 22px; text-align: left; }
  `,
})
export class EvenementLayout {
  readonly id = input.required<string>();
  readonly cle = input<string>();
  protected readonly store = inject(EvenementStore);
  protected readonly dispatch = injectDispatch(evenementEvents);

  /** Qui est entré avec son code. Rien pour l'appareil qui organise. */
  protected readonly moi = computed(() => {
    const e = this.store.evenement(), a = this.store.acteur();
    const p = a?.type === 'personne' && e?.personnes.find((x) => x.id === a.personneId);
    return p && { prenom: p.prenom, regies: regiesTenues(e!, p.id).map((r) => r.nom).join(', ') };
  });

  /** Les régies utilisées que personne ne tient, et où trouver la première. */
  protected readonly regiesVides = computed(() => {
    const e = this.store.evenement(), vides = e ? regiesSansPersonne(e) : [];
    return vides.length ? { nombre: vides.length, ou: { regie: vides[0].id, sequence: e!.sequences.find((s) => s.consignes[vides[0].id])?.id } } : null;
  });

  constructor() {
    effect(() => {
      const id = this.id(), cle = this.cle();
      untracked(() => this.dispatch.ouvert({ id, cle }));
    });
    inject(DestroyRef).onDestroy(() => this.dispatch.quitte());
  }
}
