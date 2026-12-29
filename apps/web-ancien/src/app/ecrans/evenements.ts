import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { dateEnTexte, ErreurMetier, etatEquipe, heureDeMinutes, lireHeure, TYPES_EVENEMENT, type Evenement } from '@eventflow/domaine';
import { MesLiens } from '../application/mes-liens';
import { PASSERELLE } from '../application/ports';

@Component({
  selector: 'ef-evenements',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="ef ecran">
      <header><span class="marque">EventFlow Pro</span></header>
      <div class="corps">
        <main>
          <h1>Mes événements</h1>
          @if (interdit(); as raison) {
            <p class="vide">{{ raison }}</p>
          } @else if (evenements(); as liste) {
            <ul>
              @for (e of liste; track e.id) {
                <li class="carte">
                  <div class="infos">
                    <h2 class="titre">{{ e.nom }}</h2>
                    <p>{{ quand(e) }}</p>
                    <p class="etat">@if (e.direct) { <b>Live ouvert</b> } @else { {{ resume(e) }} }</p>
                  </div>
                  <div class="suite">
                    @if (aSupprimer() === e.id) {
                      <button type="button" class="ef-btn" (click)="aSupprimer.set('')">Garder</button>
                      <button type="button" class="ef-btn ef-btn--danger" (click)="supprimer(e.id)">Supprimer pour de bon</button>
                    } @else {
                      <button type="button" class="ef-lien" [attr.aria-label]="'Supprimer ' + e.nom" (click)="aSupprimer.set(e.id)">Supprimer</button>
                      <a class="ef-btn" [routerLink]="['/e', e.id, 'equipe']">Équipe</a>
                      <a class="ef-btn ef-btn--principal" [routerLink]="['/e', e.id, e.direct ? 'live' : 'preparer']">{{ e.direct ? 'Reprendre le live' : 'Préparer' }}</a>
                    }
                  </div>
                </li>
              } @empty {
                <li class="vide">
                  <p>Aucun événement pour l’instant. Crée le tien, ou commence par l’exemple : un concert complet avec une équipe fictive.</p>
                  <button type="button" class="ef-btn ef-btn--principal" [disabled]="occupe()" (click)="exemple()">Ouvrir l’exemple</button>
                </li>
              }
            </ul>
            @if (liste.length) { <button type="button" class="ef-lien" [disabled]="occupe()" (click)="exemple()">Ajouter le concert d’exemple</button> }
          }
          @if (liens().length) {
            <h2 class="titre recus">Liens reçus</h2>
            <ul>
              @for (l of liens(); track l.id) {
                <li class="carte"><h3 class="titre infos">{{ l.nom }}</h3><div class="suite"><button type="button" class="ef-lien" (click)="oublier(l.id)">Oublier</button><a class="ef-btn ef-btn--principal" [routerLink]="['/r', l.id, l.cle]">Ouvrir</a></div></li>
              }
            </ul>
          }
        </main>

        @if (!interdit()) {
          <aside aria-label="Créer un événement">
            <form (submit)="$event.preventDefault(); creer()">
              <h2 class="titre">Créer un événement</h2>
              <div role="group" aria-labelledby="l-type"><p id="l-type" class="etiquette">Type</p>
                <div class="suite">@for (t of types; track t.nom) { <button type="button" class="ef-pastille" [attr.aria-pressed]="t.nom === type()" (click)="choisirType(t.nom)">{{ t.nom }}</button> }</div>
              </div>
              <div class="ef-champ"><label for="nom">Nom</label><input id="nom" #nom [value]="champs().nom" (input)="noter('nom', nom.value)" [placeholder]="modele().exemple" autocomplete="off"></div>
              <div class="deux">
                <div class="ef-champ"><label for="date">Date</label><input id="date" #date type="date" [value]="champs().date" (input)="noter('date', date.value)"></div>
                <div class="ef-champ"><label for="heure">Début</label><input id="heure" #heure inputmode="numeric" placeholder="16:00" autocomplete="off" [value]="champs().heure" (input)="noter('heure', heure.value)"></div>
              </div>
              <div class="deux">
                <div class="ef-champ"><label for="lieu">Lieu</label><input id="lieu" #lieu [value]="champs().lieu" (input)="noter('lieu', lieu.value)" placeholder="Ville ou salle" autocomplete="off"></div>
                <div class="ef-champ"><label for="prenom">Ton prénom</label><input id="prenom" #prenom [value]="champs().prenom" (input)="noter('prenom', prenom.value)" autocomplete="given-name"></div>
              </div>
              <div role="group" aria-labelledby="l-regies"><p id="l-regies" class="etiquette">Régies de départ</p><p class="doux">Retire celles dont tu n’as pas besoin. Tu pourras en ajouter ensuite.</p>
                <div class="suite">@for (r of modele().regies; track r) { <button type="button" class="ef-pastille" [attr.aria-pressed]="!retirees().includes(r)" (click)="basculer(r)">{{ r }}</button> }</div>
              </div>
              <p class="alerte" role="alert">{{ message() }}</p>
              <button type="submit" class="ef-btn ef-btn--principal creer" [disabled]="occupe()">Créer l’événement</button>
            </form>
          </aside>
        }
      </div>
    </div>
  `,
  styles: `
    header { padding: 18px 20px; background: var(--surface-haute); border-bottom: 1px solid #000; }
    .marque { font-size: 18px; line-height: 32px; font-weight: 600; }
    main { flex: 999 1 520px; min-width: 0; padding: 28px 32px 32px; }
    h1 { margin-bottom: 20px; font-size: 32px; line-height: 40px; font-weight: 600; }
    ul { display: grid; gap: 12px; }
    .carte { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 16px 24px; padding: 20px 24px; border-radius: 12px; border: 1px solid var(--bordure); background: var(--surface); }
    .infos { flex: 1 1 260px; }
    .infos p { margin-top: 4px; font-size: 16px; color: var(--texte-doux); }
    .etat b { font-weight: 600; color: var(--go-texte); }
    .vide { display: grid; gap: 16px; justify-items: start; max-width: 560px; font-size: 17px; line-height: 26px; }
    .recus { margin: 32px 0 12px; }
    aside { flex: 1 1 420px; min-width: 0; padding: 28px 24px; background: var(--surface); border-left: 1px solid #000; }
    form { display: grid; gap: 20px; }
    .etiquette { margin-bottom: 8px; font-weight: 600; }
    .doux { margin: -4px 0 10px; }
    .deux { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
    .alerte { min-height: 22px; font-size: 16px; color: var(--danger); }
    .creer { min-height: 52px; font-size: 17px; }
    @media (max-width: 600px) { main { padding: 20px; } aside { padding: 20px; } }
  `,
})
export class Evenements {
  private readonly passerelle = inject(PASSERELLE);
  private readonly routeur = inject(Router);
  private readonly mesLiens = inject(MesLiens);

  protected readonly types = TYPES_EVENEMENT;
  protected readonly evenements = signal<Evenement[] | null>(null);
  protected readonly interdit = signal('');
  protected readonly liens = signal(this.mesLiens.lire());
  protected readonly aSupprimer = signal('');
  protected readonly message = signal('');
  protected readonly occupe = signal(false);
  protected readonly type = signal('Concert');
  protected readonly retirees = signal<string[]>([]);
  protected readonly champs = signal({ nom: '', date: '', heure: '16:00', lieu: '', prenom: this.mesLiens.prenom });
  protected readonly modele = computed(() => TYPES_EVENEMENT.find((t) => t.nom === this.type())!);

  constructor() {
    void this.charger();
  }

  protected quand = (e: Evenement) => [`${dateEnTexte(e.date)}, ${heureDeMinutes(e.debut)}`, e.lieu].filter(Boolean).join(', ');
  protected resume(e: Evenement): string {
    const q = etatEquipe(e), vides = q.regies - q.regiesTenues;
    return `${e.sequences.length} ${e.sequences.length > 1 ? 'séquences' : 'séquence'}, ${vides ? `${vides} ${vides > 1 ? 'régies' : 'régie'} sans personne` : 'équipe complète'}`;
  }

  protected noter(champ: 'nom' | 'date' | 'heure' | 'lieu' | 'prenom', valeur: string): void {
    this.champs.update((c) => ({ ...c, [champ]: valeur }));
    this.message.set('');
  }
  protected choisirType(t: string): void {
    this.type.set(t);
    this.retirees.set([]);
  }
  protected basculer(r: string): void {
    this.retirees.update((l) => (l.includes(r) ? l.filter((x) => x !== r) : [...l, r]));
  }

  protected creer(): Promise<void> {
    const c = this.champs(), debut = lireHeure(c.heure);
    if (!c.nom.trim()) {
      this.message.set('Donne d’abord un nom à l’événement.');
      document.getElementById('nom')?.focus();
      return Promise.resolve();
    }
    if (debut === undefined) {
      this.message.set('Écris l’heure de début comme 16:30.');
      document.getElementById('heure')?.focus();
      return Promise.resolve();
    }
    this.mesLiens.prenom = c.prenom.trim();
    return this.agir(async () => {
      const e = await this.passerelle.creer({ nom: c.nom, type: this.type(), date: c.date, lieu: c.lieu, debut, createur: c.prenom, regies: this.modele().regies.filter((r) => !this.retirees().includes(r)) });
      await this.routeur.navigate(['/e', e.id, 'equipe']);
    });
  }
  protected exemple = () => this.agir(async () => void (await this.routeur.navigate(['/e', (await this.passerelle.creerExemple(this.champs().prenom)).id, 'preparer'])));
  protected supprimer = (id: string) => this.agir(async () => { await this.passerelle.supprimer(id); this.aSupprimer.set(''); await this.charger(); });
  protected oublier(id: string): void {
    this.mesLiens.oublier(id);
    this.liens.set(this.mesLiens.lire());
  }

  private async charger(): Promise<void> {
    try { this.evenements.set(await this.passerelle.lister()); } catch (e) { this.interdit.set(this.dire(e)); }
  }
  private async agir(f: () => Promise<void>): Promise<void> {
    this.occupe.set(true);
    try { await f(); } catch (e) { this.message.set(this.dire(e)); } finally { this.occupe.set(false); }
  }
  private dire = (e: unknown) => (e instanceof ErreurMetier ? e.message : 'Une erreur inattendue s’est produite.');
}
