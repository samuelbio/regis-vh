import { Component, computed, inject, input } from '@angular/core';
import { injectDispatch } from '@ngrx/signals/events';
import { caler, changerFin, cran, creneauDe, deplacerCreneau, heureDeMinutes, pasDe, personneDe, type Commande, type Creneau, type LignePreparation, type Regie } from '@eventflow/domaine';
import { evenementEvents } from '../../core/evenement/evenement.events';
import { glisser } from '../../ui/glisser';
import { IconeRegie } from '../../ui/icone-regie';
import { barresDe, enMinutes, gauche, placeDuTexte, pourcent, type Barre } from './echelle';
import { preparerEvents } from './preparer.events';
import { PreparerStore } from './preparer.store';

const ETAGE = 44;

/** Une régie dans la séquence ouverte : la personne qui la tient, et ses consignes posées dans le temps. */
@Component({
  selector: 'ef-ligne-regie',
  imports: [IconeRegie],
  host: { '[class]': "'ef-rang ef-teinte--' + ligne().sequence.teinte", '[style.height.px]': 'hauteur()', '[style.--rang]': 'rang()' },
  template: `
    @let r = regie();
    @let p = personne();
    <div class="nom">
      @if (store.organise()) {
        <button type="button" class="ef-nu qui" [attr.aria-expanded]="demandee()" [attr.aria-label]="r.nom + (p ? ', ' + prenom() + ', changer de personne' : ', choisir une personne')" (click)="demander()">
          <ef-icone-regie [regieId]="r.id" /><span><b>{{ r.nom }}</b><small [class.manque]="!p">{{ prenom() }}</small></span>
        </button>
      } @else {
        <div class="qui"><ef-icone-regie [regieId]="r.id" /><span><b>{{ r.nom }}</b><small>{{ prenom() }}</small></span></div>
      }
      @if (p && ecrit()) {
        <button type="button" class="ef-nu plus" [attr.aria-label]="'Ajouter une consigne, ' + r.nom" [disabled]="!store.enLigne()" (click)="ajouter()"><svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M8 3v10M3 8h10" /></svg></button>
      }
    </div>
    <div class="ef-piste">
      <div class="bande" [class.touchable]="ecrit()" [style.left.%]="place(0)" [style.width.%]="largeur(ligne().sequence.duree)" (click)="toucher($event)"></div>
      @for (b of barres(); track b.consigne.id) {
        <button type="button" class="barre" [class.tardive]="b.tardive" [class.jumelle]="b.jumelle" [class.mobile]="ecrit()" [attr.aria-pressed]="b.choisie" [attr.aria-label]="b.nom" [title]="b.texte"
          [style.left.%]="place(b.debut)" [style.width]="'calc(' + largeur(b.fin - b.debut) + '% - 3px)'" [style.top.px]="5 + b.etage * 44"
          (click)="choisir(b)" (pointerdown)="saisir($event, b, false)" (keydown)="pousser($event, b)" (keyup)="poser()" (blur)="poser()">
          @if (b.place === 'dedans') { <span>{{ b.texte }}</span> }
          @if (ecrit()) { <i aria-hidden="true" (pointerdown)="saisir($event, b, true)"></i> }
        </button>
        @if (b.place === 'dehors') { <span class="dehors" [style.left.%]="place(b.fin)" [style.top.px]="5 + b.etage * 44">{{ b.texte }}</span> }
      }
      @if (!p && store.organise() && !demandee()) { <button type="button" class="ef-btn vacante" [style.left]="'calc(' + place(0, true) + '% + 8px)'" (click)="demander()">Choisir qui la tient</button> }
    </div>
  `,
  styles: `
    :host { scroll-margin: 48px 0; }
    .nom { display: flex; align-items: center; justify-content: space-between; gap: 4px; min-width: 0; padding-left: 34px; background: var(--piste); }
    .qui { flex: 1; min-width: 0; height: 48px; display: grid; grid-template-columns: 20px minmax(0, 1fr); align-items: center; gap: 10px; padding: 0; text-align: left; }
    .qui > span { min-width: 0; }
    b, small { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    b { font-size: 15px; line-height: 19px; font-weight: 600; } small { font-size: 14px; line-height: 18px; color: var(--texte-doux); } .manque { color: var(--selection-texte); }
    .plus { flex: none; width: 44px; height: 44px; padding: 0; }
    .bande { position: absolute; top: 0; bottom: 0; background: var(--teinte-fond); opacity: .55; } .touchable { cursor: copy; }
    .barre { position: absolute; height: 40px; min-width: 6px; padding: 0; border: 1px solid color-mix(in oklab, var(--teinte-sombre-bord) calc(var(--rang) * 100%), var(--teinte-vif-bord)); border-radius: var(--rayon-bloc); background: color-mix(in oklab, var(--teinte-sombre) calc(var(--rang) * 100%), var(--teinte-vif)); color: var(--blanc); text-align: left; font-size: 15px; font-weight: 600; }
    .barre > span { display: block; padding: 0 14px 0 10px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .mobile { cursor: grab; touch-action: pan-y; } .mobile:active { cursor: grabbing; }
    .barre i { position: absolute; right: -2px; top: -2px; width: 18px; max-width: 60%; height: 40px; cursor: ew-resize; touch-action: none; }
    .barre i::after { content: ''; position: absolute; right: 6px; top: 12px; width: 2px; height: 16px; border-radius: 1px; background: currentColor; opacity: .6; }
    .jumelle { border: 2px solid var(--texte); }
    .tardive { border: 2px solid var(--retard); background: var(--surface); }
    .barre[aria-pressed=true] { border: 2px solid var(--texte); background: var(--texte); color: var(--fond); }
    .dehors { position: absolute; padding-left: 8px; font-size: 14px; line-height: 40px; white-space: nowrap; pointer-events: none; }
    .vacante { position: absolute; top: 3px; border-color: var(--selection); }
    @media (max-width: 600px) { .nom { padding-left: 10px; } .qui { grid-template-columns: minmax(0, 1fr); } ef-icone-regie { display: none; } }
  `,
})
export class LigneRegie {
  readonly ligne = input.required<LignePreparation>();
  readonly regie = input.required<Regie>();
  /** 0 pour la première régie de la séquence, la plus vive ; 1 pour la plus sombre. */
  readonly rang = input.required<number>();
  protected readonly store = inject(PreparerStore);
  private readonly ici = injectDispatch(preparerEvents);
  private readonly dispatch = injectDispatch(evenementEvents);

