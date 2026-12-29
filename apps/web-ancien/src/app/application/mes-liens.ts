import { Injectable } from '@angular/core';

export interface MonLien { id: string; cle: string; nom: string }

/** Les liens ouverts sur ce téléphone, et le prénom de la personne : de petits confort, rien d'important. */
@Injectable({ providedIn: 'root' })
export class MesLiens {
  lire(): MonLien[] {
    try { return JSON.parse(localStorage.getItem('eventflow.liens') ?? '[]'); } catch { return []; }
  }
  garder(l: MonLien): void {
    this.ecrire([l, ...this.lire().filter((x) => x.id !== l.id)].slice(0, 20));
  }
  oublier(id: string): void {
    this.ecrire(this.lire().filter((x) => x.id !== id));
  }
  get prenom(): string { try { return localStorage.getItem('eventflow.prenom') ?? ''; } catch { return ''; } }
  set prenom(p: string) { try { localStorage.setItem('eventflow.prenom', p); } catch { /* navigation privée */ } }
  private ecrire(l: MonLien[]) { try { localStorage.setItem('eventflow.liens', JSON.stringify(l)); } catch { /* navigation privée */ } }
}
