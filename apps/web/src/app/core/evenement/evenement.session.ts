import { inject, Service } from '@angular/core';
import { ErreurMetier, type Commande, type Evenement, type Id } from '@eventflow/domaine';
import { Observable } from 'rxjs';
import { sessionEvents } from './evenement.events';
import { PASSERELLE, type Session } from './evenement.passerelle';

type SessionEvent = ReturnType<(typeof sessionEvents)[keyof typeof sessionEvents]>;

/** Traduit la passerelle en événements : c'est la frontière entre le réseau et le store. */
@Service()
export class EvenementSession {
  private readonly passerelle = inject(PASSERELLE);
  private session: Session | null = null;

  /** Se désabonner ferme la session. */
  ouvrir(id: Id, cle?: string): Observable<SessionEvent> {
    return new Observable((flux) => {
      const session = this.passerelle.observer(id, cle, {
        recu: (evenement, acteur) => flux.next(sessionEvents.evenementRecu({ evenement, acteur })),
        decalage: (ms) => flux.next(sessionEvents.decalageMesure(ms)),
        presence: (presents, postes) => flux.next(sessionEvents.presenceRecue({ presents, postes })),
        connexion: (etat) => flux.next(sessionEvents.connexionChangee(etat)),
        refus: (message) => flux.next(sessionEvents.accesRefuse(message)),
      });
      this.session = session;
      return () => {
        session.fermer();
        if (this.session === session) this.session = null;
      };
    });
  }

  /** Ne lève jamais : un refus est un événement comme un autre. */
  async executer(commande: Commande, avant: Evenement | null = null): Promise<SessionEvent> {
    try {
      if (!this.session) throw new ErreurMetier('Aucun événement n’est ouvert.');
      return sessionEvents.commandeAcceptee({ commande, avant, version: await this.session.executer(commande) });
    } catch (e) {
      if (!(e instanceof ErreurMetier)) console.error(e);
      return sessionEvents.commandeRefusee({ commande, message: e instanceof ErreurMetier ? e.message : 'Une erreur inattendue s’est produite.' });
    }
  }
}
