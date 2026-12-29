import { Component, computed, type ElementRef, inject, input, signal, viewChild, type OnInit } from '@angular/core';
import { injectDispatch } from '@ngrx/signals/events';
import { borner, majuscule, personneDe, type Id, type Sequence } from '@eventflow/domaine';
import { nouvelId } from '../../core/identifiants';
import { Fenetre } from '../../ui/fenetre';
import { injectEnvoi } from './envoi';
import { preparerEvents } from './preparer.events';
import { PreparerStore } from './preparer.store';

const DUREE_MAX = 600;
const DUREE_NEUVE = 5;
const pareil = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** Créer ou modifier une séquence : son nom, sa durée, sa place, ses régies. */
@Component({
  selector: 'ef-fenetre-sequence',
  imports: [Fenetre],
  template: `
    <ef-fenetre [titre]="avant() ? 'Modifier la séquence' : 'Nouvelle séquence'" (fermee)="ici.fenetreFermee()">
      <form (submit)="$event.preventDefault(); enregistrer(false)">
        <div class="ef-champ nom">
          <label for="sequence-nom">Nom</label>
          <input #champNom id="sequence-nom" placeholder="Témoignage, discours, premier chant…" maxlength="80" autocomplete="off" autofocus [value]="nom()" (input)="nom.set(champNom.value); envoi.refus.set(''); ajoutee.set('')">
          <p role="status" class="note" [class.faute]="envoi.refus()" [class.bien]="!envoi.refus()">{{ envoi.refus() || ajoutee() }}</p>
        </div>
        <div class="cote">
          <div role="group" aria-label="Durée">
            <p class="libelle">Durée</p>
            <div class="duree">
              <button type="button" class="ef-btn ef-carre" aria-label="Une minute de moins" [disabled]="duree() <= 1" (click)="duree.set(duree() - 1)">−</button>
              <span><input #champDuree class="ef-nu" inputmode="numeric" maxlength="3" aria-label="Durée en minutes" [value]="duree()" (focus)="champDuree.select()" (input)="lireDuree(champDuree)" (blur)="champDuree.value = '' + duree()"> min</span>
              <button type="button" class="ef-btn ef-carre" aria-label="Une minute de plus" [disabled]="duree() >= 600" (click)="duree.set(duree() + 1)">+</button>
            </div>
          </div>
          <div class="place" role="group" aria-label="Place dans le déroulé">
            <p class="libelle">Place dans le déroulé</p>
            <div>
              <span aria-live="polite">{{ apres() }}</span>
              <button type="button" class="ef-btn ef-carre" aria-label="Placer plus tôt" [disabled]="rang() <= 0" (click)="rang.set(rang() - 1)"><svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 13V3M4 7l4-4 4 4" /></svg></button>
              <button type="button" class="ef-btn ef-carre" aria-label="Placer plus tard" [disabled]="rang() >= autres().length" (click)="rang.set(rang() + 1)"><svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 3v10M4 9l4 4 4-4" /></svg></button>
            </div>
          </div>
        </div>
        <div class="ef-champ">
          <label for="sequence-regie">Régies <span class="doux">(facultatif)</span></label>
          @if (regies().length) {
            <div class="suite choisies">@for (r of regies(); track r) { <span class="ef-pastille prise">{{ r }}<button type="button" class="ef-nu" [attr.aria-label]="'Retirer ' + r" (click)="retirerRegie(r)"><svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M3 3l10 10M13 3L3 13" /></svg></button></span> }</div>
          }
          <div class="saisie"><input #champRegie id="sequence-regie" placeholder="Écris le nom d’une régie" maxlength="40" autocomplete="off" [value]="regie()" (input)="regie.set(champRegie.value)" (keydown.enter)="$event.preventDefault(); ajouterRegie(regie())"><button type="button" class="ef-btn ef-carre" aria-label="Ajouter cette régie" (click)="ajouterRegie(regie())">+</button></div>
          @if (proposees().length) { <div class="suite idees">@for (r of proposees(); track r.nom) { <button type="button" class="ef-pastille ef-pastille--raccourci" (click)="ajouterRegie(r.nom)"><b>{{ r.nom }}</b>{{ r.qui ? ' · ' + r.qui : '' }}</button> }</div> }
          @if (perdues(); as p) { <p role="status" class="note faute">Les consignes de {{ p }} dans cette séquence seront effacées.</p> }
        </div>
        <div class="bas">
          @if (avant(); as s) {
            <div class="suite">
              <button type="button" class="ef-btn" [disabled]="attente()" (click)="dupliquer(s)">Dupliquer</button>
              <button type="button" class="ef-btn ef-btn--danger" [disabled]="attente() || !autres().length" (click)="supprimer(s)">{{ sur() ? 'Oui, supprimer' : 'Supprimer' }}</button>
            </div>
          } @else { <button type="button" class="ef-btn" [disabled]="attente()" (click)="enregistrer(true)">Ajouter et continuer</button> }
          <div class="suite fin"><button type="button" class="ef-btn" (click)="ici.fenetreFermee()">Annuler</button><button type="submit" class="ef-btn ef-btn--principal" [disabled]="attente()">{{ avant() ? 'Enregistrer' : 'Ajouter' }}</button></div>
        </div>
      </form>
    </ef-fenetre>
  `,
  styles: `
    form { display: grid; grid-template-columns: minmax(0, 1fr); gap: 18px; }
    .nom input { height: 56px; padding: 0 16px; font-size: 20px; font-weight: 600; }
    .note { margin-top: 6px; } .note:empty { display: none; } .faute { color: var(--danger); } .bien { color: var(--go-texte); }
    .cote { display: flex; flex-wrap: wrap; gap: 16px 28px; } .libelle { margin-bottom: 6px; font-weight: 600; } label .doux { font-weight: 400; }
    .duree { display: grid; grid-template-columns: 48px 84px 48px; align-items: center; } .duree span { display: flex; align-items: center; justify-content: center; gap: 4px; font-size: 18px; font-weight: 600; } .duree input { width: 36px; height: 48px; padding: 0; text-align: right; font-size: 18px; font-weight: 600; }
    .place { flex: 1 1 260px; min-width: 0; } .place > div { display: grid; grid-template-columns: minmax(0, 1fr) 48px 48px; gap: 4px; align-items: center; } .place span { font-size: 16px; overflow-wrap: anywhere; }
    .choisies { margin-bottom: 8px; } .prise { display: flex; align-items: center; padding-right: 0; border-color: var(--selection); background: var(--selection-plein); } .prise button { width: 40px; height: 42px; padding: 0; }
    .saisie { display: grid; grid-template-columns: minmax(0, 1fr) 48px; gap: 8px; } .idees { margin-top: 8px; } .idees b { font-size: 15px; font-weight: 600; }
    .bas { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 12px; } .bas .ef-btn { min-height: 48px; } .fin { margin-left: auto; }
  `,
})
export class FenetreSequence implements OnInit {
  /** Vide pour une nouvelle séquence. */
  readonly sequenceId = input<Id>();
  protected readonly store = inject(PreparerStore);
  protected readonly ici = injectDispatch(preparerEvents);
  protected readonly envoi = injectEnvoi();
  private readonly champNom = viewChild.required<ElementRef<HTMLInputElement>>('champNom');

