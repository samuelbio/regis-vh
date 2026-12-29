import { DestroyRef, inject, Injectable, signal } from '@angular/core';

/** L'heure de référence du show, la même sur tous les appareils. Avance une fois par seconde. */
@Injectable({ providedIn: 'root' })
export class Horloge {
  private decalage = 0;
  private minuteur = 0;
  private readonly instant = signal(Date.now());
  readonly maintenant = this.instant.asReadonly();

  constructor() {
    this.battre();
    const reveil = () => document.visibilityState === 'visible' && this.battre();
    document.addEventListener('visibilitychange', reveil);
    inject(DestroyRef).onDestroy(() => { clearTimeout(this.minuteur); document.removeEventListener('visibilitychange', reveil); });
  }

  recaler(decalage: number): void {
    this.decalage = decalage;
    this.battre();
  }

  /** Remet l'heure juste après un changement, sans attendre la seconde suivante. */
  rafraichir(): void {
    this.instant.set(Date.now() + this.decalage);
  }

  private battre(): void {
    clearTimeout(this.minuteur);
    this.rafraichir();
    // On vise le début de la prochaine seconde : pas de dérive, et tous les écrans changent ensemble.
    this.minuteur = window.setTimeout(() => this.battre(), 1_000 - (this.instant() % 1_000) + 5);
  }
}
