import { initializeApp } from 'firebase/app';
import { getAuth, signInAnonymously } from 'firebase/auth';
import { getDatabase, onDisconnect, onValue, push, ref, remove, runTransaction, serverTimestamp, set, get, type Database } from 'firebase/database';
import { creerEvenement, ErreurMetier, executer, exempleConcert, MAITRE, vuPar, type Acteur, type Evenement, type Id, type NouvelEvenement } from '@eventflow/domaine';
import type { Ecouteur, PasserelleEvenements, Session } from '../application/ports';
import { nouvelleCle } from './cles';

interface Fiche {
  proprietaire: string;
  version: number;
  /** L'événement en JSON : Firebase efface les listes vides, ce qui casserait le modèle. */
  contenu: string;
}

export interface AccesFirebase {
  db: Database;
  uid: Promise<string>;
}

/**
 * Firebase Realtime Database : les téléphones suivent de n'importe où, mais il faut internet.
 * Il n'y a pas de serveur à nous : les règles du show s'exécutent dans une transaction, sur l'appareil qui agit.
 */
export class FirebasePasserelle implements PasserelleEvenements {
  readonly mode = 'firebase';
  private readonly acces: AccesFirebase;
  private decalage = 0;

  constructor(configuration: Record<string, string>, acces?: AccesFirebase) {
    this.acces = acces ?? connecter(configuration);
    onValue(ref(this.acces.db, '.info/serverTimeOffset'), (s) => (this.decalage = s.val() ?? 0));
  }

  async lister(): Promise<Evenement[]> {
    const uid = await this.acces.uid;
    const ids = Object.keys((await get(ref(this.acces.db, `proprietaires/${uid}`))).val() ?? {});
    const fiches = await Promise.all(ids.map((id) => get(ref(this.acces.db, `evenements/${id}`))));
    return fiches.flatMap((f) => (f.exists() ? [JSON.parse((f.val() as Fiche).contenu)] : []));
  }
  creer = (n: Omit<NouvelEvenement, 'id'>) => this.garder(creerEvenement({ ...n, id: nouvelleCle() }, this.contexte()));
  creerExemple = (createur?: string) => this.garder(exempleConcert(nouvelleCle(), this.contexte(), createur));
  async supprimer(id: Id) {
    const uid = await this.acces.uid;
    await remove(ref(this.acces.db, `evenements/${id}`));
    await remove(ref(this.acces.db, `proprietaires/${uid}/${id}`));
  }
  adresses = async () => [location.origin];

  observer(id: Id, cle: string | undefined, ecouteur: Ecouteur): Session {
    const { db } = this.acces, fiche = ref(db, `evenements/${id}`), arrets: (() => void)[] = [];
    let ouvert = true, enLigne = false, uid = '', moi: Acteur | undefined, present = false;

    const acteur = (f: Fiche, e: Evenement): Acteur | undefined => {
      if (!cle) return f.proprietaire === uid ? MAITRE : undefined;
      const p = e.personnes.find((x) => x.cle === cle);
      return p && { type: 'personne', personneId: p.id };
    };
    const arreter = () => { ouvert = false; arrets.splice(0).forEach((f) => f()); };

    const session: Session = {
      executer: async (commande) => {
        if (!enLigne) throw new ErreurMetier('Connexion perdue : rien n’a été envoyé.');
        let erreur: unknown, version = 0;
        // Firebase rejoue la fonction si quelqu'un a écrit entre-temps : on n'enregistre jamais une décision prise sur un état dépassé.
        // Un refus, lui, se juge sur ce que cet appareil affiche.
        const r = await runTransaction(fiche, (f: Fiche | null) => {
          erreur = undefined;
          if (!f) return f;
          try {
            const e: Evenement = JSON.parse(f.contenu), a = acteur(f, e);
            if (!a) throw new ErreurMetier('Tu n’as plus accès à cet événement.');
            const apres = executer(e, commande, a, this.contexte());
            version = apres.version;
            return apres === e ? undefined : { ...f, version, contenu: JSON.stringify(apres) };
          } catch (x) {
            erreur = x;
            return undefined;
          }
        }, { applyLocally: false }).catch((x) => { throw new ErreurMetier(`Firebase a refusé la demande (${(x as { code?: string }).code ?? 'erreur inconnue'}).`); });
        if (erreur) throw erreur;
        if (!r.snapshot.exists()) throw new ErreurMetier('Cet événement n’existe plus.');
        return version;
      },
      fermer: arreter,
    };

    const signalerPresence = () => {
      if (!enLigne || !moi || present) return;
      present = true;
      const poste = push(ref(db, `presence/${id}`));
      void onDisconnect(poste).remove();
      void set(poste, { personneId: moi.type === 'personne' ? moi.personneId : '', depuis: serverTimestamp() });
      arrets.push(() => void remove(poste));
    };

    ecouteur.connexion('connexion');
    void this.acces.uid.then((u) => {
      if (!ouvert) return;
      uid = u;
      arrets.push(
        onValue(ref(db, '.info/serverTimeOffset'), (s) => ecouteur.decalage(Math.round(s.val() ?? 0))),
        onValue(ref(db, '.info/connected'), (s) => {
          const avant = enLigne;
          enLigne = !!s.val();
          if (enLigne) signalerPresence(); else present = false;
          if (enLigne || avant) ecouteur.connexion(enLigne ? 'en-ligne' : 'hors-ligne');
        }),
        onValue(fiche, (s) => {
          const f = s.val() as Fiche | null;
          if (!f) { arreter(); return ecouteur.refus('Cet événement n’existe plus.'); }
          const e: Evenement = JSON.parse(f.contenu), a = acteur(f, e);
          if (!a) { arreter(); return ecouteur.refus('Ce lien n’est plus valable. Demande-en un nouveau à la personne qui organise.'); }
          const premiere = !moi;
          moi = a;
          signalerPresence();
          ecouteur.recu(vuPar(e, a), a);
          if (premiere && enLigne && a.type === 'personne' && e.personnes.find((p) => p.id === a.personneId)?.invitation !== 'acceptee') void session.executer({ type: 'accepterInvitation', personneId: a.personneId }).catch(() => undefined);
        }, () => ecouteur.refus('Firebase refuse l’accès. Vérifie que les règles de la base sont en place.')),
        onValue(ref(db, `presence/${id}`), (s) => {
          const postes = Object.values((s.val() ?? {}) as Record<string, { personneId: string }>);
          ecouteur.presence([...new Set(postes.map((p) => p.personneId).filter(Boolean))], postes.length);
        }, () => ecouteur.presence(null, 1)),
      );
    }, (e) => ecouteur.refus(e.message));
    return session;
  }

  private async garder(e: Evenement): Promise<Evenement> {
    const proprietaire = await this.acces.uid;
    await set(ref(this.acces.db, `evenements/${e.id}`), { proprietaire, version: e.version, contenu: JSON.stringify(e) } satisfies Fiche);
    await set(ref(this.acces.db, `proprietaires/${proprietaire}/${e.id}`), true);
    return e;
  }
  private contexte = () => ({ maintenant: Date.now() + this.decalage, nouvelleCle });
}

function connecter(configuration: Record<string, string>): AccesFirebase {
  const app = initializeApp(configuration);
  const uid = signInAnonymously(getAuth(app)).then((r) => r.user.uid, (e) => {
    throw new ErreurMetier(`Connexion à Firebase impossible (${e.code ?? e.message}). Active la connexion anonyme dans la console.`);
  });
  uid.catch(() => undefined);
  return { db: getDatabase(app), uid };
}
