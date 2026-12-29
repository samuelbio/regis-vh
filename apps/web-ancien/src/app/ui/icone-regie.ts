import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { ICONE_AUTRE, modeleRegie } from '@eventflow/domaine';

@Component({
  selector: 'ef-icone-regie',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="var(--texte-doux)" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path [attr.d]="trace()" /></svg>`,
  styles: `:host { display: inline-flex; flex: none; }`,
})
export class IconeRegie {
  readonly regieId = input.required<string>();
  protected readonly trace = computed(() => modeleRegie(this.regieId())?.icone ?? ICONE_AUTRE);
}
