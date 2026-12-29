import { regiesTenues } from './droits';
import type { Evenement, Id } from './modele';

/** Sans 0, O, 1, I ni L : on les confond en recopiant un SMS ou en dictant au casque. */
const ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
const LONGUEUR = 8;

/** Le code personnel qui ouvre l'événement. 31 puissance 8 possibilités : on ne le devine pas. */
export function nouveauCode(aleatoire: (octets: number) => Uint8Array): string {
  let code = '';
  // Au-delà de 248, garder l'octet favoriserait les premières lettres.
  while (code.length < LONGUEUR) for (const o of aleatoire(16)) if (o < 248 && code.length < LONGUEUR) code += ALPHABET[o % 31];
  return code;
}

const estUnCode = (t: string) => t.length === LONGUEUR && [...t].every((c) => ALPHABET.includes(c));

/** Comprend « k7pm 4xq2 », « K7PM-4XQ2 », ou le message entier collé d'un coup. */
export function lireCode(texte: string): string | undefined {
  const net = (t: string) => t.toUpperCase().replace(/[^A-Z0-9]/g, '');
  const reperes = (motif: RegExp) => texte.match(motif) ?? [];
  // Un code écrit avec son tiret passe avant un mot du message qui en aurait la forme, comme « Vacances ».
  return [texte, ...reperes(/\b[A-Za-z0-9]{4}-[A-Za-z0-9]{4}\b/g), ...reperes(/\b[A-Za-z0-9]{4} ?[A-Za-z0-9]{4}\b/g)].map(net).find(estUnCode);
}

/** K7PM4XQ2 → K7PM-4XQ2 */
export const codeEnTexte = (code: string) => (estUnCode(code) ? `${code.slice(0, 4)}-${code.slice(4)}` : code);

/** Ce qu'on montre à quelqu'un qui vient d'entrer son code, et qu'on garde sur son appareil. */
export interface Acces {
  id: Id;
  cle: string;
  nom: string;
  date: string;
  prenom: string;
  /** Noms des régies qu'il tient. */
  regies: string[];
}

export function accesAvec(e: Evenement, code: string): Acces | undefined {
  const p = code ? e.personnes.find((x) => x.cle === code) : undefined;
  return p && { id: e.id, cle: p.cle, nom: e.nom, date: e.date, prenom: p.prenom, regies: regiesTenues(e, p.id).map((r) => r.nom) };
}

/** Le message à coller dans un SMS ou WhatsApp. Le lien contient le code : rien à recopier. */
export const messageDInvitation = (nomEvenement: string, prenom: string, code: string, adresse: string) =>
  `Bonjour ${prenom}, voici ton code pour « ${nomEvenement} » : ${codeEnTexte(code)}\n${adresse}/rejoindre?code=${code}`;
