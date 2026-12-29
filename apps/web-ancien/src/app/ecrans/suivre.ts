import { ChangeDetectionStrategy, Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';
import { dateEnTexte, decompte, ecartEnTexte, heureCourte, heureDeMinutes, lignesDePreparation, type Consigne, type Id, type Sequence } from '@eventflow/domaine';
import { ecranAllume } from '../application/ecran-allume';
import { EvenementStore } from '../application/evenement.store';
import { Horloge } from '../application/horloge';
import { nouvelId } from '../application/identifiants';

/** L'écran d'une régie sur son téléphone. Sans régie, il montre le déroulé en lecture seule. */
@Component({
  selector: 'ef-suivre',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (store.evenement(); as e) {
      <div class="ef tel" [class.fixe]="store.vue()">
        <header><span><b>{{ store.moi()?.prenom || 'Déroulé' }}</b><span class="doux"> · {{ titre() }}</span></span>
          @if (store.vue(); as v) { <b [class.retard]="v.ecart > 0">{{ ecart(v.ecart) }}</b> }
        </header>
        @if (store.peutPreparer()) { <a class="ef-btn" [routerLink]="store.peutPiloter() ? '../live' : '../preparer'">{{ store.peutPiloter() ? 'Piloter le show' : 'Préparer le déroulé' }}</a> }

        @if (store.vue(); as v) {
          @if (flash() && v.enCours) { <div class="go" role="status"><span>GO</span><b>{{ v.enCours.sequence.nom }}</b></div> }
          <section class="ef-seq encours">
            @if (v.enCours; as c) {
              <div class="ef-seq__etat">En cours</div><h1 class="ef-seq__nom">{{ c.sequence.nom || 'Sans nom' }}</h1>
              <div class="temps" [class.est-retard]="v.restant < 0">{{ temps(v.restant) }}</div>
              <div class="ef-seq__jauge"><i [style.width.%]="v.progression"></i></div>
              @for (g of mienne(c.sequence); track g.regie) { @if (mesIds().length > 1) { <small class="doux">{{ g.regie }}</small> } @for (l of g.consignes; track $index) { <p class="ef-seq__consigne">{{ l.texte }}</p> } } @empty { @if (mesIds().length) { <p class="doux grand">Rien pour toi dans cette séquence.</p> } }
            } @else {
              <div class="ef-seq__etat">{{ v.etat === 'termine' ? 'Terminé' : 'Avant le show' }}</div>
              <h1 class="ef-seq__nom">{{ v.etat === 'termine' ? 'Le show est fini. Merci !' : 'Le show va commencer' }}</h1>
              @if (v.etat === 'attente') { <p class="grand">{{ v.repetition ? 'C’est une répétition. Attends le premier GO.' : 'Début prévu à ' + heure(e.debut) + '.' }}</p> }
            }
          </section>
          @if (v.ensuite; as n) {
            <section class="ef-seq suivante" [class]="pret() ? 'ef-seq--prete' : 'ef-seq--ensuite'">
              @if (pret()) { <div class="ef-seq__etat" role="status">✓ Prêt, c’est noté</div><p class="attends">Attends le GO, vers {{ court(n.debut) }}</p> } @else { <div class="ef-seq__etat">Ensuite, vers {{ court(n.debut) }}</div> }
              <h2>{{ n.sequence.nom || 'Sans nom' }}</h2>
              @for (g of mienne(n.sequence); track g.regie) { @if (mesIds().length > 1) { <small class="doux">{{ g.regie }}</small> } @for (l of g.consignes; track $index) { <p class="ef-seq__consigne">{{ l.texte }}</p> } @empty { <p class="grand">Pas de consigne écrite. Écoute le casque.</p> } } @empty { @if (mesIds().length) { <p class="grand">Rien pour toi dans cette séquence.</p> } }
            </section>
            @if (concernees().length) { <button type="button" class="ef-pret" [attr.aria-pressed]="pret()" [disabled]="store.connexion() !== 'en-ligne'" (click)="basculer(n.sequence.id)">{{ pret() ? 'Annuler, pas encore prêt' : 'Je suis prêt' }}</button> }
          }
        } @else {
          <p class="grand">{{ e.nom }}. {{ date(e.date) }}, début à {{ heure(e.debut) }}.{{ mesIds().length ? ' Voici tes consignes. Tu peux les compléter avant le show.' : '' }}</p>
          <ol>
            @for (l of lignes(); track l.sequence.id) {
              @let miennes = mienne(l.sequence);
              @if (miennes.length || !mesIds().length) {
                <li><div class="tete"><b>{{ l.sequence.nom || 'Sans nom' }}</b><span class="doux">{{ heure(l.debut) }}, {{ l.sequence.duree }} min</span></div>
                  @for (g of miennes; track g.regie) {
                    @if (mesIds().length > 1) { <small class="doux">{{ g.regie }}</small> }
                    @for (c of g.consignes; track $index) { <div class="consigne"><span>{{ c.texte }}</span><button type="button" [attr.aria-label]="'Retirer ' + c.texte" (click)="store.executer({ type: 'retirerConsigne', sequenceId: l.sequence.id, regieId: g.id, consigneId: c.id })">×</button></div> }
                    <form class="ef-regie__saisie" (submit)="$event.preventDefault(); ecrire(l.sequence.id, g.id, champ)"><input #champ [attr.aria-label]="'Nouvelle consigne pour ' + l.sequence.nom" placeholder="Écrire une consigne" maxlength="200" autocomplete="off"><button type="submit" class="ef-btn">Ajouter</button></form>
                  }
                </li>
              }
            }
          </ol>
        }
      </div>
    }
  `,
  styles: `
    .tel { max-width: 560px; min-height: 100dvh; margin: 0 auto; padding: max(16px, env(safe-area-inset-top)) 20px max(20px, env(safe-area-inset-bottom)); display: flex; flex-direction: column; gap: 14px; }
    header { display: flex; justify-content: space-between; gap: 16px; font-size: 17px; line-height: 24px; } header b { font-weight: 600; white-space: nowrap; } .retard { color: var(--retard); }
    .go { display: flex; align-items: baseline; justify-content: space-between; gap: 16px; padding: 10px 20px 14px; border-radius: 12px; background: var(--go); color: var(--fond); } .go span { font-size: 64px; line-height: 70px; font-weight: 700; } .go b { font-size: 24px; line-height: 28px; font-weight: 700; text-align: right; }
    .encours { flex: 1 1 auto; }
    .temps { margin-left: -4px; font-size: clamp(72px, 27vw, 104px); line-height: 1.05; font-weight: 600; letter-spacing: -0.05em; white-space: nowrap; color: var(--blanc); } .temps.est-retard { font-size: clamp(60px, 21.5vw, 84px); line-height: 1.3; color: var(--retard); }
    .ef-seq__jauge { margin: 6px 0 16px; } small { display: block; margin-top: 6px; font-size: 14px; }
    .suivante h2 { font-size: 20px; line-height: 26px; font-weight: 600; margin-bottom: 4px; } .suivante .ef-seq__consigne { font-weight: 600; } .attends { margin-bottom: 12px; font-size: 17px; line-height: 24px; }
    .ef-pret { flex: none; } .ef-pret:disabled { border-color: var(--bordure-champ); background: var(--surface-haute); color: var(--texte-discret); }
    .grand { font-size: 18px; line-height: 26px; }
    ol { list-style: none; margin: 0; padding: 0; display: grid; gap: 12px; } li { padding: 12px 16px 16px; border-radius: 12px; border: 1px solid var(--bordure); background: var(--surface); }
    .tete { display: flex; justify-content: space-between; gap: 12px; min-height: 32px; font-size: 17px; } .tete b { font-weight: 600; } .tete span { font-size: 15px; white-space: nowrap; }
    .consigne { display: flex; align-items: center; justify-content: space-between; min-height: 44px; border-top: 1px solid var(--trait); font-size: 17px; } .consigne button { flex: none; width: 44px; height: 44px; border: 0; background: none; color: var(--texte-doux); font-size: 20px; }
    li .ef-regie__saisie { margin-top: 8px; } li input { min-width: 0; height: 44px; padding: 0 12px; border-radius: 8px; border: 1px solid var(--bordure-champ); background: var(--fond); color: var(--texte); font-size: 16px; } li input::placeholder { color: var(--texte-discret); opacity: 1; }
  `,
})
export class Suivre {
  protected readonly store = inject(EvenementStore);
  private readonly maintenant = inject(Horloge).maintenant;
  /** Un double appui ne doit pas confirmer puis annuler. */
  private verrou = 0;
  private dernierGo = -1;

  protected readonly mesIds = computed(() => this.store.mesRegies().map((r) => r.id));
  protected readonly titre = computed(() => this.store.mesRegies().map((r) => r.nom).join(', ') || 'Lecture seule');
  protected readonly lignes = computed(() => lignesDePreparation(this.store.evenement()!));
  protected readonly concernees = computed(() => this.store.vue()?.postes.filter((p) => this.mesIds().includes(p.regie.id)) ?? []);
  protected readonly pret = computed(() => this.concernees().length > 0 && this.concernees().every((p) => p.pret));
  /** « GO » s'affiche en grand pendant 4 secondes. */
  protected readonly flash = computed(() => { const d = this.store.evenement()?.direct; return !!d?.dernierGo && this.maintenant() - d.dernierGo < 4_000; });

  protected readonly court = heureCourte;
  protected readonly heure = heureDeMinutes;
  protected readonly temps = decompte;
  protected readonly ecart = ecartEnTexte;
  protected readonly date = dateEnTexte;

  constructor() {
    ecranAllume();
    effect(() => {
      const go = this.store.evenement()?.direct?.dernierGo ?? 0;
      untracked(() => { if (this.dernierGo >= 0 && go > this.dernierGo && navigator.userActivation?.hasBeenActive) navigator.vibrate?.(300); this.dernierGo = go; });
    });
  }

  protected mienne(s: Sequence): { id: Id; regie: string; consignes: Consigne[] }[] {
    return this.store.mesRegies().filter((r) => s.consignes[r.id]).map((r) => ({ id: r.id, regie: r.nom, consignes: s.consignes[r.id] }));
  }
  protected basculer(sequenceId: Id): void {
    if (Date.now() - this.verrou < 800) return;
    this.verrou = Date.now();
    void this.store.executer({ type: 'direPret', sequenceId, regieIds: this.concernees().map((p) => p.regie.id), pret: !this.pret() });
  }
  protected async ecrire(sequenceId: Id, regieId: Id, champ: HTMLInputElement): Promise<void> {
    if (champ.value.trim() && (await this.store.executer({ type: 'ajouterConsigne', sequenceId, regieId, consigneId: nouvelId(), texte: champ.value, debut: 0, fin: null }))) champ.value = '';
  }
}
