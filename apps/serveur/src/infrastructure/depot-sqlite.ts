import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { relire, type Evenement, type Id } from '@eventflow/domaine';
import type { DepotEvenements } from '../application/ports';

/**
 * Un événement est un tout cohérent : il est rangé d'un bloc, en JSON.
 * SQLite est celui fourni avec Node : rien à compiler à l'installation.
 */
export class DepotSqlite implements DepotEvenements {
  private readonly db: DatabaseSync;

  constructor(fichier: string) {
    if (fichier !== ':memory:') mkdirSync(dirname(fichier), { recursive: true });
    this.db = new DatabaseSync(fichier);
    // WAL + FULL : une coupure de courant ne perd pas le dernier GO.
    this.db.exec(`
      PRAGMA journal_mode = WAL;
      PRAGMA synchronous = FULL;
      CREATE TABLE IF NOT EXISTS evenements (id TEXT PRIMARY KEY, version INTEGER NOT NULL, modifie_le TEXT NOT NULL, contenu TEXT NOT NULL) STRICT;
    `);
  }

  lister(): Evenement[] {
    return this.db.prepare('SELECT contenu FROM evenements ORDER BY rowid').all().map((l) => relire(JSON.parse(l['contenu'] as string)));
  }

  lire(id: Id): Evenement | undefined {
    const l = this.db.prepare('SELECT contenu FROM evenements WHERE id = ?').get(id);
    return l && relire(JSON.parse(l['contenu'] as string));
  }

  enregistrer(e: Evenement): void {
    this.db
      .prepare('INSERT INTO evenements (id, version, modifie_le, contenu) VALUES (?, ?, ?, ?) ON CONFLICT (id) DO UPDATE SET version = excluded.version, modifie_le = excluded.modifie_le, contenu = excluded.contenu')
      .run(e.id, e.version, new Date().toISOString(), JSON.stringify(e));
  }

  supprimer(id: Id): void {
    this.db.prepare('DELETE FROM evenements WHERE id = ?').run(id);
  }
}
