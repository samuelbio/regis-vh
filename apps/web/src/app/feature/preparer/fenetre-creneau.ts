import { Component, computed, type ElementRef, inject, input, signal, viewChild, type OnInit } from '@angular/core';
import { injectDispatch } from '@ngrx/signals/events';
import { borner, caler, changerDebut, changerFin, cran, dureeEnTexte, heureDeMinutes, majuscule, pasDe, personneDe, regiesTenues, type Creneau, type Id, type Personne, type Regie } from '@eventflow/domaine';
import { nouvelId } from '../../core/identifiants';
import { Fenetre } from '../../ui/fenetre';
import { AxeCreneau } from './axe-creneau';
import { ChampHeure } from './champ-heure';
import { injectEnvoi } from './envoi';
import { preparerEvents, type FenetreOuverte } from './preparer.events';
import { PreparerStore } from './preparer.store';

const pareil = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
const commence = (a: string, b: string) => a.toLowerCase().startsWith(b.trim().toLowerCase());

/** Ajouter une régie à la séquence, ou une consigne à une régie déjà là : qui, quoi, et quand. */
@Component({
  selector: 'ef-fenetre-creneau',
  imports: [AxeCreneau, ChampHeure, Fenetre],
  template: `
    @let l = ligne();
    <ef-fenetre [titre]="placee() ? 'Ajouter une consigne' : 'Ajouter une régie'" (fermee)="ici.fenetreFermee()">
      <p precision class="ou"><i [class]="'ef-teinte--' + l.sequence.teinte" aria-hidden="true"></i>{{ placee() ? placee()!.nom + ', ' + (personneDe(placee()!)?.prenom || 'sans prénom') + ' · ' : '' }}{{ l.sequence.nom || 'Sans nom' }}, de {{ heure(l.debut) }} à {{ heure(l.debut + l.sequence.duree) }}</p>
      <form [class]="'ef-teinte--' + l.sequence.teinte" (submit)="$event.preventDefault(); ajouter()">
        <div>
          <div class="champs">
            @if (!placee()) {
              <div class="ef-champ"><label for="creneau-regie">Régie</label><input #champRegie id="creneau-regie" placeholder="Son, Com…" maxlength="40" autocomplete="off" autofocus [value]="nom()" (input)="nommer(champRegie.value)"></div>
              <div class="ef-champ"><label for="creneau-qui">Qui la tient</label><input #champQui id="creneau-qui" placeholder="Prénom" maxlength="40" autocomplete="off" [value]="qui()" (input)="tenir(champQui.value)"></div>
            }
            <div class="ef-champ quoi"><label for="creneau-quoi">Ce qu’elle doit faire</label><input #champQuoi id="creneau-quoi" placeholder="Afficher les images" maxlength="200" autocomplete="off" [attr.autofocus]="placee() ? '' : null"></div>
          </div>
          @if (regiesProposees().length) {
            <div class="suite idees">@for (r of regiesProposees(); track r.id) { <button type="button" class="ef-pastille ef-pastille--raccourci" (click)="nommer(r.nom); suivant()"><b>{{ r.nom }}</b>{{ personneDe(r) ? ' · ' + (personneDe(r)!.prenom || 'Sans prénom') : '' }}</button> }</div>
          } @else if (personnesProposees().length) {
            <div class="suite idees">@for (p of personnesProposees(); track p.id) { <button type="button" class="ef-pastille ef-pastille--raccourci" (click)="tenir(p.prenom, p.id); suivant()"><b>{{ p.prenom }}</b>{{ p.regies ? ' · ' + p.regies : '' }}</button> }</div>
          }
          <p class="note" role="status" [class.faute]="envoi.refus()">{{ envoi.refus() || note() }}</p>
        </div>

        <div>
          <p class="titre-champ" id="creneau-quand">Quand travaille-t-elle ?</p>
          <div class="ef-select deux" role="group" aria-labelledby="creneau-quand">
            <button type="button" [attr.aria-pressed]="tout()" (click)="tout.set(true)">Toute la séquence</button>
            <button type="button" [attr.aria-pressed]="!tout()" (click)="tout.set(false)">Un créneau</button>
          </div>
        </div>
        <ef-axe-creneau [base]="l.debut" [longueur]="l.sequence.duree" [creneau]="creneau()" [neuf]="court()" (change)="poser($event)" />
        <div class="heures">
          <ef-champ-heure libelle="De" [grand]="true" [heure]="l.debut + creneau().debut" (cran)="debut(avancer(creneau().debut, $event))" (ecrite)="debut($event - l.debut)" />
          <ef-champ-heure libelle="à" [grand]="true" [heure]="l.debut + creneau().fin" (cran)="fin(avancer(creneau().fin, $event))" (ecrite)="fin($event - l.debut)" />
        </div>
        <div class="suite durees" role="group" aria-label="Durée">
          @for (d of durees(); track d.texte) { <button type="button" class="ef-pastille" [attr.aria-pressed]="d.choisie" [disabled]="d.fin > l.sequence.duree" (click)="poser({ debut: creneau().debut, fin: d.fin })">{{ d.texte }}</button> }
        </div>
        <div class="bas">
          <div role="status"><p class="phrase">{{ phrase() }}</p><p class="doux">Si le show prend du retard, ces heures se décalent toutes seules.</p></div>
          <div class="suite"><button type="button" class="ef-btn" (click)="ici.fenetreFermee()">Annuler</button><button type="submit" class="ef-btn ef-btn--principal" [disabled]="envoi.enRoute() || !store.enLigne()">Ajouter</button></div>
        </div>
      </form>
    </ef-fenetre>
  `,
  styles: `
    form { display: grid; grid-template-columns: minmax(0, 1fr); gap: 18px; }
    .ou { display: flex; align-items: center; gap: 8px; margin-top: 4px; font-size: 16px; color: var(--texte-doux); } .ou i { flex: none; width: 12px; height: 12px; border-radius: 3px; background: var(--teinte-carre); }
    .champs { display: flex; flex-wrap: wrap; gap: 12px; } .ef-champ { flex: 1 1 140px; min-width: 0; } .quoi { flex: 2 1 260px; }
    .idees { margin-top: 8px; } .idees b { font-size: 15px; font-weight: 600; }
    .note { margin-top: 8px; color: var(--texte-doux); } .note:empty { display: none; } .faute { color: var(--danger); }
    .titre-champ { margin-bottom: 6px; font-weight: 600; }
    .deux { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); } .deux button { min-height: 48px; min-width: 0; padding: 0 8px; font-size: 16px; }
    .heures { display: flex; flex-wrap: wrap; justify-content: center; gap: 12px 28px; }
    .durees { justify-content: center; } .durees .ef-pastille { padding: 0 16px; background: none; } .durees [aria-pressed=true] { background: var(--teinte-vif); border-color: var(--teinte-barre-bord); }
    .bas { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 14px 20px; } .bas > :first-child { flex: 1 1 300px; } .bas .suite { margin-left: auto; } .bas .ef-btn { min-height: 48px; }
    .phrase { font-size: 17px; line-height: 24px; font-weight: 600; }
    @media (max-width: 600px) { form { gap: 16px; } .durees .ef-pastille { padding: 0 11px; } }
  `,
})
export class FenetreCreneau implements OnInit {
  readonly demande = input.required<Extract<FenetreOuverte, { type: 'creneau' }>>();
  protected readonly store = inject(PreparerStore);
  protected readonly ici = injectDispatch(preparerEvents);
  protected readonly envoi = injectEnvoi();
  protected readonly heure = heureDeMinutes;
  private readonly champQui = viewChild<ElementRef<HTMLInputElement>>('champQui');
  private readonly champRegie = viewChild<ElementRef<HTMLInputElement>>('champRegie');
  private readonly champQuoi = viewChild.required<ElementRef<HTMLInputElement>>('champQuoi');

