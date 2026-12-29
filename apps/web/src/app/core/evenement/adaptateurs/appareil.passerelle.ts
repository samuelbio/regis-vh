import { accesAvec, codeEnTexte, creerEvenement, ErreurMetier, executer, exempleConcert, lireCode, MAITRE, relire, vuPar, type Acteur, type ChangementsEvenement, type Commande, type Evenement, type Id, type NouvelEvenement } from '@eventflow/domaine';
import type { Ecouteur, PasserelleEvenements, Session } from '../evenement.passerelle';
import { accesGardes } from './acces-gardes';
import { CODE_INVALIDE, CODE_PERIME, codeInconnu, nouvelId, nouvelleCle } from './cles';

const PREFIXE = 'eventflow.evenement.';

/** Tout reste dans ce navigateur. Les onglets se parlent entre eux : pratique pour une démo, pas pour un vrai show. */
export class AppareilPasserelle implements PasserelleEvenements {
  readonly mode = 'appareil';
  private readonly canal = new BroadcastChannel('eventflow');

  async lister(): Promise<Evenement[]> {
    return Object.keys(localStorage).filter((k) => k.startsWith(PREFIXE)).sort().map((k) => relire(JSON.parse(localStorage.getItem(k)!)));
  }
  creer = async (n: Omit<NouvelEvenement, 'id'>) => this.garder(creerEvenement({ ...n, id: this.id() }, this.contexte()));
  creerExemple = async (createur?: string) => this.garder(exempleConcert(this.id(), this.contexte(), createur));
  modifier = (id: Id, c: ChangementsEvenement) => this.changer(id, { type: 'modifierEvenement', ...c }, () => MAITRE);
  async supprimer(id: Id) {
    localStorage.removeItem(PREFIXE + id);
    this.canal.postMessage(id);
  }
  async rejoindre(saisie: string) {
    const code = lireCode(saisie);
    if (!code) throw new ErreurMetier(CODE_INVALIDE);
    for (const e of await this.lister()) {
      const acces = accesAvec(e, code);
      if (acces) return accesGardes.garder(acces);
    }
    throw new ErreurMetier(codeInconnu(codeEnTexte(code)));
  }
  mesAcces = async () => accesGardes.lire();
  oublierAcces = async (id: Id) => accesGardes.oublier(id);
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
      if (!a) return ecouteur.refus(CODE_PERIME);
      ecouteur.recu(vuPar(e, a), a);
    };
    canal.onmessage = (m) => m.data === id && montrer();
    const session: Session = {
      executer: async (commande) => (await this.changer(id, commande, acteur)).version,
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

  /** Un seul onglet écrit à la fois. */
  private changer(id: Id, commande: Commande, acteur: (e: Evenement) => Acteur | undefined): Promise<Evenement> {
    const agir = async () => {
      const e = this.lire(id), a = e && acteur(e);
      if (!e || !a) throw new ErreurMetier('Cet événement n’est plus accessible.');
      const apres = executer(e, commande, a, this.contexte());
      return apres === e ? e : this.garder(apres);
    };
    return navigator.locks ? navigator.locks.request(`eventflow.${id}`, agir) : agir();
  }

  private lire(id: Id): Evenement | undefined {
    const t = localStorage.getItem(PREFIXE + id);
    return t ? relire(JSON.parse(t)) : undefined;
  }
  private garder(e: Evenement): Evenement {
    localStorage.setItem(PREFIXE + e.id, JSON.stringify(e));
    this.canal.postMessage(e.id);
    return e;
  }
  private id = () => nouvelId().slice(0, 12);
  private contexte = () => ({ maintenant: Date.now(), nouvelleCle });
}