  protected readonly nom = signal('');
  protected readonly duree = signal(DUREE_NEUVE);
  protected readonly rang = signal(0);
  /** Par nom : une régie nouvelle n'a pas encore d'identifiant. */
  protected readonly regies = signal<string[]>([]);
  protected readonly regie = signal('');
  protected readonly sur = signal(false);
  protected readonly ajoutee = signal('');

  protected readonly attente = computed(() => this.envoi.enRoute() || !this.store.enLigne());
  private readonly sequences = computed(() => this.store.evenement()!.sequences);
  protected readonly avant = computed(() => this.sequences().find((s) => s.id === this.sequenceId()));
  protected readonly autres = computed(() => this.sequences().filter((s) => s.id !== this.sequenceId()));
  protected readonly apres = computed(() => { const s = this.autres()[this.rang() - 1]; return s ? `Après «\u00a0${s.nom || 'Sans nom'}\u00a0»` : 'Au tout début'; });
  protected readonly proposees = computed(() => {
    const e = this.store.evenement()!, debut = this.regie().trim().toLowerCase();
    return debut ? e.regies.filter((r) => r.nom.toLowerCase().startsWith(debut) && !this.regies().includes(r.nom)).slice(0, 6).map((r) => ({ nom: r.nom, qui: personneDe(e, e.affectations[r.id])?.prenom ?? '' })) : [];
  });
  protected readonly perdues = computed(() => this.store.evenement()!.regies.filter((r) => this.avant()?.consignes[r.id]?.length && !this.regies().includes(r.nom)).map((r) => r.nom).join(', '));

