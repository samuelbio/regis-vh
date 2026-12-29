import 'reflect-metadata';
import { existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import type { NextFunction, Request, Response } from 'express';
import { AppModule } from './app.module';
import { ErreursMetierFilter } from './infrastructure/erreurs.filter';

const port = Number(process.env['PORT'] ?? 3000);
const pages = resolve(dirname(fileURLToPath(import.meta.url)), '../web/browser');

const app = await NestFactory.create<NestExpressApplication>(AppModule, { logger: ['error', 'warn'] });
app.useGlobalFilters(new ErreursMetierFilter());
app.use((_: Request, res: Response, suite: NextFunction) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  // Les liens personnels contiennent une clé : elle ne doit pas partir vers un autre site.
  res.setHeader('Referrer-Policy', 'no-referrer');
  suite();
});

if (existsSync(pages)) {
  app.useStaticAssets(pages, { index: false });
  app.use((req: Request, res: Response, suite: NextFunction) => {
    const page = req.method === 'GET' && !req.path.startsWith('/api') && !req.path.startsWith('/socket.io') && !/\.\w+$/.test(req.path);
    if (page) { res.setHeader('Cache-Control', 'no-cache'); res.sendFile(join(pages, 'index.html')); } else suite();
  });
}

try {
  await app.listen(port, '0.0.0.0');
  console.log(`\n  EventFlow Pro est prêt : http://localhost:${port}\n  Les téléphones se connectent avec le QR code de l’écran Équipe.\n`);
} catch (e) {
  if ((e as NodeJS.ErrnoException).code !== 'EADDRINUSE') throw e;
  console.error(`\n  Le port ${port} est déjà pris. Ferme l’autre fenêtre, ou lance : PORT=3001 npm start\n`);
  process.exit(1);
}
