import { creerEvenement, ErreurMetier, executer, exempleConcert, MAITRE, vuPar, type Acteur, type Evenement, type Id, type NouvelEvenement } from '@eventflow/domaine';
import type { Ecouteur, PasserelleEvenements, Session } from '../application/ports';
import { nouvelleCle } from './cles';

const PREFIXE = 'eventflow.evenement.';

/** Tout reste dans ce navigateur. Les onglets se parlent entre eux : pratique pour une démo, pas pour un vrai show. */
export class AppareilPasserelle implements PasserelleEvenements {
  readonly mode = 'appareil';
  private readonly canal = new BroadcastChannel('eventflow');

  async lister(): Promise<Evenement[]> {
    return Object.keys(localStorage).filter((k) => k.startsWith(PREFIXE)).sort().map((k) => JSON.parse(localStorage.getItem(k)!));
  }
  creer = async (n: Omit<NouvelEvenement, 'id'>) => this.garder(creerEvenement({ ...n, id: this.id() }, this.contexte()));
  creerExemple = async (createur?: string) => this.garder(exempleConcert(this.id(), this.contexte(), createur));
  async supprimer(id: Id) {
    localStorage.removeItem(PREFIXE + id);
    this.canal.postMessage(id);
  }
  adresses = async () => [location.origin];

  observer(id: Id, cle: string | undefined, ecouteur: Ecouteur): Session {
    // Un canal par session : BroadcastChannel ne se parle pas à lui-même, mais parle aux autres canaux de l'onglet.
    const canal = new BroadcastChannel('eventflow');
    const acteur = (e: Evenement): Acteur | undefined => {
      if (!cle) return MAITRE;
      const p = e.personnes.find((x) => x.cle === cle);
      return p && { type: 'personne', personneId: p.id };
    };
    const montrer = () => {
      const e = this.lire(id), a = e && acteur(e);
      if (!e) return ecouteur.refus('Cet événement n’existe pas sur cet appareil.');
      if (!a) return ecouteur.refus('Ce lien n’est plus valable. Demande-en un nouveau à la personne qui organise.');
      ecouteur.recu(vuPar(e, a), a);
    };
    canal.onmessage = (m) => m.data === id && montrer();
    const session: Session = {
      executer: (commande) => {
        const agir = async () => {
          const e = this.lire(id), a = e && acteur(e);
          if (!e || !a) throw new ErreurMetier('Cet événement n’est plus accessible.');
          const apres = executer(e, commande, a, this.contexte());
          if (apres !== e) this.garder(apres);
          return apres.version;
        };
        return navigator.locks ? navigator.locks.request(`eventflow.${id}`, agir) : agir();
      },
      fermer: () => canal.close(),
    };
    queueMicrotask(() => {
      ecouteur.presence(null, 1);
      ecouteur.connexion('en-ligne');
      montrer();
      const e = this.lire(id), a = e && acteur(e);
      if (e && a?.type === 'personne' && e.personnes.find((p) => p.id === a.personneId)?.invitation !== 'acceptee') void session.executer({ type: 'accepterInvitation', personneId: a.personneId });
    });
    return session;
  }

  private lire(id: Id): Evenement | undefined {
    const t = localStorage.getItem(PREFIXE + id);
    return t ? JSON.parse(t) : undefined;
  }
  private garder(e: Evenement): Evenement {
    localStorage.setItem(PREFIXE + e.id, JSON.stringify(e));
    this.canal.postMessage(e.id);
    return e;
  }
  private id = () => nouvelleCle().slice(0, 12);
  private contexte = () => ({ maintenant: Date.now(), nouvelleCle });
}