  ngOnInit(): void {
    const s = this.avant(), sequences = this.sequences(), courante = this.store.courante()?.sequence;
    this.rang.set(s ? sequences.indexOf(s) : courante ? sequences.findIndex((x) => x.id === courante.id) + 1 : sequences.length);
    if (!s) return;
    this.nom.set(s.nom);
    this.duree.set(s.duree);
    this.regies.set(this.store.evenement()!.regies.filter((r) => s.consignes[r.id]).map((r) => r.nom));
  }

  protected lireDuree(champ: HTMLInputElement): void {
    const lue = parseInt(champ.value, 10);
    if (lue) this.duree.set(borner(lue, 1, DUREE_MAX));
  }
  protected ajouterRegie(saisie: string): void {
    const nom = saisie.trim();
    this.regie.set('');
    if (!nom || this.regies().some((r) => pareil(r, nom))) return;
    this.regies.update((l) => [...l, this.store.evenement()!.regies.find((r) => pareil(r.nom, nom))?.nom ?? majuscule(nom)]);
  }
  protected retirerRegie(nom: string): void {
    this.regies.update((l) => l.filter((r) => r !== nom));
  }

  protected enregistrer(continuer: boolean): void {
    if (this.attente()) return;
    const nom = this.nom().trim(), s = this.avant();
    if (!nom) {
      this.envoi.refus.set('Donne un nom à la séquence.');
      return this.champNom().nativeElement.focus();
    }
    // Un nom de régie tapé sans appuyer sur « + » compte aussi.
    this.ajouterRegie(this.regie());
    const contenu = { nom, duree: this.duree(), rang: this.rang(), regies: this.regies() };
    if (s) return this.envoi.envoyer({ type: 'modifierSequence', sequenceId: s.id, ...contenu }, () => this.ici.sequenceChoisie(s.id));
    const sequenceId = nouvelId();
    this.envoi.envoyer({ type: 'ajouterSequence', sequenceId, ...contenu }, () => {
      if (!continuer) return this.ici.sequenceChoisie(sequenceId);
      this.ajoutee.set(`« ${majuscule(nom)} » est ajoutée.`);
      this.nom.set('');
      this.duree.set(DUREE_NEUVE);
      this.regies.set([]);
      this.rang.update((r) => r + 1);
      this.champNom().nativeElement.focus();
    });
  }
  protected dupliquer(s: Sequence): void {
    const copieId = nouvelId();
    this.envoi.envoyer({ type: 'dupliquerSequence', sequenceId: s.id, copieId }, () => this.ici.sequenceChoisie(copieId));
  }
  protected supprimer(s: Sequence): void {
    if (!this.sur()) return this.sur.set(true);
    const voisine = this.autres()[Math.min(this.sequences().indexOf(s), this.autres().length - 1)];
    this.envoi.envoyer({ type: 'supprimerSequence', sequenceId: s.id }, () => this.ici.sequenceChoisie(voisine.id));
  }
}
