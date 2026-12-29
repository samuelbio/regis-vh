import { Component, inject, input, linkedSignal, type OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';
import { injectDispatch } from '@ngrx/signals/events';
import { codeEnTexte, dateEnTexte, lireCode } from '@eventflow/domaine';
import { rejoindreEvents } from './rejoindre.events';
import { RejoindreStore } from './rejoindre.store';

const AIDE = 'Le code compte 8 lettres et chiffres. Il ne contient ni O, ni zéro, ni I, ni L, ni 1.';

/** On entre dans un événement avec le code reçu. Le lien du message arrive ici, code compris. */
@Component({
  selector: 'ef-rejoindre',
  imports: [RouterLink],
  template: `
    <main class="ef">
      <a routerLink="/" class="marque">EventFlow Pro</a>
      @if (store.trouve(); as a) {
        <h1>Bonjour {{ a.prenom || '' }}</h1>
        <p class="intro">Voici l’événement qui t’attend.</p>
        <section class="carte">
          <h2>{{ a.nom }}</h2>
          <p class="doux">{{ date(a.date) }}</p>
          <p class="etiquette">{{ a.regies.length ? 'Tu tiens' : 'Tu suis le déroulé' }}</p>
          @if (a.regies.length) { <p class="regies">{{ a.regies.join(', ') }}</p> }
        </section>
        <div class="bas">
          <a class="ef-btn ef-btn--principal entrer" [routerLink]="['/r', a.id, a.cle]">Entrer dans l’événement</a>
          <button type="button" class="ef-btn" (click)="recommencer(a.id)">Ce n’est pas moi</button>
        </div>
      } @else {
        <h1>Entre ton code</h1>
        <form (submit)="$event.preventDefault(); dispatch.codeSoumis(champ.value)">
          <label for="code">Tu l’as reçu de la personne qui organise. Tu peux aussi coller tout le message.</label>
          <input #champ id="code" [value]="saisie()" (input)="ecrire(champ)" placeholder="K7PM-4XQ2" autocomplete="off" autocapitalize="characters" spellcheck="false" aria-describedby="code-aide" [attr.aria-invalid]="store.erreur() ? true : null">
          <p id="code-aide" class="aide" role="status">{{ store.erreur() || aide }}</p>
          <button type="submit" class="ef-btn ef-btn--principal continuer" [disabled]="store.occupe()">{{ store.occupe() ? 'Vérification…' : 'Continuer' }}</button>
        </form>
        @if (store.gardes().length) {
          <section class="bas">
            <h2 class="etiquette">Déjà ouvert sur cet appareil</h2>
            @for (a of store.gardes(); track a.id) {
              <a class="carte garde" [routerLink]="['/r', a.id, a.cle]"><span><b>{{ a.nom }}</b>{{ a.prenom }}@if (a.regies.length) {, {{ a.regies.join(', ') }}}</span><b>Reprendre</b></a>
            }
          </section>
        }
      }
    </main>
  `,
  styles: `
    main { display: flex; flex-direction: column; max-width: 440px; min-height: 100dvh; margin: 0 auto; padding: 24px 20px 28px; }
    .marque { align-self: start; font-size: 17px; line-height: 24px; font-weight: 600; text-decoration: none; }
    h1 { margin: 36px 0 8px; font-size: 32px; line-height: 40px; font-weight: 600; overflow-wrap: anywhere; }
    .intro, label { font-size: 17px; line-height: 25px; color: var(--texte-doux); }
    form { display: grid; }
    input { width: 100%; height: 84px; margin-top: 20px; padding: 0; border-radius: var(--rayon-carte); border: 2px solid var(--bordure-champ); background: var(--surface); color: var(--texte); text-align: center; font-size: clamp(30px, 10.5vw, 42px); font-weight: 600; letter-spacing: 3px; }
    input::placeholder { color: var(--texte-discret); opacity: .6; }
    input[aria-invalid] { border-color: var(--danger); }
    .aide { min-height: 48px; margin: 10px 0 12px; font-size: 16px; line-height: 24px; color: var(--texte-doux); }
    input[aria-invalid] + .aide { color: var(--danger); }
    .continuer { min-height: 64px; border-radius: var(--rayon-carte); font-size: 20px; }
    .carte { margin-top: 20px; padding: 18px 20px 20px; border-radius: var(--rayon-carte); border: 1px solid var(--bordure); background: var(--surface); overflow-wrap: anywhere; }
    .carte h2 { font-size: 26px; line-height: 32px; font-weight: 600; } .carte .doux { margin-top: 6px; font-size: 17px; }
    .carte .etiquette { margin-top: 16px; padding-top: 16px; border-top: 1px solid var(--trait); color: var(--selection-texte); }
    .etiquette { font-size: 15px; font-weight: 600; color: var(--texte-doux); }
    .regies { margin-top: 4px; font-size: 26px; line-height: 32px; font-weight: 600; }
    .bas { display: grid; gap: 12px; margin-top: auto; padding-top: 28px; }
    .bas .ef-btn { min-height: 52px; border-radius: var(--rayon-carte); font-size: 16px; } .bas .entrer { min-height: 72px; font-size: 20px; }
    .garde { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin: 0; padding: 14px 16px; text-decoration: none; color: var(--texte-doux); }
    .garde b { color: var(--texte); font-size: 16px; font-weight: 600; } .garde span b { display: block; font-size: 17px; line-height: 24px; }
  `,
})
export class Rejoindre implements OnInit {
  /** Vient du lien : /rejoindre?code=K7PM4XQ2 */
  readonly code = input<string>();
  protected readonly store = inject(RejoindreStore);
  protected readonly dispatch = injectDispatch(rejoindreEvents);
  protected readonly date = dateEnTexte;
  protected readonly aide = AIDE;
  protected readonly saisie = linkedSignal(() => enCode(this.code() ?? ''));

  ngOnInit(): void {
    this.dispatch.affiche();
    if (this.code()) this.dispatch.codeSoumis(this.code()!);
  }

  protected ecrire(champ: HTMLInputElement): void {
    champ.value = enCode(champ.value);
    this.saisie.set(champ.value);
    if (this.store.erreur()) this.dispatch.codeModifie();
  }
  protected recommencer(id: string): void {
    this.saisie.set('');
    this.dispatch.accesRefuse(id);
  }
}

/** Met le tiret pendant la frappe, et sort le code d'un message collé. */
function enCode(texte: string): string {
  const net = texte.toUpperCase().replace(/[^A-Z0-9]/g, ''), complet = lireCode(texte);
  if (complet) return codeEnTexte(complet);
  return net.length > 4 ? `${net.slice(0, 4)}-${net.slice(4, 8)}` : net;
}
