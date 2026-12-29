import { nouveauCode } from '@eventflow/domaine';

const octets = (n: number) => crypto.getRandomValues(new Uint8Array(n));

/** Identifiant de 128 bits. `crypto.randomUUID` n'existe pas en http sur le réseau local, `getRandomValues` si. */
export const nouvelId = (): string => btoa(String.fromCharCode(...octets(16))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

/** Le code personnel d'une personne. */
export const nouvelleCle = (): string => nouveauCode(octets);

export const CODE_INVALIDE = 'Un code compte 8 lettres et chiffres, comme K7PM-4XQ2.';
export const CODE_PERIME = 'Ce code n’est plus valable. Demande-en un nouveau à la personne qui organise.';
export const codeInconnu = (code: string) => `Le code ${code} n’ouvre aucun événement. Vérifie-le, ou demande-en un nouveau.`;
