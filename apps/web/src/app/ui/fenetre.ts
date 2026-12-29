import { afterNextRender, Component, type ElementRef, input, type OnDestroy, output, viewChild } from '@angular/core';

/** Une fenêtre au-dessus de la page. Le navigateur garde le curseur dedans, et Échap la ferme. */
@Component({
  selector: 'ef-fenetre',
  template: `
    <dialog #boite class="ef" [attr.aria-label]="titre()" (cancel)="$event.preventDefault(); fermee.emit()" (close)="fermee.emit()">
      <header>
        <div><h2>{{ titre() }}</h2><ng-content select="[precision]" /></div>
        <button type="button" class="ef-nu" aria-label="Fermer" (click)="fermee.emit()"><svg width="18" height="18" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M3 3l10 10M13 3L3 13" /></svg></button>
      </header>
      <ng-content />
    </dialog>
  `,
  styles: `
    dialog { width: calc(100% - 48px); max-width: 720px; max-height: calc(100dvh - 48px); padding: 20px 24px 24px; overflow-y: auto; border: 1px solid var(--bordure-bouton); border-radius: 16px; background: var(--surface); }
    dialog::backdrop { background: var(--puits); opacity: .78; }
    header { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; margin-bottom: 18px; }
    h2 { font-size: 22px; line-height: 28px; font-weight: 600; }
    header button { flex: none; width: 44px; height: 44px; margin: -8px -10px 0 0; padding: 0; }
    @media (max-width: 600px) { dialog { width: 100%; max-width: none; height: 100dvh; max-height: none; margin: 0; padding: 16px 16px 20px; border: 0; border-radius: 0; } }
  `,
})
export class Fenetre implements OnDestroy {
  readonly titre = input.required<string>();
  /** La personne veut fermer. C'est la page qui retire la fenêtre. */
  readonly fermee = output<void>();
  private readonly boite = viewChild.required<ElementRef<HTMLDialogElement>>('boite');

  private avant: Element | null = null;

  constructor() {
    afterNextRender(() => {
      this.avant = document.activeElement;
      this.boite().nativeElement.showModal();
    });
  }
  /** Le curseur retourne d'où il venait. */
  ngOnDestroy(): void {
    if (this.avant instanceof HTMLElement && this.avant.isConnected) this.avant.focus({ preventScroll: true });
  }
}
