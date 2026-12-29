import { describe, expect, it } from 'vitest';
import { codeEnTexte, MAITRE, nouveauCode } from '@eventflow/domaine';
import { CasUsage } from './application/cas-usage';
import { DepotSqlite } from './infrastructure/depot-sqlite';
import { memeOrigine, vientDeCetOrdinateur } from './infrastructure/provenance';

const requete = (adresse: string, host: string, origin?: string) => ({ socket: { remoteAddress: adresse }, headers: { host, origin } }) as never;

describe('cas d’usage avec SQLite', () => {
  it('garde l’événement après chaque commande', () => {
    let n = 0, maintenant = 1_000_000;
    const depot = new DepotSqlite(':memory:');
    const cas = new CasUsage(depot, { maintenant: () => maintenant }, { nouvelleCle: () => nouveauCode((k) => new Uint8Array(k).fill(++n)), nouvelId: () => `id-${++n}` });
    const { id, personnes } = cas.creerExemple('Joël');
    cas.executer(id, { type: 'ouvrirDirect', repetition: true }, MAITRE);
    cas.executer(id, { type: 'go', attendu: 's1' }, MAITRE);
    maintenant += 5_000;
    // Un redémarrage relit la base : le show reprend où il en était.
    expect(new CasUsage(depot, { maintenant: () => maintenant }, { nouvelleCle: () => '', nouvelId: () => '' }).lire(id).direct?.enCours?.sequenceId).toBe('s1');
    expect(cas.acteurParCle(id, personnes[1].cle)).toEqual({ type: 'personne', personneId: personnes[1].id });
    expect(cas.rejoindre(` ${codeEnTexte(personnes[1].cle).toLowerCase()} `)).toMatchObject({ id, cle: personnes[1].cle, nom: 'Concert Milo (exemple)', prenom: 'Karim', regies: ['Son'] });
    expect(() => cas.rejoindre('ZZZZ-ZZZZ')).toThrow('ZZZZ-ZZZZ');
    expect(() => cas.rejoindre('')).toThrow('8 lettres');
    expect(() => cas.acteurParCle(id, 'fausse')).toThrow();
    expect(() => cas.acteurParCle(id, '')).toThrow();
  });
});

describe('provenance', () => {
  it('ne reconnaît comme maître que cet ordinateur', () => {
    expect(vientDeCetOrdinateur(requete('::ffff:127.0.0.1', 'localhost:3000'))).toBe(true);
    expect(vientDeCetOrdinateur(requete('192.168.1.20', 'localhost:3000'))).toBe(false);
    expect(vientDeCetOrdinateur(requete('127.0.0.1', 'pirate.exemple'))).toBe(false);
    expect(memeOrigine(requete('127.0.0.1', 'localhost:3000', 'https://pirate.exemple'))).toBe(false);
    expect(memeOrigine(requete('127.0.0.1', 'localhost:3000', 'http://localhost:4200'))).toBe(true);
  });
});
