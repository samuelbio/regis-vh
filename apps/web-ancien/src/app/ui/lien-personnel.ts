import { ChangeDetectionStrategy, Component, computed, inject, input, output, resource, signal } from '@angular/core';
import QRCode from 'qrcode';
import type { Id, Personne } from '@eventflow/domaine';
import { PASSERELLE } from '../application/ports';

/** Le QR code et le lien d'une personne. */
@Component({
  selector: 'ef-lien-personnel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="cadre">
      @if (image.value(); as src) { <img [src]="src" width="176" height="176" [alt]="'QR code du lien de ' + (personne().prenom || 'cette personne')"> }
      <div class="texte">
        <p>{{ passerelle.mode === 'serveur' ? 'À scanner avec le téléphone, sur le même Wi-Fi que cet ordinateur.' : passerelle.mode === 'appareil' ? 'Mode démo : ce lien ne marche que dans ce navigateur.' : 'À scanner, ou à envoyer : le lien marche partout avec internet.' }}</p>
        <div class="suite">
          <button type="button" class="ef-btn" (click)="copier()">{{ copie() ? '✓ Lien copié' : 'Copier le lien' }}</button>
          <a class="ef-btn" [href]="lien()" target="_blank" rel="noopener">Ouvrir ici</a>
        </div>
      </div>
    </div>
    @if (adresses.value().length > 1) {
      <div class="reseaux"><p class="doux">Le téléphone n’arrive pas à se connecter ? Essaie une autre adresse :</p>
        <div class="suite">@for (a of adresses.value(); track a) { <button type="button" class="ef-pastille" [attr.aria-pressed]="a === base()" (click)="choisie.set(a)">{{ a.replace('http://', '') }}</button> }</div>
      </div>
    }
  `,
  styles: `
    .cadre { display: flex; flex-wrap: wrap; gap: 16px; align-items: center; }
    img { display: block; border-radius: 8px; }
    .texte { flex: 1 1 170px; display: grid; gap: 12px; font-size: 16px; }
    .reseaux { margin-top: 12px; display: grid; gap: 8px; }
  `,
})
export class LienPersonnel {
  readonly evenementId = input.required<Id>();
  readonly personne = input.required<Personne>();
  readonly partage = output<void>();
  protected readonly passerelle = inject(PASSERELLE);
  protected readonly adresses = resource({ loader: () => this.passerelle.adresses(), defaultValue: [] as string[] });
  protected readonly choisie = signal('');
  protected readonly copie = signal(false);
  protected readonly base = computed(() => this.choisie() || this.adresses.value()[0] || location.origin);
  protected readonly lien = computed(() => `${this.base()}/r/${this.evenementId()}/${this.personne().cle}`);
  protected readonly image = resource({ params: () => this.lien(), loader: ({ params }) => QRCode.toDataURL(params, { margin: 2, width: 352, errorCorrectionLevel: 'M' }) });

  protected async copier(): Promise<void> {
    try { await navigator.clipboard.writeText(this.lien()); } catch { window.prompt('Copie ce lien :', this.lien()); }
    this.copie.set(true);
    setTimeout(() => this.copie.set(false), 2_000);
    this.partage.emit();
  }
}
