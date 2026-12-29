import { io, type Socket } from 'socket.io-client';
import { ErreurMetier, type Acces, type Acteur, type ChangementsEvenement, type Evenement, type Id, type NouvelEvenement } from '@eventflow/domaine';
import type { Ecouteur, PasserelleEvenements, Session } from '../evenement.passerelle';
import { accesGardes } from './acces-gardes';

type Reponse = { ok: true; maintenant: number; evenement?: Evenement; acteur?: Acteur; version?: number } | { ok: false; message: string };

/** Le serveur NestJS de cet ordinateur ou du réseau local. Aucun besoin d'internet. */
export class ServeurLocalPasserelle implements PasserelleEvenements {
  readonly mode = 'serveur';

  lister = () => this.http<Evenement[]>('GET', 'evenements');
  creer = (n: Omit<NouvelEvenement, 'id'>) => this.http<Evenement>('POST', 'evenements', n);
  creerExemple = (createur?: string) => this.http<Evenement>('POST', 'evenements/exemple', { createur });
  modifier = (id: Id, c: ChangementsEvenement) => this.http<Evenement>('PATCH', `evenements/${encodeURIComponent(id)}`, c);
  supprimer = async (id: Id) => void (await this.http('DELETE', `evenements/${encodeURIComponent(id)}`));

  rejoindre = async (code: string) => accesGardes.garder(await this.http<Acces>('POST', 'rejoindre', { code }));
  mesAcces = async () => accesGardes.lire();
  oublierAcces = async (id: Id) => accesGardes.oublier(id);

  async adresses(): Promise<string[]> {
    // Ouvert depuis une adresse du réseau : c'est déjà la bonne.
    if (!['localhost', '127.0.0.1'].includes(location.hostname)) return [location.origin];
    const liste = await this.http<string[]>('GET', 'reseau').catch(() => []);
    return liste.length ? liste : [location.origin];
  }

  observer(id: Id, cle: string | undefined, ecouteur: Ecouteur): Session {
    const socket: Socket = io({ transports: ['websocket'], reconnectionDelay: 500, reconnectionDelayMax: 2_000, timeout: 4_000 });
    let acteur: Acteur | undefined, refuse = false;

    const recaler = async () => {
      // Aller-retour : on suppose que la réponse a mis la moitié du temps.
      const depart = Date.now();
      const heure: number = await socket.timeout(3_000).emitWithAck('heure').catch(() => 0);
      if (heure) ecouteur.decalage(Math.round(heure - (depart + Date.now()) / 2));
    };

    ecouteur.connexion('connexion');
    socket.on('connect', async () => {
      const r: Reponse | null = await socket.timeout(4_000).emitWithAck('observer', { id, cle }).catch(() => null);
      if (!r) return void socket.disconnect().connect();
      if (!r.ok) {
        refuse = true;
        ecouteur.refus(r.message);
        return void socket.disconnect();
      }
      acteur = r.acteur!;
      ecouteur.decalage(r.maintenant - Date.now());
      ecouteur.recu(r.evenement!, acteur);
      ecouteur.connexion('en-ligne');
      void recaler();
    });
    socket.on('evenement', (m: { evenement: Evenement }) => acteur && ecouteur.recu(m.evenement, acteur));
    socket.on('presence', (m: { personnes: Id[]; postes: number }) => ecouteur.presence(m.personnes, m.postes));
    socket.on('exclu', () => {
      refuse = true;
      ecouteur.refus('Ton code a changé, ou tu ne fais plus partie de l’équipe. Demande un nouveau code à la personne qui organise.');
      socket.disconnect();
    });
    const perdu = () => !refuse && ecouteur.connexion('hors-ligne');
    socket.on('connect_error', perdu);
    socket.on('disconnect', (raison) => {
      perdu();
      if (raison === 'io server disconnect' && !refuse) socket.connect();
    });
    // Un téléphone qui sort de veille se reconnecte sans attendre.
    const reveil = () => { if (document.visibilityState === 'visible' && !refuse) { if (socket.connected) void recaler(); else socket.connect(); } };
    document.addEventListener('visibilitychange', reveil);

    return {
      executer: async (commande) => {
        if (!socket.connected) throw new ErreurMetier('Connexion perdue : rien n’a été envoyé.');
        const r: Reponse = await socket.timeout(4_000).emitWithAck('commande', commande).catch(() => ({ ok: false, message: 'Le serveur ne répond pas. Vérifie l’écran avant de recommencer.' }));
        if (!r.ok) throw new ErreurMetier(r.message);
        return r.version ?? 0;
      },
      fermer: () => {
        document.removeEventListener('visibilitychange', reveil);
        socket.removeAllListeners();
        socket.disconnect();
      },
    };
  }

  private async http<T>(methode: string, chemin: string, corps?: unknown): Promise<T> {
    const r = await fetch(`/api/${chemin}`, { method: methode, headers: corps ? { 'content-type': 'application/json' } : {}, body: corps ? JSON.stringify(corps) : undefined }).catch(() => null);
    if (!r) throw new ErreurMetier('Le serveur ne répond pas. Vérifie qu’il est bien lancé.');
    const contenu = await r.json().catch(() => ({}));
    if (!r.ok) throw new ErreurMetier(typeof contenu.message === 'string' ? contenu.message : 'Le serveur a refusé la demande.');
    return contenu;
  }
}
