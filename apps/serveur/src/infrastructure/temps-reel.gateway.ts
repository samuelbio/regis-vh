import { Inject, Logger } from '@nestjs/common';
import { ConnectedSocket, MessageBody, SubscribeMessage, WebSocketGateway, WebSocketServer, type OnGatewayDisconnect } from '@nestjs/websockets';
import type { Server, Socket } from 'socket.io';
import { ErreurMetier, lireCommande, MAITRE, vuPar, type Acteur, type Evenement } from '@eventflow/domaine';
import { CasUsage } from '../application/cas-usage';
import { HORLOGE, type Horloge } from '../application/ports';
import { memeOrigine, vientDeCetOrdinateur } from './provenance';

interface Session {
  evenementId?: string;
  acteur?: Acteur;
  cle?: string;
}
type Client = Socket<any, any, any, Session>;
type Contenu = { evenement?: Evenement; acteur?: Acteur; version?: number };
type Reponse = ({ ok: true; maintenant: number } & Contenu) | { ok: false; message: string };

@WebSocketGateway({ allowRequest: (req: any, suite: (e: string | null, ok: boolean) => void) => suite(null, memeOrigine(req)), pingInterval: 5_000, pingTimeout: 5_000 })
export class TempsReelGateway implements OnGatewayDisconnect {
  @WebSocketServer() private readonly serveur!: Server<any, any, any, Session>;
  private readonly journal = new Logger('TempsReel');

  constructor(
    @Inject(CasUsage) private readonly cas: CasUsage,
    @Inject(HORLOGE) private readonly horloge: Horloge,
  ) {}

  @SubscribeMessage('heure')
  heure(): number {
    return this.horloge.maintenant();
  }

  @SubscribeMessage('observer')
  observer(@ConnectedSocket() client: Client, @MessageBody() demande: { id?: unknown; cle?: unknown }): Reponse {
    return this.repondre(() => {
      const id = String(demande?.id ?? ''), cle = String(demande?.cle ?? '');
      const acteur = cle ? this.cas.acteurParCle(id, cle) : vientDeCetOrdinateur(client.request) ? MAITRE : this.cas.acteurParCle(id, '');
      let evenement = this.cas.lire(id);
      const nouveau = acteur.type === 'personne' && evenement.personnes.find((p) => p.id === acteur.personneId)?.invitation !== 'acceptee';
      if (nouveau) evenement = this.cas.executer(id, { type: 'accepterInvitation', personneId: acteur.personneId }, acteur);
      this.quitter(client);
      Object.assign(client.data, { evenementId: id, acteur, cle });
      void client.join(id);
      if (nouveau) this.diffuser(evenement);
      this.diffuserPresence(id);
      return { evenement: vuPar(evenement, acteur), acteur };
    });
  }

  @SubscribeMessage('commande')
  commande(@ConnectedSocket() client: Client, @MessageBody() brut: unknown): Reponse {
    return this.repondre(() => {
      const { evenementId, acteur } = client.data;
      if (!evenementId || !acteur) throw new ErreurMetier('Connexion pas encore prête, réessaie.');
      const evenement = this.cas.executer(evenementId, lireCommande(brut), acteur);
      this.diffuser(evenement);
      return { version: evenement.version };
    });
  }

  @SubscribeMessage('quitter')
  quitter(@ConnectedSocket() client: Client): void {
    const id = client.data.evenementId;
    if (!id) return;
    void client.leave(id);
    client.data.evenementId = undefined;
    client.data.acteur = undefined;
    this.diffuserPresence(id);
  }

  handleDisconnect(client: Client): void {
    if (client.data.evenementId) this.diffuserPresence(client.data.evenementId);
  }

  diffuser(e: Evenement): void {
    for (const s of this.clients(e.id)) {
      const a = s.data.acteur!;
      // Retirée de l'équipe, ou code renouvelé : l'ancien accès se ferme tout de suite.
      if (a.type === 'personne' && !e.personnes.some((p) => p.id === a.personneId && p.cle === s.data.cle)) {
        s.emit('exclu');
        this.quitter(s);
      } else s.emit('evenement', { evenement: vuPar(e, a), maintenant: this.horloge.maintenant() });
    }
  }

  private diffuserPresence(id: string): void {
    const clients = this.clients(id);
    const personnes = [...new Set(clients.flatMap((c) => (c.data.acteur?.type === 'personne' ? [c.data.acteur.personneId] : [])))];
    this.serveur.to(id).emit('presence', { personnes, postes: clients.length });
  }

  private clients(id: string): Client[] {
    const salle = this.serveur.sockets.adapter.rooms.get(id) ?? new Set<string>();
    return [...salle].flatMap((s) => { const c = this.serveur.sockets.sockets.get(s) as Client | undefined; return c?.connected && c.data.acteur ? [c] : []; });
  }

  private repondre(f: () => Contenu): Reponse {
    try {
      return { ok: true, maintenant: this.horloge.maintenant(), ...f() };
    } catch (e) {
      if (e instanceof ErreurMetier) return { ok: false, message: e.message };
      this.journal.error(e);
      return { ok: false, message: 'Une erreur s’est produite sur le serveur.' };
    }
  }
}