  protected readonly ligne = computed(() => this.store.lignes().find((l) => l.sequence.id === this.demande().sequenceId) ?? this.store.courante()!);
  protected readonly placee = computed(() => this.store.evenement()!.regies.find((r) => r.id === this.demande().regieId));

  protected readonly nom = signal('');
  protected readonly qui = signal('');
  /** La personne touchée du doigt : deux personnes peuvent porter le même prénom. */
  private readonly quiId = signal<Id>('');
  protected readonly connue = computed(() => this.placee() ?? this.store.evenement()!.regies.find((r) => pareil(r.nom, this.nom())));
  protected readonly personne = computed(() => { const { personnes } = this.store.evenement()!; return personnes.find((p) => p.id === this.quiId()) ?? personnes.find((p) => !!p.prenom && pareil(p.prenom, this.qui())); });
  protected personneDe(r: Regie): Personne | undefined {
    const e = this.store.evenement()!;
    return personneDe(e, e.affectations[r.id]);
  }

  /** On ne propose que les régies déjà créées pour cet événement, et seulement quand on commence à écrire. */
  protected readonly regiesProposees = computed(() => (this.placee() || !this.nom().trim() || this.connue() ? [] : this.store.evenement()!.regies.filter((r) => commence(r.nom, this.nom())).slice(0, 6)));
  protected readonly personnesProposees = computed(() => {
    const e = this.store.evenement()!;
    if (this.placee() || !this.nom().trim() || this.personne()) return [];
    return e.personnes.filter((p) => p.prenom && commence(p.prenom, this.qui())).slice(0, 8).map((p) => ({ ...p, regies: regiesTenues(e, p.id).map((r) => r.nom).join(', ') }));
  });
  protected readonly note = computed(() => {
    const r = this.placee() ? undefined : this.connue(), tenue = r && this.personneDe(r), qui = this.qui().trim();
    if (!r) return '';
    const deja = this.ligne().sequence.consignes[r.id] ? `${r.nom} est déjà dans cette séquence : ce créneau s’ajoute à sa ligne.` : '';
    return [deja, tenue && qui && this.personne()?.id !== tenue.id ? `${majuscule(qui)} remplacera ${tenue.prenom || 'la personne actuelle'} pour ${r.nom} dans tout l’événement.` : ''].filter(Boolean).join(' ');
  });