  private readonly lieu = computed(() => ({ sequenceId: this.ligne().sequence.id, regieId: this.regie().id }));
  protected readonly personne = computed(() => personneDe(this.store.evenement()!, this.store.evenement()!.affectations[this.regie().id]));
  protected readonly prenom = computed(() => { const p = this.personne(); return p ? p.prenom || 'Sans prénom' : 'Personne'; });
  protected readonly ecrit = computed(() => this.store.organise() || this.store.mesRegies().includes(this.regie().id));
  protected readonly demandee = computed(() => this.store.qui()?.sequenceId === this.lieu().sequenceId && this.store.qui()?.regieId === this.lieu().regieId);

  protected readonly barres = computed(() => {
    const { sequence, debut } = this.ligne(), choix = this.store.choisie(), e = this.store.echelle();
    return barresDe(sequence.consignes[this.regie().id] ?? [], sequence.duree).map((b) => {
      const texte = b.consigne.texte || 'Consigne à écrire', ici = choix?.ligne.sequence.id === sequence.id;
      return {
        ...b, texte,
        place: placeDuTexte(e, debut, b, texte),
        choisie: ici && choix.regie.id === this.regie().id && choix.consigne.id === b.consigne.id,
        jumelle: ici && choix.regie.id !== this.regie().id && choix.consigne.debut === b.consigne.debut,
        nom: `${this.regie().nom}, ${texte}, de ${heureDeMinutes(debut + b.debut)} à ${heureDeMinutes(debut + b.fin)}`,
      };
    });
  });
  protected readonly hauteur = computed(() => Math.max(1, ...this.barres().map((b) => b.etage + 1)) * ETAGE + 7);
  protected place(minute: number, visible = false): number {
    const g = gauche(this.store.echelle(), this.ligne().debut + minute);
    return visible ? Math.max(g, 0) : g;
  }
  protected largeur(minutes: number): number {
    return pourcent(this.store.echelle(), minutes);
  }

