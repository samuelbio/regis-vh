import { Component, computed, type ElementRef, input, output, viewChild } from '@angular/core';
import { borner, caler, changerDebut, changerFin, deplacerCreneau, dureeEnTexte, heureDeMinutes, pasDe, type Creneau } from '@eventflow/domaine';
import { glisser } from '../../ui/glisser';

/** La séquence en largeur, et un bloc à poser dedans : on le glisse, ou on tire un de ses bords. */
@Component({
  selector: 'ef-axe-creneau',
  host: { 'aria-hidden': 'true' },
  template: `
    @let c = creneau();
    <div class="axe" #axe (pointerdown)="saisir($event, 'neuf')">
      @for (m of marques(); track m.minute) { <i [style.left.%]="m.gauche"></i> }
      <div class="bloc" [style.left.%]="part(c.debut)" [style.width.%]="part(c.fin - c.debut)" (pointerdown)="saisir($event, 'bloc')">
        @if (part(c.fin - c.debut) >= 14) { <b [class.large]="part(c.fin - c.debut) < 26">{{ duree(c.fin - c.debut) }}</b> }
        <span class="bord" (pointerdown)="saisir($event, 'debut')"></span>
        <span class="bord fin" (pointerdown)="saisir($event, 'fin')"></span>
      </div>
    </div>
    <div class="heures">@for (m of marques(); track m.minute) { <span [class.large]="m.large" [class.premier]="$first" [class.dernier]="$last" [style.left.%]="m.gauche">{{ m.texte }}</span> }</div>
  `,
  styles: `
    :host { display: block; user-select: none; -webkit-user-select: none; }
    .axe { position: relative; height: 64px; border-radius: var(--rayon-groupe); background: var(--fond); box-shadow: inset 0 0 0 1px var(--bordure-bouton); cursor: copy; touch-action: none; }
    i { position: absolute; top: 1px; bottom: 1px; width: 1px; background: var(--trait); }
    .bloc { position: absolute; top: 6px; bottom: 6px; display: flex; align-items: center; justify-content: center; border: 1px solid var(--teinte-barre-bord); border-radius: var(--rayon-bouton); background: var(--teinte-vif); font-size: 17px; font-weight: 600; white-space: nowrap; cursor: grab; }
    .bloc b { font-weight: inherit; }
    .bloc:active { cursor: grabbing; }
    .bord { position: absolute; left: -10px; top: 0; bottom: 0; width: 26px; cursor: ew-resize; } .fin { left: auto; right: -10px; }
    .bord::after { content: ''; position: absolute; left: 15px; top: 14px; bottom: 14px; width: 4px; border-radius: 2px; background: var(--texte); } .fin::after { left: 7px; }
    .heures { position: relative; height: 22px; margin-top: 6px; }
    .heures span { position: absolute; translate: -50% 0; font-size: 15px; line-height: 22px; color: var(--texte-doux); } .heures .premier { translate: 0; } .heures .dernier { translate: -100% 0; }
    @media (max-width: 600px) { .large { display: none; } }
  `,
})
export class AxeCreneau {
  /** Heure de début de la séquence, en minutes depuis minuit. */
  readonly base = input.required<number>();
  readonly longueur = input.required<number>();
  readonly creneau = input.required<Creneau>();
  /** Longueur du bloc posé d'un simple clic. */
  readonly neuf = input.required<number>();
  readonly change = output<Creneau>();
  private readonly axe = viewChild.required<ElementRef<HTMLElement>>('axe');
  protected readonly duree = dureeEnTexte;

  protected part(minutes: number): number {
    return (minutes / this.longueur()) * 100;
  }
  protected readonly marques = computed(() => {
    const base = this.base(), duree = this.longueur(), pas = [1, 2, 5, 10, 15, 30, 60, 120].find((n) => duree / n <= 6) ?? 180, minutes = [0];
    for (let m = Math.ceil((base + 1) / pas) * pas - base; m < duree; m += pas) if (m / duree > 0.09 && m / duree < 0.91) minutes.push(m);
    minutes.push(duree);
    // Sur un téléphone, une heure sur deux, et rien contre la dernière.
    const large = (i: number) => i > 0 && i < minutes.length - 1 && (i % 2 === 1 || (duree - minutes[i]) / duree < 0.15);
    return minutes.map((minute, i) => ({ minute, gauche: this.part(minute), texte: heureDeMinutes(base + minute), large: large(i) }));
  });

  protected saisir(depart: PointerEvent, partie: 'neuf' | 'bloc' | 'debut' | 'fin'): void {
    if (depart.button) return;
    const { left, width } = this.axe().nativeElement.getBoundingClientRect(), duree = this.longueur(), pas = pasDe(duree), avant = this.creneau();
    const vers = (m: number) => caler(this.base(), m, pas), enMinutes = (px: number) => (px / width) * duree;
    const pose = borner(vers(enMinutes(depart.clientX - left) - pas / 2), 0, duree - 1);
    if (partie === 'neuf') this.change.emit({ debut: pose, fin: Math.min(duree, pose + this.neuf()) });
    glisser(depart, {
      bouger: (dx) => {
        const n = enMinutes(dx);
        if (partie === 'bloc') this.change.emit(deplacerCreneau(avant, duree, vers(avant.debut + n)));
        else if (partie === 'debut') this.change.emit(changerDebut(avant, duree, Math.min(vers(avant.debut + n), avant.fin - 1)));
        else if (partie === 'fin') this.change.emit(changerFin(avant, duree, vers(avant.fin + n)));
        else {
          // Tirer depuis un endroit vide dessine le créneau, vers la gauche comme vers la droite.
          const bout = borner(vers(enMinutes(depart.clientX - left + dx)), 0, duree);
          this.change.emit(bout > pose ? { debut: pose, fin: bout } : { debut: bout, fin: Math.min(duree, pose + pas) });
        }
      },
      finir: () => undefined,
    });
  }
}