  protected readonly tout = signal(true);
  private readonly part = signal<Creneau>({ debut: 0, fin: 1 });
  /** Longueur proposée au départ. */
  protected readonly court = computed(() => (this.ligne().sequence.duree <= 30 ? 5 : 15));
  protected readonly creneau = computed<Creneau>(() => {
    const { duree } = this.ligne().sequence, { debut, fin } = this.part();
    return this.tout() ? { debut: 0, fin: duree } : { debut: Math.min(debut, duree - 1), fin: Math.min(fin, duree) };
  });
  protected readonly durees = computed(() => {
    const { duree } = this.ligne().sequence, { debut, fin } = this.creneau(), choix = (duree <= 30 ? [5, 10, 15] : [15, 30, 60]).filter((d) => d < duree);
    return [
      ...choix.map((d) => ({ texte: dureeEnTexte(d).replace(' 00', ''), fin: debut + d, choisie: !this.tout() && fin === debut + d })),
      { texte: 'Jusqu’à la fin', fin: duree, choisie: !this.tout() && fin === duree && !choix.includes(fin - debut) },
    ];
  });
  protected readonly phrase = computed(() => {
    const { debut, sequence: { duree } } = this.ligne(), c = this.creneau(), h = (m: number) => heureDeMinutes(debut + m);
    const qui = this.connue()?.nom ?? (majuscule(this.nom().trim()) || 'La régie');
    if (c.debut === 0 && c.fin === duree) return `${qui} travaille toute la séquence, de ${h(0)} à ${h(duree)}.`;
    return `${qui} travaille de ${h(c.debut)} à ${h(c.fin)}, pendant ${dureeEnTexte(c.fin - c.debut).replaceAll(' ', '\u00a0')}.`;
  });

  ngOnInit(): void {
    const { debut: base, sequence: { duree } } = this.ligne(), touche = this.demande().debut, debut = borner(caler(base, touche ?? 0, pasDe(duree)), 0, duree - 1);
    this.tout.set(touche === undefined);
    this.part.set({ debut, fin: Math.min(duree, debut + this.court()) });
  }

  protected nommer(nom: string): void {
    this.envoi.refus.set('');
    this.nom.set(nom);
    const r = this.connue(), tenue = r && this.personneDe(r);
    if (tenue) this.tenir(tenue.prenom, tenue.id);
  }
  protected tenir(prenom: string, id: Id = ''): void {
    this.envoi.refus.set('');
    this.qui.set(prenom);
    this.quiId.set(id);
  }
  /** Le curseur va au prochain champ vide. */
  protected suivant(): void {
    (this.qui().trim() || this.quiId() ? this.champQuoi() : this.champQui())?.nativeElement.focus();
  }

  protected poser(c: Creneau): void {
    this.tout.set(false);
    this.part.set(c);
  }
  protected avancer(minute: number, sens: -1 | 1): number {
    return cran(this.ligne().debut, minute, pasDe(this.ligne().sequence.duree), sens);
  }
  protected debut(vers: number): void {
    this.poser(changerDebut(this.creneau(), this.ligne().sequence.duree, vers));
  }
  protected fin(vers: number): void {
    this.poser(changerFin(this.creneau(), this.ligne().sequence.duree, vers));
  }

  protected ajouter(): void {
    const { sequence } = this.ligne(), placee = this.placee(), nom = this.nom().trim(), { debut, fin } = this.creneau(), consigneId = nouvelId();
    if (this.envoi.enRoute()) return;
    if (!placee && !nom) return this.bloquer('Écris d’abord le nom de la régie.', this.champRegie());
    if (!placee && !this.personne() && !this.qui().trim()) return this.bloquer(`Choisis qui tient ${this.connue()?.nom ?? majuscule(nom)}.`, this.champQui());
    const quoi = { sequenceId: sequence.id, consigneId, texte: this.champQuoi().nativeElement.value, debut, fin: this.tout() ? null : fin };
    const montrer = () => {
      const regie = placee ?? this.store.evenement()!.regies.find((r) => pareil(r.nom, nom));
      if (regie) this.ici.consigneChoisie({ sequenceId: sequence.id, regieId: regie.id, consigneId });
      else this.ici.fenetreFermee();
    };
    if (placee) this.envoi.envoyer({ type: 'ajouterConsigne', regieId: placee.id, ...quoi }, montrer);
    else this.envoi.envoyer({ type: 'placerRegie', nom, personneId: this.personne()?.id ?? nouvelId(), prenom: this.qui().trim(), ...quoi }, montrer);
  }
  private bloquer(message: string, champ?: ElementRef<HTMLInputElement>): void {
    this.envoi.refus.set(message);
    champ?.nativeElement.focus();
  }
}
