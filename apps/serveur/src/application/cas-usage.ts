import { accesAvec, codeEnTexte, creerEvenement, ErreurMetier, executer, exempleConcert, lireCode, type Acces, type Acteur, type Commande, type Evenement, type Id, type NouvelEvenement } from '@eventflow/domaine';
import type { DepotEvenements, GenerateurDeCles, Horloge } from './ports';

/** Les cas d'usage du serveur. Classe ordinaire : aucune trace de NestJS, donc testable sans rien démarrer. */
export class CasUsage {
  constructor(
    private readonly depot: DepotEvenements,
    private readonly horloge: Horloge,
    private readonly cles: GenerateurDeCles,
  ) {}

  lister(): Evenement[] {
    return this.depot.lister();
  }

  lire(id: Id): Evenement {
    const e = this.depot.lire(id);
    if (!e) throw new ErreurMetier('Cet événement n’existe plus.');
    return e;
  }

  creer(n: Omit<NouvelEvenement, 'id'>): Evenement {
    return this.garder(creerEvenement({ ...n, id: this.nouvelId() }, this.contexte()));
  }

  creerExemple(createur?: string): Evenement {
    return this.garder(exempleConcert(this.nouvelId(), this.contexte(), createur));
  }

  supprimer(id: Id): void {
    this.depot.supprimer(id);
  }

  /** Lecture, décision et écriture sans rendre la main : deux GO simultanés passent l'un après l'autre. */
  executer(id: Id, commande: Commande, acteur: Acteur): Evenement {
    const avant = this.lire(id);
    const apres = executer(avant, commande, acteur, this.contexte());
    return apres === avant ? avant : this.garder(apres);
  }

  acteurParCle(id: Id, cle: string): Acteur {
    const p = cle ? this.depot.lire(id)?.personnes.find((x) => x.cle === cle) : undefined;
    if (!p) throw new ErreurMetier('Ce code n’est plus valable. Demande-en un nouveau à la personne qui organise.');
    return { type: 'personne', personneId: p.id };
  }

  /** Retrouve l'événement et la personne à partir du seul code. */
  rejoindre(saisie: string): Acces {
    const code = lireCode(saisie);
    for (const e of code ? this.depot.lister() : []) {
      const acces = accesAvec(e, code!);
      if (acces) return acces;
    }
    throw new ErreurMetier(code ? `Le code ${codeEnTexte(code)} n’ouvre aucun événement. Vérifie-le, ou demande-en un nouveau.` : 'Un code compte 8 lettres et chiffres, comme K7PM-4XQ2.');
  }

  private garder(e: Evenement): Evenement {
    this.depot.enregistrer(e);
    return e;
  }

  private contexte() {
    return { maintenant: this.horloge.maintenant(), nouvelleCle: () => this.cles.nouvelleCle() };
  }

  private nouvelId(): Id {
    return this.cles.nouvelId();
  }
}
