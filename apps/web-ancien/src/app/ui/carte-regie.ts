import { ChangeDetectionStrategy, Component, computed, ElementRef, inject, input, signal, viewChild } from '@angular/core';
import { modeleRegie, regiesTenues, type Id, type Regie, type Sequence } from '@eventflow/domaine';
import { EvenementStore } from '../application/evenement.store';
import { nouvelId } from '../application/identifiants';
import { IconeRegie } from './icone-regie';

/** Les consignes d'une régie dans une séquence. Verrouillée tant que personne ne la tient. */
@Component({
  selector: 'ef-carte-regie',
  imports: [IconeRegie],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="ef ef-regie" [class.ef-regie--vide]="!personne()">
      <header>
        <h3><ef-icone-regie [regieId]="regie().id" />{{ regie().nom }}</h3>
        <span class="actions">
          <button type="button" class="ef-pastille" [attr.aria-expanded]="choix()" [attr.aria-label]="regie().nom + ' : ' + (personne() ? personne()!.prenom + ', changer de personne' : 'choisir une personne')" (click)="ouvert.set(!ouvert())">{{ personne()?.prenom || (personne() ? 'Sans prénom' : 'Personne') }} ▾</button>
          <button type="button" class="ef-lien" [attr.aria-label]="'Retirer ' + regie().nom + ' de cette séquence'" (click)="store.preparer({ type: 'fermerRegie', sequenceId: sequence().id, regieId: regie().id })">Retirer</button>
        </span>
      </header>
      @if (choix()) {
        <div class="choix">
          <p>{{ personne() ? 'Qui tient ' + regie().nom + ' pour tout l’événement ?' : 'Choisis d’abord qui tient ' + regie().nom + '. Tu pourras ensuite écrire ses consignes.' }}</p>
          <div class="suite">
            @for (p of equipe(); track p.id) { <button type="button" class="ef-pastille" [attr.aria-pressed]="p.id === personne()?.id" (click)="attribuer(p.id)">{{ p.prenom || 'Sans prénom' }}@if (p.regies) {<span> · {{ p.regies }}</span>}</button> }
          </div>
          <form class="ef-regie__saisie" (submit)="$event.preventDefault(); inviter(nouveau.value)"><input #nouveau [attr.aria-label]="'Autre prénom pour ' + regie().nom" placeholder="Autre prénom" autocomplete="off"><button type="submit" class="ef-btn">Choisir</button></form>
        </div>
      }
      @if (personne()) {
        <ul>
          @for (c of consignes(); track c.id) {
            <li><span>{{ c.texte }}</span><button type="button" [attr.aria-label]="'Retirer ' + c.texte" (click)="store.preparer({ type: 'retirerConsigne', sequenceId: sequence().id, regieId: regie().id, consigneId: c.id })">×</button></li>
          } @empty { <li class="doux">Aucune consigne pour l’instant</li> }
        </ul>
        <form class="ef-regie__saisie" (submit)="$event.preventDefault(); ecrire()"><input #saisie [attr.aria-label]="'Nouvelle consigne, ' + regie().nom" placeholder="Écrire une consigne" maxlength="200" autocomplete="off"><button type="submit" class="ef-btn">Ajouter</button></form>
        @if (idees().length) { <div class="suite idees">@for (i of idees(); track i) { <button type="button" class="ef-pastille ef-pastille--raccourci" (click)="commencer(i)">{{ i }}</button> }</div> }
      }
    </section>
  `,
  styles: `
    .ef-regie { height: 100%; }
    .actions { display: flex; align-items: center; gap: 4px; }
    .choix { display: grid; gap: 10px; margin-top: 10px; padding: 12px; border-radius: 10px; background: var(--surface-haute); }
    li span { padding: 8px 0; line-height: 22px; overflow-wrap: anywhere; }
    .idees { margin-top: 8px; }
  `,
})
export class CarteRegie {
  readonly regie = input.required<Regie>();
  readonly sequence = input.required<Sequence>();
  protected readonly store = inject(EvenementStore);
  protected readonly ouvert = signal(false);
  private readonly saisie = viewChild<ElementRef<HTMLInputElement>>('saisie');

  protected readonly consignes = computed(() => this.sequence().consignes[this.regie().id] ?? []);
  protected readonly personne = computed(() => { const e = this.store.evenement()!; return e.personnes.find((p) => p.id === e.affectations[this.regie().id]); });
  protected readonly choix = computed(() => this.ouvert() || !this.personne());
  protected readonly equipe = computed(() => { const e = this.store.evenement()!; return e.personnes.map((p) => ({ id: p.id, prenom: p.prenom, regies: regiesTenues(e, p.id).map((r) => r.nom).join(', ') })); });
  protected readonly idees = computed(() => modeleRegie(this.regie().id)?.idees ?? []);

  protected async attribuer(personneId: Id): Promise<void> {
    if (await this.store.preparer({ type: 'attribuerRegie', regieId: this.regie().id, personneId })) this.ouvert.set(false);
  }
  protected async inviter(prenom: string): Promise<void> {
    const nom = prenom.trim();
    if (!nom) return;
    const connue = this.store.evenement()!.personnes.find((p) => p.prenom.toLowerCase() === nom.toLowerCase());
    if (connue) return this.attribuer(connue.id);
    if (await this.store.preparer({ type: 'ajouterPersonne', personneId: nouvelId(), prenom: nom, regieId: this.regie().id })) this.ouvert.set(false);
  }
  protected async ecrire(): Promise<void> {
    const champ = this.saisie()!.nativeElement, texte = champ.value.trim();
    if (texte && (await this.store.preparer({ type: 'ajouterConsigne', sequenceId: this.sequence().id, regieId: this.regie().id, consigneId: nouvelId(), texte, debut: 0, fin: null }))) champ.value = '';
  }
  protected commencer(idee: string): void {
    const champ = this.saisie()!.nativeElement;
    champ.value = `${idee} `;
    champ.focus();
  }
}
