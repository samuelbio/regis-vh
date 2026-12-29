import { randomBytes } from 'node:crypto';
import { resolve } from 'node:path';
import { Module } from '@nestjs/common';
import { CasUsage } from './application/cas-usage';
import { CLES, DEPOT, HORLOGE, type DepotEvenements, type GenerateurDeCles, type Horloge } from './application/ports';
import { nouveauCode } from '@eventflow/domaine';
import { AccesController } from './infrastructure/acces.controller';
import { ApiController } from './infrastructure/api.controller';
import { DepotSqlite } from './infrastructure/depot-sqlite';
import { TempsReelGateway } from './infrastructure/temps-reel.gateway';

/** Le seul endroit qui relie les ports à leurs adaptateurs. */
@Module({
  controllers: [AccesController, ApiController],
  providers: [
    { provide: DEPOT, useFactory: (): DepotEvenements => new DepotSqlite(process.env['EVENTFLOW_BASE'] ?? resolve('donnees/eventflow.db')) },
    { provide: HORLOGE, useValue: { maintenant: () => Date.now() } satisfies Horloge },
    { provide: CLES, useValue: { nouvelleCle: () => nouveauCode(randomBytes), nouvelId: () => randomBytes(9).toString('base64url') } satisfies GenerateurDeCles },
    { provide: CasUsage, useFactory: (d: DepotEvenements, h: Horloge, c: GenerateurDeCles) => new CasUsage(d, h, c), inject: [DEPOT, HORLOGE, CLES] },
    TempsReelGateway,
  ],
})
export class AppModule {}
