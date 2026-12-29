import { afterNextRender, ChangeDetectionStrategy, Component, computed, inject, Injector, signal } from '@angular/core';
import { etatEquipe, idDepuisNom, regiesTenues, type Id, type Personne, type RoleOrganisation } from '@eventflow/domaine';
import { EvenementStore } from '../application/evenement.store';
import { nouvelId } from '../application/identifiants';
import { Entete } from '../ui/entete';
import { LienPersonnel } from '../ui/lien-personnel';

const ROLES: { id: RoleOrganisation; nom: string }[] = [{ id: 'organisateur', nom: 'Organisateur' }, { id: 'regisseur', nom: 'Régisseur général' }];

@Component({
  selector: 'ef-equipe',
  imports: [Entete, LienPersonnel],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (store.evenement(); as e) {
      <div class="ef ecran ecran--fixe">
        <ef-entete>
          <button type="button" class="ef-btn" [disabled]="!store.annulable()" (click)="store.annuler()">Annuler</button>
          <button type="button" class="ef-btn ef-btn--principal" (click)="ajouter()">+ Ajouter une personne</button>
        </ef-entete>
        <div class="corps">
          <main class="defile">
            <h2 class="titre">{{ etat().personnes }} {{ etat().personnes > 1 ? 'personnes' : 'personne' }}, {{ etat().regiesTenues }} {{ etat().regiesTenues > 1 ? 'régies tenues' : 'régie tenue' }} sur {{ etat().regies }}</h2>
            @if (details()) {
              <form class="details" (submit)="$event.preventDefault(); enregistrer(nom.value, date.value, lieu.value)">
                <div class="ef-champ"><label for="e-nom">Nom</label><input id="e-nom" #nom [value]="e.nom" autocomplete="off"></div>
                <div class="ef-champ"><label for="e-date">Date</label><input id="e-date" #date type="date" [value]="e.date"></div>
                <div class="ef-champ"><label for="e-lieu">Lieu</label><input id="e-lieu" #lieu [value]="e.lieu" autocomplete="off"></div>
                <div class="suite"><button type="submit" class="ef-btn ef-btn--principal">Enregistrer</button><button type="button" class="ef-btn" (click)="details.set(false)">Fermer</button></div>
              </form>
            } @else { <button type="button" class="ef-lien modifier" (click)="details.set(true)">Modifier le nom, la date ou le lieu</button> }
            @if (etat().alertes.length) { <p class="ef-avis" role="status">{{ etat().alertes.join(' ') }}</p> }
            <div class="colonnes" aria-hidden="true"><span>Personne</span><span>Rôles</span><span>Lien</span></div>
            <div class="liste">
              @for (p of e.personnes; track p.id) {
                <button type="button" class="ef-personne" [attr.aria-pressed]="p.id === choisie()?.id" (click)="choisir(p.id)">
                  <span><b>{{ p.prenom || 'Sans prénom' }}</b><small>{{ p.contact || 'Aucun contact' }}</small></span>
                  <span>{{ rolesDe(p) }}</span>
                  <em [class.est-accepte]="p.invitation === 'acceptee'">{{ store.presents()?.includes(p.id) ? '● Connecté' : p.invitation === 'acceptee' ? '✓ Accepté' : p.invitation === 'envoyee' ? 'Lien envoyé' : 'Pas encore invité' }}</em>
                </button>
              }
            </div>
          </main>

          @if (choisie(); as p) {
            <aside class="defile" [attr.aria-label]="'Fiche de ' + (p.prenom || 'la personne')">
              <div class="deux">
                <div class="ef-champ"><label for="prenom">Prénom affiché</label><input id="prenom" #prenom [value]="p.prenom" (change)="store.preparer({ type: 'modifierPersonne', personneId: p.id, prenom: prenom.value })" placeholder="Prénom ou surnom" autocomplete="off"></div>
                <div class="ef-champ"><label for="contact">Téléphone ou e-mail</label><input id="contact" #contact [value]="p.contact" (change)="store.preparer({ type: 'modifierPersonne', personneId: p.id, contact: contact.value })" placeholder="Facultatif" autocomplete="off"></div>
              </div>
              @if (homonyme()) { <p class="homonyme">Ce prénom existe déjà. Ajoute une initiale pour les distinguer au casque.</p> }
              <section><h3>Rôle dans l’organisation</h3>
                <div class="suite">@for (r of roles; track r.id) { <button type="button" class="ef-pastille" [attr.aria-pressed]="p.roles.includes(r.id)" (click)="store.preparer({ type: 'basculerRole', personneId: p.id, role: r.id })">{{ r.nom }}</button> }</div>
              </section>
              <section><h3>Régies tenues</h3><p class="doux">Touche une régie déjà prise pour la transférer.</p>
                <div class="suite">
                  @for (r of e.regies; track r.id) {
                    <button type="button" class="ef-pastille" [attr.aria-pressed]="e.affectations[r.id] === p.id" (click)="store.preparer({ type: 'attribuerRegie', regieId: r.id, personneId: e.affectations[r.id] === p.id ? null : p.id })">{{ r.nom }}@if (e.affectations[r.id] !== p.id) {<span> · {{ prenomDe(e.affectations[r.id]) }}</span>}</button>
                  }
                </div>
                <form class="ajout" (submit)="$event.preventDefault(); ajouterRegie(p.id, regie.value); regie.value = ''">
                  <input #regie aria-label="Nouvelle régie" placeholder="Autre régie : danse, accueil…" autocomplete="off"><button type="submit" class="ef-btn">Ajouter</button>
                </form>
              </section>
              <p class="droits">{{ droits() }}</p>
              <section><h3>Lien personnel</h3>
                <ef-lien-personnel [evenementId]="e.id" [personne]="p" (partage)="store.executer({ type: 'noterInvitation', personneId: p.id })" />
              </section>
              <button type="button" class="ef-btn ef-btn--danger" [disabled]="e.personnes.length === 1" (click)="retirer(p.id)">Retirer {{ p.prenom || 'cette personne' }} de l’équipe</button>
            </aside>
          }
        </div>
      </div>
    }
  `,
  styles: `
    main { flex: 999 1 520px; min-width: 0; padding: 20px; }
    .titre { margin-bottom: 4px; } .modifier { margin: 0 0 8px -8px; }
    .details { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 12px; align-items: end; margin: 12px 0 16px; } .details .ef-btn { min-height: 48px; }
    .ef-avis { margin-bottom: 12px !important; }
    .colonnes { display: grid; grid-template-columns: minmax(0, 1.1fr) minmax(0, 1.8fr) 132px; gap: 16px; padding: 8px 16px; font-size: 14px; font-weight: 600; color: var(--texte-doux); }
    .liste { display: grid; gap: 4px; }
    aside { flex: 1 0 420px; max-width: 100%; padding: 20px; background: var(--surface); border-left: 1px solid #000; display: flex; flex-direction: column; gap: 20px; }
    .deux { display: grid; grid-template-columns: minmax(0, 2fr) minmax(0, 3fr); gap: 12px; }
    .homonyme { margin-top: -8px; color: var(--danger); }
    h3 { margin-bottom: 8px; font-size: 17px; line-height: 24px; font-weight: 600; }
    section .doux { margin: -4px 0 10px; }
    .ajout { display: grid; grid-template-columns: minmax(0, 1fr) 100px; gap: 8px; margin-top: 12px; }
    .ajout input { min-width: 0; height: 48px; padding: 0 14px; border-radius: 8px; border: 1px solid var(--bordure-champ); background: var(--fond); color: var(--texte); font-size: 16px; }
    .ajout input::placeholder { color: var(--texte-discret); opacity: 1; }
    .droits { padding: 14px 16px; border-radius: 10px; background: var(--surface-haute); font-size: 16px; line-height: 23px; }
    @media (max-width: 960px) { aside { flex-basis: 100%; border-left: 0; } }
    @media (max-width: 600px) { .colonnes { display: none; } .ef-personne { grid-template-columns: minmax(0, 1fr) auto; } .ef-personne > span:nth-child(2) { grid-column: 1 / -1; grid-row: 2; } .deux { grid-template-columns: minmax(0, 1fr); } }
  `,
})
export class Equipe {
  protected readonly store = inject(EvenementStore);
  private readonly injecteur = inject(Injector);
  protected readonly roles = ROLES;
  protected readonly details = signal(false);
  private readonly choix = signal<Id>('');

  protected readonly etat = computed(() => etatEquipe(this.store.evenement()!));
  protected readonly choisie = computed(() => { const l = this.store.evenement()?.personnes ?? []; return l.find((p) => p.id === this.choix()) ?? l[0]; });
  protected readonly homonyme = computed(() => {
    const p = this.choisie(), nom = p?.prenom.trim().toLowerCase();
    return !!nom && this.store.evenement()!.personnes.some((x) => x.id !== p.id && x.prenom.trim().toLowerCase() === nom);
  });
  protected readonly droits = computed(() => {
    const p = this.choisie()!, regies = regiesTenues(this.store.evenement()!, p.id), peut: string[] = [];
    if (p.roles.includes('organisateur')) peut.push('invite l’équipe et prépare le déroulé');
    if (p.roles.includes('regisseur')) peut.push('prépare les séquences et lance le GO');
    if (regies.length) peut.push(`écrit les consignes et confirme « Prêt » pour ${regies.map((r) => r.nom).join(', ')}`);
    return `${p.prenom || 'Cette personne'} ${peut.length ? peut.join(', et ') : 'suit le déroulé en lecture seule'}.`;
  });

  protected choisir = (id: Id) => this.choix.set(id);
  protected prenomDe = (id: Id | undefined) => (id ? this.store.evenement()?.personnes.find((p) => p.id === id)?.prenom || 'Sans prénom' : 'personne');
  protected rolesDe(p: Personne): string {
    return [...ROLES.filter((r) => p.roles.includes(r.id)).map((r) => r.nom), ...regiesTenues(this.store.evenement()!, p.id).map((r) => r.nom)].join(', ') || 'Lecteur';
  }

  protected async enregistrer(nom: string, date: string, lieu: string): Promise<void> {
    if (await this.store.preparer({ type: 'modifierEvenement', nom, date, lieu })) this.details.set(false);
  }
  protected async ajouter(): Promise<void> {
    const personneId = nouvelId();
    if (!(await this.store.preparer({ type: 'ajouterPersonne', personneId }))) return;
    this.choix.set(personneId);
    afterNextRender(() => document.getElementById('prenom')?.focus(), { injector: this.injecteur });
  }
  protected ajouterRegie(personneId: Id, nom: string): void {
    if (!nom.trim()) return;
    const existante = this.store.evenement()!.regies.find((r) => r.nom.toLowerCase() === nom.trim().toLowerCase());
    const regieId = existante?.id ?? idDepuisNom(nom);
    void this.store.preparer(...(existante ? [] : [{ type: 'ajouterRegie' as const, regieId, nom }]), { type: 'attribuerRegie', regieId, personneId });
  }
  protected async retirer(personneId: Id): Promise<void> {
    if (await this.store.preparer({ type: 'retirerPersonne', personneId })) this.choix.set('');
  }
}
