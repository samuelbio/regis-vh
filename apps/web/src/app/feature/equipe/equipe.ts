import { afterNextRender, Component, computed, ElementRef, inject, Injector, signal, viewChild } from '@angular/core';
import { injectDispatch } from '@ngrx/signals/events';
import { codeEnTexte, etatEquipe, type Evenement, type Id, type Personne } from '@eventflow/domaine';
import { evenementEvents } from '../../core/evenement/evenement.events';
import { EvenementStore } from '../../core/evenement/evenement.store';
import { nouvelId } from '../../core/identifiants';
import { equipeEvents } from './equipe.events';
import { EquipeStore } from './equipe.store';
import { FichePersonne } from './fiche-personne';
import { RegiesDeLEvenement } from './regies-de-l-evenement';
import { etatDuCode, rolesEnTexte } from './textes';

/** Qui fait quoi, et le code de chacun. */
@Component({
  selector: 'ef-equipe',
  imports: [FichePersonne, RegiesDeLEvenement],
  template: `
    @if (!store.peutPreparer()) {
      <main class="ef"><p class="ef-avis">Seules les personnes qui organisent peuvent gérer l’équipe.</p></main>
    } @else if (store.evenement(); as e) {
      <main class="ef">
        <div class="tete">
          <h2 class="titre">{{ resume() }}</h2>
          <button type="button" class="ef-btn ef-btn--principal" (click)="ajouter()">+ Ajouter une personne</button>
        </div>
        @if (etat().alertes.length) { <p class="ef-avis" role="status">{{ etat().alertes.join(' ') }}</p> }
        <div class="colonnes" aria-hidden="true"><span>Personne</span><span>Rôles</span><span>Code</span></div>
        <ul>
          @for (l of lignes(); track l.id) {
            <li>
              <button type="button" class="ef-personne" [attr.aria-pressed]="l.id === choisie()?.id" (click)="choisir(l.id)">
                <b>{{ l.prenom }}</b>
                <span>{{ l.roles }}</span>
                <span class="code"><strong>{{ l.code }}</strong><small [class.present]="l.entre">{{ l.etat }}</small></span>
              </button>
            </li>
          }
        </ul>
        <ef-regies-de-l-evenement [evenement]="e" />
      </main>
      @if (choisie(); as p) {
        <aside class="ef" #fiche [attr.aria-label]="'Fiche de ' + (p.prenom || 'la nouvelle personne')">
          <ef-fiche-personne [evenement]="e" [personne]="p" (retiree)="choix.set('')" />
        </aside>
      }
    }
  `,
  styles: `
    :host { flex: 1; display: flex; flex-wrap: wrap; }
    main { flex: 999 1 520px; min-width: 0; padding: 20px; }
    aside { flex: 1 1 400px; min-width: 0; padding: 20px; background: var(--surface); border-left: 1px solid var(--puits); }
    .tete { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 12px; }
    .colonnes { display: grid; grid-template-columns: minmax(0, 1.1fr) minmax(0, 1.8fr) 132px; gap: 16px; padding: 14px 16px 6px; font-size: 14px; font-weight: 600; color: var(--texte-doux); }
    ul { display: grid; gap: 4px; }
    .ef-personne { overflow-wrap: anywhere; }
    .code { display: grid; }
    strong { font-size: 17px; line-height: 22px; font-weight: 600; letter-spacing: .5px; white-space: nowrap; }
    .present { color: var(--go-texte); }
    @media (max-width: 960px) { aside { border-left: 0; border-top: 1px solid var(--puits); } }
    @media (max-width: 600px) {
      main, aside { padding: 16px; }
      .ef-avis { margin-bottom: 12px; }
      .colonnes { display: none; }
      .ef-personne { grid-template-columns: minmax(0, 1fr) auto; gap: 0 12px; padding: 10px 14px; }
      .code { grid-column: 2; grid-row: 1 / 3; }
    }
  `,
})
export class Equipe {
  protected readonly store = inject(EvenementStore);
  private readonly dispatch = injectDispatch(evenementEvents);
  private readonly injecteur = inject(Injector);
  private readonly fiche = viewChild<ElementRef<HTMLElement>>('fiche');
  protected readonly choix = signal<Id>('');

  constructor() {
    // Le store doit exister avant le premier événement.
    inject(EquipeStore);
    injectDispatch(equipeEvents).affiche();
  }

  protected readonly etat = computed(() => etatEquipe(this.store.evenement()!));
  protected readonly resume = computed(() => {
    const { personnes, regies, regiesTenues: n } = this.etat();
    return `${personnes} personne${personnes > 1 ? 's' : ''}, ${n} régie${n > 1 ? 's' : ''} tenue${n > 1 ? 's' : ''} sur ${regies}`;
  });
  protected readonly choisie = computed<Personne | undefined>(() => {
    const personnes = this.store.evenement()?.personnes ?? [], id = this.choix();
    // La personne qu'on vient d'ajouter n'est pas encore revenue de la base : on attend plutôt que d'en montrer une autre.
    return id ? (personnes.find((p) => p.id === id) ?? (this.ajoutee === id ? undefined : personnes[0])) : personnes[0];
  });
  protected readonly lignes = computed(() => {
    const e = this.store.evenement() as Evenement;
    return e.personnes.map((p) => {
      const { texte, entre } = etatDuCode(p, this.store.presents());
      return { id: p.id, prenom: p.prenom || 'Sans prénom', roles: rolesEnTexte(e, p), code: codeEnTexte(p.cle), etat: texte, entre };
    });
  });

  private ajoutee: Id = '';

  protected choisir(id: Id): void {
    this.ajoutee = '';
    this.choix.set(id);
    // Sur téléphone, la fiche est sous la liste.
    afterNextRender(() => {
      if (matchMedia('(max-width: 960px)').matches) this.fiche()?.nativeElement.scrollIntoView({ block: 'start' });
    }, { injector: this.injecteur });
  }
  protected ajouter(): void {
    const personneId = nouvelId();
    this.dispatch.commandeDemandee({ type: 'ajouterPersonne', personneId });
    this.ajoutee = personneId;
    this.choix.set(personneId);
  }
}
