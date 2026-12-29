import { afterNextRender, ChangeDetectionStrategy, Component, computed, inject, Injector, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { dureeEnTexte, dureeTotale, heureDeMinutes, idDepuisNom, lireHeure, lignesDePreparation, REGIES, TYPES_SEQUENCE, type Id } from '@eventflow/domaine';
import { EvenementStore } from '../application/evenement.store';
import { nouvelId } from '../application/identifiants';
import { CarteRegie } from '../ui/carte-regie';
import { Entete } from '../ui/entete';

@Component({
  selector: 'ef-preparer',
  imports: [Entete, CarteRegie, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (store.evenement(); as e) {
      <div class="ef ecran ecran--fixe">
        <ef-entete>
          <dl milieu class="ef-etat">
            <div><dt><label for="debut">Début</label></dt><dd><input id="debut" #debut inputmode="numeric" autocomplete="off" [value]="heure(e.debut)" [disabled]="!!e.direct" (change)="changerDebut(debut)"></dd></div>
            <div><dt>Durée</dt><dd>{{ duree(total()) }}</dd></div>
            <div><dt>Fin</dt><dd>{{ heure(e.debut + total()) }}</dd></div>
          </dl>
          <button type="button" class="ef-btn" [disabled]="!store.annulable()" (click)="store.annuler()">Annuler</button>
          @if (store.regiesVides().length; as n) {
            <button type="button" class="ef-btn ef-btn--alerte" (click)="allerALaRegieVide()">{{ n }} {{ n > 1 ? 'régies' : 'régie' }} sans personne</button>
          } @else if (store.peutPiloter()) {
            <a class="ef-btn ef-btn--principal" routerLink="../live">{{ e.direct ? 'Revenir au live' : 'Passer en live' }}</a>
          }
        </ef-entete>
        <div class="corps">
          <nav class="defile" aria-label="Séquences">
            @for (l of lignes(); track l.sequence.id) {
              <button type="button" class="ligne" [attr.aria-pressed]="l.sequence.id === choisie()?.sequence?.id" (click)="choisir(l.sequence.id)">
                <span class="doux">{{ l.numero }}</span>
                <span><b>{{ l.sequence.nom || 'Sans nom' }}</b><small>{{ heure(l.debut) }}{{ l.aCompleter ? ', à compléter' : ', ' + l.regies + (l.regies > 1 ? ' régies' : ' régie') }}</small></span>
                <span>{{ l.sequence.duree }} min</span>
              </button>
            }
            @if (!e.direct) {
              @if (types()) {
                <section class="types"><div class="entre"><h2>Quel type ?</h2><button type="button" class="ef-lien" (click)="types.set(false)">Fermer</button></div>
                  @for (t of modeles; track t.nom) { <button type="button" (click)="ajouterSequence(t.nom, t.duree)"><span>{{ t.nom }}</span><span class="doux">{{ t.duree }} min</span></button> }
                </section>
              } @else { <button type="button" class="ef-btn ef-btn--principal nouvelle" (click)="types.set(true)">+ Ajouter une séquence</button> }
            }
          </nav>

          @if (choisie(); as l) {
            <main class="defile">
              @if (e.direct) { <p class="ef-avis" role="status">Le show est ouvert : l’ordre et les durées sont figés. Tu peux encore changer les consignes et les personnes.</p> }
              <div class="ef-bande" aria-hidden="true">
                @for (x of lignes(); track x.sequence.id) { <div class="ef-bloc" [class.ef-bloc--encours]="x === l" [style.flex]="x.sequence.duree + ' 1 0'">{{ x.sequence.duree / total() > 0.09 ? x.sequence.nom : x.sequence.duree / total() > 0.02 ? x.numero : '' }}</div> }
              </div>
              <div class="reglages">
                <div class="nom"><label for="nom">Séquence {{ l.numero }}, de {{ heure(l.debut) }} à {{ heure(l.debut + l.sequence.duree) }}</label><input id="nom" #nom [value]="l.sequence.nom" maxlength="80" autocomplete="off" (change)="store.preparer({ type: 'modifierSequence', sequenceId: l.sequence.id, nom: nom.value })"></div>
                @if (!e.direct) {
                  <div class="duree" role="group" aria-label="Durée">
                    <button type="button" class="ef-btn" aria-label="Une minute de moins" [disabled]="l.sequence.duree === 1" (click)="changerDuree(l.sequence.duree - 1)">−</button>
                    <label><input #minutes type="number" inputmode="numeric" min="1" max="600" aria-label="Durée en minutes" [value]="l.sequence.duree" (change)="changerDuree(minutes.valueAsNumber); minutes.value = '' + choisie()!.sequence.duree"> min</label>
                    <button type="button" class="ef-btn" aria-label="Une minute de plus" (click)="changerDuree(l.sequence.duree + 1)">+</button>
                  </div>
                  <div class="suite">
                    <button type="button" class="ef-btn" [disabled]="l.numero === 1" (click)="store.preparer({ type: 'deplacerSequence', sequenceId: l.sequence.id, sens: -1 })">Monter</button>
                    <button type="button" class="ef-btn" [disabled]="l.numero === lignes().length" (click)="store.preparer({ type: 'deplacerSequence', sequenceId: l.sequence.id, sens: 1 })">Descendre</button>
                    <button type="button" class="ef-btn" (click)="dupliquer(l.sequence.id)">Dupliquer</button>
                    <button type="button" class="ef-btn ef-btn--danger" [disabled]="lignes().length === 1" (click)="supprimer(l.sequence.id)">Supprimer</button>
                  </div>
                }
              </div>

              @if (ajout()) {
                <section class="ajout"><div class="entre"><h2>Ajouter une régie</h2><button type="button" class="ef-lien" (click)="ajout.set(false)">Fermer</button></div>
                  <div class="deux">
                    <div class="suite">@for (r of regiesPossibles(); track r.id) { <button type="button" class="ef-pastille" (click)="ajouterRegie(r.nom)">{{ r.nom }}</button> }</div>
                    <form (submit)="$event.preventDefault(); ajouterRegie(autre.value)"><label for="autre">Ou un autre nom</label><div class="ef-regie__saisie"><input id="autre" #autre placeholder="Danse, accueil…" maxlength="40" autocomplete="off"><button type="submit" class="ef-btn">Ajouter</button></div></form>
                  </div>
                </section>
              } @else { <button type="button" class="ef-btn ef-btn--ajout" (click)="ajout.set(true)">+ Ajouter une régie</button> }

              <div class="cartes">
                @for (r of regiesPresentes(); track choisie()!.sequence.id + r.id) { <ef-carte-regie [id]="'regie-' + r.id" [regie]="r" [sequence]="l.sequence" /> }
              </div>
            </main>
          }
        </div>
      </div>
    }
  `,
  styles: `
    .ef-etat { margin: 0; }
    .ef-etat input { width: 76px; padding: 0; border: 0; background: none; color: inherit; font-size: 26px; line-height: 32px; font-weight: 600; }
    nav { flex: 1 0 272px; padding: 16px 12px; background: var(--surface); border-right: 1px solid #000; display: flex; flex-direction: column; gap: 4px; }
    .ligne { flex: none; display: grid; grid-template-columns: 22px minmax(0, 1fr) auto; gap: 8px; align-items: center; min-height: 50px; padding: 4px 12px; text-align: left; border-radius: 8px; border: 1px solid transparent; background: none; color: var(--texte); font-size: 15px; }
    .ligne[aria-pressed='true'] { border-color: var(--selection); background: var(--selection-ligne); }
    .ligne b { display: block; font-weight: 600; } .ligne small { font-size: 13px; line-height: 17px; color: var(--texte-doux); }
    .nouvelle { flex: none; margin-top: 12px; }
    .types { margin-top: 12px; padding: 4px 12px 12px; display: grid; gap: 4px; border-radius: 10px; border: 1px solid var(--bordure-bouton); background: var(--surface-haute); }
    .types > button { display: flex; justify-content: space-between; align-items: center; min-height: 44px; padding: 0 12px; border: 0; border-radius: 7px; background: var(--piste); color: var(--texte); font-size: 15px; }
    .entre { display: flex; justify-content: space-between; align-items: center; }
    .types h2, .ajout h2 { font-size: 17px; font-weight: 600; }
    main { flex: 999 1 560px; min-width: 0; padding: 16px 20px 20px; display: flex; flex-direction: column; gap: 16px; }
    main > * { flex: none; }
    .ef-bande { padding-top: 0; }
    .reglages { display: flex; flex-wrap: wrap; align-items: flex-end; gap: 12px 20px; }
    .reglages .ef-btn { min-height: 52px; }
    .nom { flex: 1 1 260px; } .nom label { display: block; margin-bottom: 6px; font-size: 14px; font-weight: 600; color: var(--selection-texte); }
    .nom input { width: 100%; height: 52px; padding: 0 12px; border-radius: 8px; border: 1px solid var(--bordure-champ); background: var(--fond); color: var(--texte); font-size: 24px; font-weight: 600; }
    .duree { display: grid; grid-template-columns: 52px auto 52px; gap: 8px; align-items: center; }
    .duree .ef-btn { padding: 0; font-size: 22px; } .duree label { font-size: 20px; font-weight: 600; }
    .duree input { width: 44px; height: 52px; border: 1px solid transparent; border-radius: 8px; background: none; color: inherit; font-size: 20px; font-weight: 600; text-align: right; appearance: textfield; }
    .duree input:hover { border-color: var(--bordure-champ); } .duree input::-webkit-inner-spin-button { display: none; }
    .ajout { padding: 6px 16px 16px; border-radius: 12px; border: 2px solid var(--selection); background: var(--surface); }
    .deux { display: flex; flex-wrap: wrap; align-items: flex-end; gap: 14px 24px; margin-top: 4px; } .deux > .suite { flex: 2 1 320px; } .deux > form { flex: 1 1 280px; } .deux label { display: block; margin-bottom: 6px; font-size: 14px; font-weight: 600; }
    .deux input { min-width: 0; height: 44px; padding: 0 12px; border-radius: 8px; border: 1px solid var(--bordure-champ); background: var(--fond); color: var(--texte); font-size: 15px; }
    .cartes { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 330px), 1fr)); gap: 16px; }
    @media (max-width: 959px) { nav { flex-basis: 100%; border-right: 0; } }
    @media (max-width: 480px) { .ef-etat { width: 100%; } .ef-etat > div { flex: 1; min-width: 0; padding: 8px 14px; } .ef-etat dd, .ef-etat input { font-size: 22px; } .ef-etat input { width: 100%; } }
  `,
})
export class Preparer {
  protected readonly store = inject(EvenementStore);
  private readonly injecteur = inject(Injector);
  protected readonly modeles = TYPES_SEQUENCE;
  protected readonly types = signal(false);
  protected readonly ajout = signal(false);
  private readonly choix = signal<Id>('');

  protected readonly lignes = computed(() => { const e = this.store.evenement(); return e ? lignesDePreparation(e) : []; });
  protected readonly total = computed(() => dureeTotale(this.store.evenement()!));
  protected readonly choisie = computed(() => this.lignes().find((l) => l.sequence.id === this.choix()) ?? this.lignes()[0]);
  protected readonly regiesPresentes = computed(() => this.store.evenement()!.regies.filter((r) => this.choisie()?.sequence.consignes[r.id]));
  protected readonly regiesPossibles = computed(() => {
    const e = this.store.evenement()!, presentes = this.choisie()?.sequence.consignes ?? {};
    return [...e.regies, ...REGIES.filter((r) => !e.regies.some((x) => x.id === r.id))].filter((r) => !presentes[r.id]);
  });
  protected readonly heure = heureDeMinutes;
  protected readonly duree = dureeEnTexte;

  protected choisir(id: Id): void {
    this.choix.set(id);
    this.ajout.set(false);
  }
  protected async changerDebut(champ: HTMLInputElement): Promise<void> {
    const debut = lireHeure(champ.value);
    if (debut !== undefined) await this.store.preparer({ type: 'modifierEvenement', debut });
    // Une saisie illisible reprend l'heure enregistrée.
    champ.value = heureDeMinutes(this.store.evenement()!.debut);
  }
  protected changerDuree(duree: number): void {
    if (Number.isInteger(duree)) void this.store.preparer({ type: 'modifierSequence', sequenceId: this.choisie()!.sequence.id, duree });
  }
  protected async ajouterSequence(nom: string, duree: number): Promise<void> {
    const sequenceId = nouvelId();
    if (await this.store.preparer({ type: 'ajouterSequence', sequenceId, nom, duree, rang: this.choisie()?.numero ?? 0, regies: [] })) { this.choisir(sequenceId); this.types.set(false); }
  }
  protected async dupliquer(sequenceId: Id): Promise<void> {
    const copieId = nouvelId();
    if (await this.store.preparer({ type: 'dupliquerSequence', sequenceId, copieId })) this.choisir(copieId);
  }
  protected async supprimer(sequenceId: Id): Promise<void> {
    const l = this.lignes(), i = l.findIndex((x) => x.sequence.id === sequenceId), voisine = (l[i + 1] ?? l[i - 1])?.sequence.id;
    if (await this.store.preparer({ type: 'supprimerSequence', sequenceId })) this.choisir(voisine ?? '');
  }
  protected async ajouterRegie(nom: string): Promise<void> {
    const e = this.store.evenement()!, sequenceId = this.choisie()!.sequence.id;
    if (!nom.trim()) return;
    const connue = e.regies.find((r) => r.nom.toLowerCase() === nom.trim().toLowerCase()), regieId = connue?.id ?? idDepuisNom(nom);
    if (await this.store.preparer(...(connue ? [] : [{ type: 'ajouterRegie' as const, regieId, nom }]), { type: 'ouvrirRegie', sequenceId, regieId })) { this.ajout.set(false); this.montrer(regieId, true); }
  }
  protected allerALaRegieVide(): void {
    const regie = this.store.regiesVides()[0], l = this.lignes().find((x) => x.sequence.consignes[regie.id]);
    if (l) { this.choisir(l.sequence.id); this.montrer(regie.id, false); }
  }
  private montrer(regieId: Id, ecrire: boolean): void {
    afterNextRender(() => {
      const carte = document.getElementById(`regie-${regieId}`);
      carte?.scrollIntoView({ block: 'nearest' });
      if (ecrire) carte?.querySelector<HTMLInputElement>('input')?.focus({ preventScroll: true });
    }, { injector: this.injecteur });
  }
}
