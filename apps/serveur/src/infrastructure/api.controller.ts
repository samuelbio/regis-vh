import { networkInterfaces } from 'node:os';
import { Body, Controller, Delete, ForbiddenException, Get, Inject, Param, Patch, Post, Req, type CanActivate, type ExecutionContext, UseGuards } from '@nestjs/common';
import type { Request } from 'express';
import { ErreurMetier, lireCommande, MAITRE, type NouvelEvenement } from '@eventflow/domaine';
import { CasUsage } from '../application/cas-usage';
import { TempsReelGateway } from './temps-reel.gateway';
import { memeOrigine, vientDeCetOrdinateur } from './provenance';

/** La liste des événements ne sort jamais de l'ordinateur qui les héberge. */
export class SeulementIci implements CanActivate {
  canActivate(ctx: ExecutionContext): boolean {
    const req = ctx.switchToHttp().getRequest<Request>();
    if (vientDeCetOrdinateur(req) && memeOrigine(req)) return true;
    throw new ForbiddenException('Ouvre le lien que tu as reçu, ou scanne ton QR code.');
  }
}

const texte = (v: unknown) => (typeof v === 'string' ? v.slice(0, 120) : undefined);

@Controller('api')
@UseGuards(new SeulementIci())
export class ApiController {
  constructor(
    @Inject(CasUsage) private readonly cas: CasUsage,
    @Inject(TempsReelGateway) private readonly tempsReel: TempsReelGateway,
  ) {}

  @Get('evenements')
  lister() {
    return this.cas.lister();
  }

  @Post('evenements')
  creer(@Body() b: Partial<Omit<NouvelEvenement, 'id'>>) {
    if (!Array.isArray(b?.regies) || b.regies.length > 50 || !b.regies.every((r) => typeof r === 'string')) throw new ErreurMetier('Demande incomprise.');
    return this.cas.creer({ nom: texte(b.nom) ?? '', type: texte(b.type) ?? 'Autre', date: texte(b.date), lieu: texte(b.lieu), debut: b.debut, createur: texte(b.createur), regies: b.regies.map((r) => r.slice(0, 40)) });
  }

  @Post('evenements/exemple')
  exemple(@Body() b: { createur?: string }) {
    return this.cas.creerExemple(texte(b?.createur));
  }

  /** La fiche se change depuis la liste, sans ouvrir l'événement. Ceux qui l'ont ouvert voient le changement. */
  @Patch('evenements/:id')
  modifier(@Param('id') id: string, @Body() b: object) {
    const evenement = this.cas.executer(id, lireCommande({ ...b, type: 'modifierEvenement' }), MAITRE);
    this.tempsReel.diffuser(evenement);
    return evenement;
  }

  @Delete('evenements/:id')
  supprimer(@Param('id') id: string) {
    this.cas.supprimer(id);
    return { ok: true };
  }

  /** Les adresses de cet ordinateur sur le réseau, pour fabriquer les liens des téléphones. */
  @Get('reseau')
  reseau(@Req() req: Request) {
    const port = req.socket.localPort;
    const adresses = Object.entries(networkInterfaces()).flatMap(([nom, liste]) => (liste ?? []).filter((a) => a.family === 'IPv4' && !a.internal).map((a) => ({ nom, url: `http://${a.address}:${port}` })));
    // Sur un Mac, en0 est le Wi-Fi ; les adresses 169.254 ne mènent nulle part.
    const rang = (a: { nom: string; url: string }) => (a.url.includes('//169.254.') ? 2 : /^(en|eth|wl)/.test(a.nom) ? 0 : 1);
    return adresses.sort((a, b) => rang(a) - rang(b) || a.nom.localeCompare(b.nom)).map((a) => a.url);
  }
}