  protected demander(): void {
    this.ici.personneDemandee(this.demandee() ? null : this.lieu());
  }
  private estChoisie(b: Barre): boolean {
    const c = this.store.cible(), { sequenceId, regieId } = this.lieu();
    return c?.consigneId === b.consigne.id && c.regieId === regieId && c.sequenceId === sequenceId;
  }
  protected choisir(b: Barre): void {
    this.ici.consigneChoisie({ ...this.lieu(), consigneId: b.consigne.id });
  }
  /** Le « + » propose la suite de ce qui est déjà posé. */
  protected ajouter(): void {
    const { sequence } = this.ligne(), debuts = (sequence.consignes[this.regie().id] ?? []).map((c) => c.debut);
    this.ici.fenetreOuverte({ type: 'creneau', ...this.lieu(), debut: debuts.length ? Math.round((Math.min(Math.max(...debuts), sequence.duree) + sequence.duree) / 2) : undefined });
  }
  protected toucher(clic: MouseEvent): void {
    if (!this.ecrit() || !this.store.enLigne()) return;
    if (!this.personne()) return this.demander();
    const zone = (clic.currentTarget as HTMLElement).getBoundingClientRect();
    this.ici.fenetreOuverte({ type: 'creneau', ...this.lieu(), debut: ((clic.clientX - zone.left) / zone.width) * this.ligne().sequence.duree });
  }

  /** Glisser la barre la déplace ; tirer son bord droit change sa fin. Un seul enregistrement, au relâchement. */
  protected saisir(depart: PointerEvent, b: Barre, bord: boolean): void {
    if (!this.ecrit() || !this.store.enLigne()) return;
    const { sequence: { duree }, debut: base } = this.ligne(), echelle = this.store.echelle(), pas = pasDe(duree), avant = creneauDe(b.consigne, duree);
    glisser(depart, {
      bouger: (dx) => {
        const vers = (m: number) => caler(base, m + enMinutes(echelle, dx), pas);
        if (!this.estChoisie(b)) this.choisir(b);
        this.ici.apercuChange(this.versCommande(b, bord ? changerFin(avant, duree, vers(avant.fin)) : deplacerCreneau(avant, duree, vers(avant.debut))));
      },
      finir: (valide) => (valide ? this.poser() : this.ici.apercuChange(null)),
    });
  }
  /** Flèches : déplacer. Avec Maj : changer la fin. */
  protected pousser(touche: KeyboardEvent, b: Barre): void {
    const sens = touche.key === 'ArrowRight' ? 1 : touche.key === 'ArrowLeft' ? -1 : 0;
    if (!sens || !this.ecrit() || !this.store.enLigne()) return;
    touche.preventDefault();
    // Lit le store, pas l'écran : une touche qui se répète va plus vite que l'affichage.
    if (!this.estChoisie(b)) return this.choisir(b);
    const { ligne: { sequence: { duree }, debut: base }, creneau: c } = this.store.choisie()!, vers = (m: number) => cran(base, m, pasDe(duree), sens);
    this.ici.apercuChange(this.versCommande(b, touche.shiftKey ? changerFin(c, duree, vers(c.fin)) : deplacerCreneau(c, duree, vers(c.debut))));
  }
  protected poser(): void {
    const geste = this.store.apercu();
    if (geste?.type !== 'modifierConsigne' || geste.regieId !== this.regie().id || geste.debut === undefined) return;
    const s = this.store.enregistre()?.sequences.find((x) => x.id === geste.sequenceId), avant = s?.consignes[geste.regieId]?.find((c) => c.id === geste.consigneId);
    if (!s || !avant || (avant.debut === geste.debut && creneauDe(avant, s.duree).fin === geste.fin)) this.ici.apercuChange(null);
    else this.dispatch.commandeDemandee(geste);
  }
  private versCommande(b: Barre, { debut, fin }: Creneau): Commande {
    return { type: 'modifierConsigne', ...this.lieu(), consigneId: b.consigne.id, debut, fin };
  }
}
