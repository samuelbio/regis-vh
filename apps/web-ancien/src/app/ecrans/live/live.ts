import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { dateEnTexte, debutPrevu, decompte, ecartEnTexte, heureCourte, heureDeMinutes, heureLongue } from '@eventflow/domaine';
import { EvenementStore } from '../../application/evenement.store';
import { Horloge } from '../../application/horloge';
import { ecranAllume } from '../../application/ecran-allume';
import { ListeLive } from './liste';
import { Pistes } from './pistes';

@Component({
  selector: 'ef-live',
  imports: [Pistes, ListeLive, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:keydown)': 'clavier($event)', '(document:keyup)': 'relache($event)' },
  template: `
    @if (store.evenement(); as e) {
      @if (store.vue(); as v) {
        <div class="ef live">
          <header>
            <div class="ef-select" role="group" aria-label="Affichage">
              <button type="button" [attr.aria-pressed]="affichage() === 'pistes'" (click)="affichage.set('pistes')">Pistes</button>
              <button type="button" [attr.aria-pressed]="affichage() === 'liste'" (click)="affichage.set('liste')">Liste</button>
            </div>
            <dl class="ef-etat">
              <div><dt>Heure</dt><dd>{{ heure() }}</dd></div>
              <div><dt>{{ v.ecart > 0 ? 'Retard' : v.ecart < 0 ? 'Avance' : 'Écart' }}</dt><dd [class.est-retard]="v.ecart > 0">{{ ecart(v.ecart) }}</dd></div>
              <div><dt>Fin estimée</dt><dd>{{ court(v.finEstimee) }}</dd></div>
            </dl>
            <div class="droite">
              @if (v.repetition) { <span class="mode">Répétition</span> }
              @if (store.presents()) { <span class="doux">{{ store.postes() }} {{ store.postes() > 1 ? 'postes' : 'poste' }}</span> }
              @if (confirmer()) {
                <button type="button" class="ef-btn" (click)="confirmer.set(false)">Rester</button><button type="button" class="ef-btn ef-btn--danger" (click)="fermer()">Fermer le live</button>
              } @else {
                <a class="ef-btn" routerLink="../preparer">Préparation</a><button type="button" class="ef-btn" (click)="v.etat === 'termine' ? fermer() : confirmer.set(true)">Fermer</button>
              }
            </div>
          </header>

          <section class="tout" [attr.aria-label]="'Tout le show, ' + e.nom">
            <h1>{{ e.nom }}</h1>
            <div class="ef-bande">
              @for (b of bande(); track b.id) { <div class="ef-bloc" [class]="'ef-bloc--' + b.etat" [style.flex]="b.duree + ' 1 0'">{{ b.texte }}</div> }
              @if (reste() > 0) { <div [style.flex]="reste() + ' 1 0'"></div> }
              <i class="ef-bande__repere" [style.left.%]="repere()"></i>
            </div>
          </section>

          @if (affichage() === 'pistes') { <ef-pistes class="vue" [vue]="v" /> } @else { <ef-liste-live class="vue" [vue]="v" (jouer)="store.executer({ type: 'jouerEnsuite', sequenceId: $event })" /> }

          <section class="conduite" aria-label="Conduite">
            <div class="ef-seq encours">
              @if (v.enCours; as c) {
                <div><div class="ef-seq__etat">En cours@if (v.repetition) {<span class="rep">, répétition</span>}</div><h2>{{ c.sequence.nom || 'Sans nom' }}</h2><p class="doux">{{ court(c.debut) }} à {{ court(c.fin) }}</p></div>
                <div><p class="temps" [class.est-retard]="v.restant < 0">{{ temps(v.restant) }}</p><p class="doux">{{ v.restant < 0 ? 'de dépassement' : 'restant' }}</p></div>
              } @else if (v.etat === 'termine') {
                <div><div class="ef-seq__etat">Terminé</div><h2>Le show est fini</h2><p class="doux">De {{ court(v.blocs[0].debut) }} à {{ court(v.finEstimee) }}</p></div>
              } @else {
                <div><div class="ef-seq__etat">Avant le show@if (v.repetition) {<span class="rep">, répétition</span>}</div><h2>{{ v.repetition ? 'Prêt à répéter' : 'Début prévu à ' + heureMinutes(e.debut) }}</h2></div>
                @if (!v.repetition && avantDebut() > 0) { <div><p class="temps">{{ temps(avantDebut()) }}</p><p class="doux">avant l’heure prévue</p></div> } @else { <p class="doux">Le show démarre au premier GO.</p> }
              }
            </div>

            <div class="suivante">
              @if (v.ensuite; as n) {
                <div class="ligne-titre"><span class="etiquette">Ensuite</span><h2>{{ n.sequence.nom || 'Sans nom' }}</h2><span class="doux">{{ court(n.debut) }}, {{ n.sequence.duree }} min</span></div>
                <div class="postes">
                  @for (p of v.postes; track p.regie.id) {
                    <div class="ef-ligne"><div><b>{{ p.personne?.prenom || '…' }}@if (store.absent()(p.personne?.id)) { <span class="absent">hors ligne</span> }</b><small>{{ p.regie.nom }}</small></div><div>{{ p.consignes.join(', ') || 'Aucune consigne' }}</div>
                      <button type="button" [attr.aria-pressed]="p.pret" [attr.aria-label]="(p.personne?.prenom || '') + ', ' + p.regie.nom + (p.pret ? ', prêt' : ', en attente')" (click)="store.executer({ type: 'direPret', sequenceId: n.sequence.id, regieIds: [p.regie.id], pret: !p.pret })">{{ p.pret ? '✓ Prêt' : 'En attente' }}</button></div>
                  } @empty { <p class="doux">Aucune régie dans cette séquence.</p> }
                </div>
              } @else { <div class="ligne-titre"><span class="etiquette">Ensuite</span><h2>{{ v.etat === 'termine' ? 'Rien' : 'Fin du show' }}</h2></div> }
            </div>

            <div class="commandes">
              <div class="gestes">
                <button type="button" class="ef-btn" [disabled]="!v.enCours" (click)="store.executer({ type: 'ajuster', minutes: -1 })">−1 min</button>
                <button type="button" class="ef-btn" [disabled]="!v.enCours" (click)="store.executer({ type: 'ajuster', minutes: 1 })">+1 min</button>
                <button type="button" class="ef-btn" [disabled]="!e.direct!.historique.length" (click)="store.executer({ type: 'retour' })">Retour</button>
                <button type="button" class="ef-btn" [disabled]="!v.ensuite" (click)="store.executer({ type: 'sauter', sequenceId: v.ensuite!.sequence.id })">Sauter</button>
              </div>
              @if (v.etat !== 'termine') {
                <button type="button" class="ef-go" [disabled]="store.connexion() !== 'en-ligne'" (click)="go()"><span class="ef-go__mot">GO</span><span class="ef-go__cible">{{ v.ensuite ? 'Lancer ' + (v.ensuite.sequence.nom || 'la suite') : 'Terminer le show' }}</span>@if (v.note) { <span class="ef-go__note">{{ v.note }}</span> }</button>
              }
            </div>
          </section>
        </div>
      } @else {
        <div class="ef ouverture">
          <main>
            <a class="ef-btn" routerLink="../preparer">Retour à la préparation</a>
            <h1>{{ e.nom }}</h1>
            <p>{{ date(e.date) }}, début à {{ heureMinutes(e.debut) }}. {{ e.sequences.length }} {{ e.sequences.length > 1 ? 'séquences' : 'séquence' }}.</p>
            @if (!store.peutPiloter()) { <p class="ef-avis">Le show n’est pas encore ouvert. Seul le régisseur général peut l’ouvrir.</p> }
            @else if (store.regiesVides().length) { <p class="ef-avis">{{ noms() }} : personne ne tient ces consignes. Choisis quelqu’un dans la préparation avant d’ouvrir le live.</p> }
            @else {
              <div class="choix">
                <button type="button" class="ef-btn" (click)="ouvrir(true)"><b>Répéter</b><span>L’horaire démarre à ton premier GO. À recommencer autant que tu veux.</span></button>
                <button type="button" class="ef-btn" (click)="ouvrir(false)"><b>Show réel</b><span>Le retard se compte sur l’horaire annoncé.</span></button>
              </div>
            }
          </main>
        </div>
      }
    }
  `,
  styles: `
    .live { height: 100dvh; min-height: 600px; display: flex; flex-direction: column; container-type: inline-size; }
    header { flex: none; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px 12px; padding: 10px 16px; background: var(--surface-haute); border-bottom: 1px solid #000; }
    .ef-etat { margin: 0; } .ef-etat > div { padding: 6px 18px; } .ef-etat dd { font-size: 22px; line-height: 28px; }
    .droite { display: flex; align-items: center; gap: 10px; }
    .mode { padding: 4px 10px; border-radius: 6px; border: 1px solid var(--bordure-champ); font-size: 14px; font-weight: 600; white-space: nowrap; }
    .tout { flex: none; display: grid; grid-template-columns: 124px minmax(0, 1fr); align-items: center; padding: 0 16px 6px 0; background: var(--surface); border-bottom: 1px solid #000; }
    .tout h1 { padding: 6px 8px 0 16px; font-size: 14px; line-height: 17px; font-weight: 600; max-height: 40px; overflow: hidden; }
    .vue { flex: 1 1 0; min-height: 0; }
    .conduite { flex: none; display: grid; grid-template-columns: minmax(250px, 1fr) minmax(0, 2.4fr) minmax(250px, 1fr); gap: 12px; max-height: 58%; padding: 12px 16px 16px; border-top: 1px solid #000; background: var(--fond); }
    .conduite > * { min-height: 0; }
    .encours { display: flex; flex-direction: column; justify-content: space-between; gap: 8px; padding: 14px 16px; }
    h2 { font-size: 24px; line-height: 29px; font-weight: 600; }
    .temps { font-size: 70px; line-height: 76px; font-weight: 600; letter-spacing: -2px; white-space: nowrap; } .temps.est-retard { font-size: 60px; color: var(--retard); }
    .suivante { display: flex; flex-direction: column; padding: 12px 16px 8px; border-radius: 12px; border: 1px solid var(--bordure); background: var(--surface); }
    .ligne-titre { flex: none; display: flex; align-items: baseline; gap: 12px; margin-bottom: 8px; } .ligne-titre h2 { flex: 1; } .etiquette { font-size: 14px; font-weight: 600; color: var(--standby); }
    .postes { flex: 1 1 auto; min-height: 0; overflow-y: auto; scrollbar-width: thin; scrollbar-color: var(--bordure-champ) transparent; }
    .absent { margin-left: 8px; font-size: 13px; font-weight: 600; white-space: nowrap; color: var(--danger); } .rep { display: none; } .ef-ligne { grid-template-columns: 148px minmax(0, 1fr) 116px; }
    .commandes { display: flex; flex-direction: column; gap: 16px; } .gestes { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; } .gestes .ef-btn { min-height: 48px; padding: 0; font-size: 16px; }
    .ef-go { flex: 1; min-height: 120px; } .ef-go:disabled { background: var(--surface-haute); color: var(--texte-discret); cursor: not-allowed; }
    .ouverture { min-height: 100dvh; padding: 24px; } .ouverture main { max-width: 720px; margin: 6vh auto 0; display: grid; gap: 16px; justify-items: start; font-size: 17px; line-height: 26px; } .ouverture h1 { font-size: 32px; line-height: 40px; font-weight: 600; }
    .choix { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 280px), 1fr)); gap: 16px; width: 100%; } .choix .ef-btn { display: grid; gap: 6px; padding: 24px; text-align: left; align-content: start; } .choix b { font-size: 22px; line-height: 28px; font-weight: 600; } .choix span { font-size: 16px; line-height: 23px; font-weight: 400; color: var(--texte-doux); }
    @container (min-width: 1300px) { .temps { font-size: 88px; line-height: 92px; } .temps.est-retard { font-size: 80px; } }
    @container (max-width: 960px) {
      .conduite { grid-template-columns: repeat(2, minmax(0, 1fr)); max-height: 68%; grid-template-rows: minmax(0, auto) auto; } .suivante { grid-column: 1 / -1; order: -1; }
    }
    @container (max-width: 620px) {
      header { padding: 8px 12px; } .ef-etat { order: 1; width: 100%; } .ef-etat > div { flex: 1; padding: 4px 10px; min-width: 0; } .ef-etat dd { font-size: 20px; line-height: 26px; } .droite { gap: 6px; } .droite .doux, .mode { display: none; } .rep { display: inline; } .droite .ef-btn { padding: 0 10px; font-size: 14px; } .ef-select button { min-width: 0; padding: 0 12px; }
      .tout { grid-template-columns: minmax(0, 1fr); padding: 0 12px 6px; } .tout h1 { display: none; }
      ef-pistes { display: none; } .conduite { flex: 1 1 0; min-height: 0; max-height: none; padding: 8px 12px 12px; gap: 8px; grid-template-columns: minmax(0, 1fr); grid-template-rows: auto minmax(0, 1fr) auto; } .vue + .conduite .suivante { order: 0; }
      ef-liste-live + .conduite { flex: none; grid-template-rows: auto; } ef-liste-live + .conduite .suivante, ef-liste-live + .conduite .gestes { display: none; }
      .encours { flex-direction: row; align-items: center; padding: 8px 14px; } .encours h2 { font-size: 19px; line-height: 24px; } .temps, .temps.est-retard { font-size: 44px; line-height: 48px; text-align: right; } .encours > div:last-child .doux { text-align: right; }
      .suivante { padding: 10px 12px 4px; } .ligne-titre { flex-wrap: wrap; gap: 0 10px; margin-bottom: 4px; } .ligne-titre h2 { font-size: 20px; line-height: 26px; } .ef-ligne { grid-template-columns: 84px minmax(0, 1fr) 96px; } .absent { display: block; margin-left: 0; line-height: 16px; } .ef-go__mot { font-size: 44px; line-height: 46px; }
      .commandes { gap: 8px; } .gestes { grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 6px; } .gestes .ef-btn { font-size: 14px; } .ef-go { min-height: 104px; padding: 8px; }
    }
  `,
})
export class Live {
  protected readonly store = inject(EvenementStore);
  private readonly maintenant = inject(Horloge).maintenant;
  protected readonly affichage = signal<'pistes' | 'liste'>('pistes');
  protected readonly confirmer = signal(false);

