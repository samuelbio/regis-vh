import type { IncomingMessage } from 'node:http';

const LOCAUX = new Set(['localhost', '127.0.0.1', '[::1]']);
const nomDHote = (hote: string | undefined) => { try { return new URL(`http://${hote}`).hostname; } catch { return ''; } };

/** L'appel vient-il de cet ordinateur ? On vérifie l'adresse ET le nom demandé, pour qu'un site malveillant ne puisse pas se faire passer pour lui. */
export const vientDeCetOrdinateur = (req: IncomingMessage): boolean =>
  /^(::1|(::ffff:)?127\.)/.test(req.socket.remoteAddress ?? '') && LOCAUX.has(nomDHote(req.headers.host));

/** Refuse les pages d'autres sites. Sans en-tête Origin, ce n'est pas un navigateur sur un autre site. */
export const memeOrigine = (req: IncomingMessage): boolean => {
  const origine = req.headers.origin;
  if (!origine) return true;
  try { return new URL(origine).hostname === nomDHote(req.headers.host); } catch { return false; }
};
