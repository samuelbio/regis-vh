import { ChangeDetectionStrategy, Component, DestroyRef, effect, inject, input } from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';
import { EvenementStore } from '../application/evenement.store';
import { MesLiens } from '../application/mes-liens';

/** Ouvre l'événement de l'adresse et montre ses écrans, l'état de la connexion et les refus. */
@Component({
  selector: 'ef-evenement',
  imports: [RouterOutlet, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (store.refus(); as refus) {
      <main class="ef message">
        <h1 class="titre">On ne peut pas ouvrir cet événement</h1>
        <p>{{ refus }}</p>
        <a routerLink="/" class="ef-btn">Revenir à l’accueil</a>
      </main>
    } @else if (store.evenement()) {
      @if (store.connexion() === 'hors-ligne') {
        <p class="coupure" role="status">Connexion perdue. Le temps continue, mais plus rien n’arrive ni ne part. Nouvel essai en cours…</p>
      }
      <router-outlet />
    } @else {
      <main class="ef message" role="status"><p>{{ store.connexion() === 'hors-ligne' ? 'Le serveur ne répond pas. Vérifie que tu es sur le bon Wi-Fi. Nouvel essai en cours…' : 'Connexion…' }}</p></main>
    }
    @if (store.erreur(); as erreur) {
      <button type="button" class="erreur" role="alert" (click)="store.effacerErreur()">{{ erreur }}</button>
    }
  `,
  styles: `
    :host { display: block; }
    .message { max-width: 520px; margin: 15vh auto 0; padding: 0 24px; display: grid; gap: 16px; justify-items: start; font-size: 17px; line-height: 26px; }
    .coupure { position: sticky; top: 0; z-index: 20; padding: 12px 20px; background: var(--retard); color: var(--fond); font-size: 16px; font-weight: 600; text-align: center; }
    .erreur { position: fixed; z-index: 30; left: 50%; top: 16px; translate: -50% 0; width: max-content; max-width: min(560px, calc(100vw - 32px)); padding: 14px 20px; border-radius: 12px; border: 2px solid var(--danger); background: var(--surface-haute); color: var(--texte); font-size: 16px; line-height: 22px; text-align: left; box-shadow: 0 8px 32px #000; }
  `,
})
export class EvenementOuvert {
  readonly id = input.required<string>();
  readonly cle = input<string>();
  protected readonly store = inject(EvenementStore);
  private readonly liens = inject(MesLiens);

  constructor() {
    effect(() => this.store.ouvrir(this.id(), this.cle()));
    effect(() => {
      const cle = this.cle(), nom = this.store.evenement()?.nom;
      if (cle && nom) this.liens.garder({ id: this.id(), cle, nom });
    });
    inject(DestroyRef).onDestroy(() => this.store.fermer());
  }
}