  protected readonly heure = computed(() => heureLongue(this.maintenant()));
  protected readonly avantDebut = computed(() => debutPrevu(this.store.evenement()!, this.maintenant()) - this.maintenant());
  protected readonly noms = computed(() => this.store.regiesVides().map((r) => r.nom).join(', '));

  private readonly limites = computed(() => {
    const v = this.store.vue()!, d = this.store.evenement()!.direct!, debut = v.blocs[0]?.debut ?? this.maintenant();
    return { debut, fin: v.finEstimee, long: Math.max(1, Math.max(v.finEstimee, v.etat === 'attente' ? 0 : d.finPrevue) - debut) };
  });
  protected readonly bande = computed(() => {
    const { long } = this.limites();
    return this.store.vue()!.blocs.map((b) => { const part = (b.fin - b.debut) / long; return { id: b.sequence.id, etat: b.etat, duree: Math.max(1, Math.round((b.fin - b.debut) / 1_000)), texte: part > 0.09 ? b.sequence.nom : part > 0.018 ? `${b.numero}` : '' }; });
  });
  protected readonly reste = computed(() => { const l = this.limites(); return Math.round((l.debut + l.long - l.fin) / 1_000); });
  protected readonly repere = computed(() => { const l = this.limites(); return Math.min(100, Math.max(0, ((this.maintenant() - l.debut) / l.long) * 100)); });

  protected readonly court = heureCourte;
  protected readonly temps = decompte;
  protected readonly ecart = ecartEnTexte;
  protected readonly date = dateEnTexte;
  protected readonly heureMinutes = heureDeMinutes;

  constructor() {
    ecranAllume();
  }

  protected ouvrir = (repetition: boolean) => this.store.executer({ type: 'ouvrirDirect', repetition });
  protected async fermer(): Promise<void> {
    if (await this.store.executer({ type: 'fermerDirect' })) this.confirmer.set(false);
  }
  protected go(): void {
    if (this.store.vue()) void this.store.executer({ type: 'go', attendu: this.store.vue()!.ensuite?.sequence.id ?? null });
  }

  /** Dans le live, Espace veut toujours dire GO, même si un autre bouton a le focus. */
  protected clavier(e: KeyboardEvent): void {
    if (e.code !== 'Space' || !this.store.vue() || !this.store.peutPiloter()) return;
    e.preventDefault();
    if (!e.repeat && this.store.vue()!.etat !== 'termine') this.go();
  }
  protected relache(e: KeyboardEvent): void {
    if (e.code === 'Space' && this.store.vue()) e.preventDefault();
  }
}
