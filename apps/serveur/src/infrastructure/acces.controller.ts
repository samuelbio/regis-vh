import { Body, Controller, ForbiddenException, HttpException, Inject, Post, Req } from '@nestjs/common';
import type { Request } from 'express';
import { CasUsage } from '../application/cas-usage';
import { memeOrigine } from './provenance';

const FENETRE = 60_000;
const ESSAIS = 10;

/** La seule porte ouverte à tous : échanger un code contre l'accès à son événement. */
@Controller('api')
export class AccesController {
  private readonly rates = new Map<string, { depuis: number; nombre: number }>();

  constructor(@Inject(CasUsage) private readonly cas: CasUsage) {}

  @Post('rejoindre')
  rejoindre(@Req() req: Request, @Body() b: { code?: unknown }) {
    if (!memeOrigine(req)) throw new ForbiddenException('Demande refusée.');
    const qui = req.socket.remoteAddress ?? '', maintenant = Date.now();
    for (const [k, r] of this.rates) if (maintenant - r.depuis > FENETRE) this.rates.delete(k);
    const rate = this.rates.get(qui) ?? { depuis: maintenant, nombre: 0 };
    if (rate.nombre >= ESSAIS) throw new HttpException('Trop d’essais. Attends une minute.', 429);
    try {
      return this.cas.rejoindre(typeof b?.code === 'string' ? b.code.slice(0, 500) : '');
    } catch (e) {
      this.rates.set(qui, { ...rate, nombre: rate.nombre + 1 });
      throw e;
    }
  }
}
