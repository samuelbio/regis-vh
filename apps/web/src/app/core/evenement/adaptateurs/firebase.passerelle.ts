import { initializeApp } from 'firebase/app';
import { getAuth, signInAnonymously } from 'firebase/auth';
import { get, getDatabase, onDisconnect, onValue, push, ref, remove, runTransaction, serverTimestamp, set, update, type Database, type DatabaseReference } from 'firebase/database';
import { accesAvec, codeEnTexte, creerEvenement, ErreurMetier, executer, exempleConcert, lireCode, MAITRE, peutPiloter, vuPar, type Acces, type Acteur, type ChangementsEvenement, type Commande, type Direct, type Evenement, type Id, type NouvelEvenement } from '@eventflow/domaine';
import type { Ecouteur, PasserelleEvenements, Session } from '../evenement.passerelle';
import { accesGardes } from './acces-gardes';
import { CODE_INVALIDE, CODE_PERIME, codeInconnu, nouvelId, nouvelleCle } from './cles';
import { lireDirect, lireEvenement, morceauDe, rangerDirect, rangerEtat, rangerPreparation, type DirectRange, type Fiche, type Preparation } from './firebase.fiche';

export interface AccesFirebase {
  db: Database;
  uid: Promise<string>;
}

const DISPARU = 'Cet événement n’existe plus.';
const INTERDIT = 'Firebase refuse l’accès. Vérifie que les règles de la base sont en place.';
const INJOIGNABLE = 'Firebase ne répond pas : rien n’a été enregistré. Vérifie ta connexion internet.';
const ATTENTE_MAX = 10_000;

/**
 * Firebase Realtime Database : chacun suit avec sa propre connexion, 4G comprise.
 * Les règles du show s'exécutent dans une transaction, sur l'appareil qui agit.
 *
 * evenements/{id}      la fiche (voir firebase.fiche.ts)
 * codes/{code}         l'événement qu'ouvre ce code
 * proprietaires/{uid}  les événements créés par cet appareil
 * presence/{id}        les postes connectés
 */
export class FirebasePasserelle implements PasserelleEvenements {
  readonly mode = 'firebase';
  private readonly acces: AccesFirebase;
  private readonly site: string;
  private decalage = 0;

  constructor(configuration: Record<string, string>, acces?: AccesFirebase) {
    this.acces = acces ?? connecter(configuration);
    this.site = `https://${configuration['projectId']}.web.app`;
    onValue(this.ref('.info/serverTimeOffset'), (s) => (this.decalage = s.val() ?? 0));
  }

  lister = () => this.demander(async (uid) => {
    const ids = Object.keys((await this.lire<Record<Id, true>>(`proprietaires/${uid}`)) ?? {});
    const evenements = await Promise.all(ids.map((id) => this.lireEvenement(id)));
    return evenements.filter((e) => e !== undefined);
  });
  creer = (n: Omit<NouvelEvenement, 'id'>) => this.garder(creerEvenement({ ...n, id: nouvelId() }, this.contexte()));
  creerExemple = (createur?: string) => this.garder(exempleConcert(nouvelId(), this.contexte(), createur));

  modifier = (id: Id, c: ChangementsEvenement) => this.demander(async (uid) => {
    const [proprietaire, base] = await Promise.all([this.lire<string>(`evenements/${id}/proprietaire`), this.lireEvenement(id)]);
    if (!base) throw new ErreurMetier(DISPARU);
    return this.changer(base, { type: 'modifierEvenement', ...c }, () => (proprietaire === uid ? MAITRE : undefined));
  });

  supprimer = (id: Id) => this.demander(async (uid) => {
    const e = await this.lireEvenement(id);
    await remove(this.ref(`evenements/${id}`));
    await update(this.ref(), { [`proprietaires/${uid}/${id}`]: null, ...codes(e?.personnes.map((p) => p.cle) ?? [], null) });
  });

  async rejoindre(saisie: string): Promise<Acces> {
    const code = lireCode(saisie);
    if (!code) throw new ErreurMetier(CODE_INVALIDE);
    return this.demander(async () => {
      const id = await this.lire<Id>(`codes/${code}`);
      const preparation = id ? await this.lire<Preparation>(`evenements/${id}/preparation`) : null;
      const acces = preparation && accesAvec(lireEvenement(preparation, null), code);
      if (!acces) throw new ErreurMetier(codeInconnu(codeEnTexte(code)));
      return accesGardes.garder(acces);
    });
  }
  mesAcces = async () => accesGardes.lire();
  oublierAcces = async (id: Id) => accesGardes.oublier(id);
  /** Depuis l'ordinateur qui développe, `localhost` ne servirait à personne : on donne l'adresse du site en ligne. */
  adresses = async () => [['localhost', '127.0.0.1'].includes(location.hostname) ? this.site : location.origin];

  observer(id: Id, cle: string | undefined, ecouteur: Ecouteur): Session {
    const arrets: (() => void)[] = [];
    let ouvert = true, enLigne = false, uid = '', present = false;
    let proprietaire: string | undefined, preparation: Preparation | undefined, moi: Acteur | undefined;
    /** `undefined` tant que la base n'a pas répondu, `null` si le live est fermé. */
    let direct: Direct | null | undefined, pilote: boolean | undefined, arreterDirect = () => {};

    const acteur = (e: Evenement): Acteur | undefined => {
      if (!cle) return proprietaire === uid ? MAITRE : undefined;
      const p = e.personnes.find((x) => x.cle === cle);
      return p && { type: 'personne', personneId: p.id };
    };
    const arreter = () => { ouvert = false; arreterDirect(); arrets.splice(0).forEach((f) => f()); };
    const refuser = (message: string) => { arreter(); ecouteur.refus(message); };
    const interdit = () => refuser(INTERDIT);

    /** Une régie ne télécharge que l'état du show ; l'historique ne sert qu'à ceux qui pilotent. */
    const suivreDirect = (complet: boolean) => {
      if (complet === pilote) return;
      arreterDirect();
      pilote = complet;
      arreterDirect = complet
        ? onValue(this.ref(`evenements/${id}/direct`), (s) => { const d = s.val() as DirectRange | null; direct = lireDirect(d?.etat, d?.historique); montrer(); }, interdit)
        : onValue(this.ref(`evenements/${id}/direct/etat`), (s) => { direct = lireDirect(s.val()); montrer(); }, interdit);
    };
    const montrer = () => {
      if (!preparation || proprietaire === undefined || !ouvert) return;
      const e = lireEvenement(preparation, direct ?? null), a = acteur(e);
      if (!a) return refuser(CODE_PERIME);
      const premiere = !moi;
      moi = a;
      suivreDirect(peutPiloter(e, a));
      if (premiere) this.accueillir(e, a, session);
      signalerPresence();
      if (direct !== undefined) ecouteur.recu(vuPar(e, a), a);
    };

    const session: Session = {
      executer: async (commande) => {
        if (!enLigne) throw new ErreurMetier('Connexion perdue : rien n’a été envoyé.');
        if (!preparation) throw new ErreurMetier('Connexion pas encore prête, réessaie.');
        return (await this.changer(lireEvenement(preparation, direct ?? null), commande, acteur)).version;
      },
      fermer: arreter,
    };

    const signalerPresence = () => {
      if (!enLigne || !moi || present) return;
      present = true;
      const poste = push(this.ref(`presence/${id}`));
      void onDisconnect(poste).remove();
      void set(poste, { personneId: moi.type === 'personne' ? moi.personneId : '', depuis: serverTimestamp() });
      arrets.push(() => void remove(poste));
    };

    ecouteur.connexion('connexion');
    void this.acces.uid.then((u) => {
      if (!ouvert) return;
      uid = u;
      arrets.push(
        onValue(this.ref('.info/serverTimeOffset'), (s) => ecouteur.decalage(Math.round(s.val() ?? 0))),
        onValue(this.ref('.info/connected'), (s) => {
          const avant = enLigne;
          enLigne = !!s.val();
          if (enLigne) signalerPresence(); else present = false;
          if (enLigne || avant) ecouteur.connexion(enLigne ? 'en-ligne' : 'hors-ligne');
        }),
        onValue(this.ref(`evenements/${id}/proprietaire`), (s) => { proprietaire = s.val() ?? ''; montrer(); }, interdit),
        onValue(this.ref(`evenements/${id}/preparation`), (s) => {
          if (!s.exists()) return refuser(DISPARU);
          preparation = s.val();
          montrer();
        }, interdit),
        onValue(this.ref(`presence/${id}`), (s) => {
          const postes = Object.values((s.val() ?? {}) as Record<string, { personneId: string }>);
          ecouteur.presence([...new Set(postes.map((p) => p.personneId).filter(Boolean))], postes.length);
        }, () => ecouteur.presence(null, 1)),
      );
    }, (e) => ecouteur.refus(e.message));
    return session;
  }

  private accueillir(e: Evenement, a: Acteur, session: Session): void {
    // Une coupure a pu empêcher l'enregistrement d'un code : le créateur les remet en place en ouvrant.
    if (a.type === 'maitre') return void update(this.ref(), codes(e.personnes.map((p) => p.cle), e.id)).catch(() => undefined);
    if (e.personnes.find((p) => p.id === a.personneId)?.invitation !== 'acceptee') void session.executer({ type: 'accepterInvitation', personneId: a.personneId }).catch(() => undefined);
  }

  /**
   * Décide et enregistre, en ne touchant qu'au morceau concerné.
   * Firebase rejoue la fonction si quelqu'un a écrit entre-temps : on n'enregistre jamais une décision prise sur un état dépassé.
   * Un refus, lui, se juge sur ce que cet appareil affiche.
   */
  private async changer(base: Evenement, commande: Commande, acteur: (e: Evenement) => Acteur | undefined): Promise<Evenement> {
    const morceau = morceauDe(commande), chemin = this.ref(`evenements/${base.id}/${morceau}`);
    let erreur: unknown, avant = base, apres: Evenement | undefined;

    const decider = (e: Evenement): boolean => {
      erreur = apres = undefined;
      avant = e;
      try {
        const a = acteur(e);
        if (!a) throw new ErreurMetier('Tu n’as plus accès à cet événement.');
        apres = executer(e, commande, a, this.contexte());
      } catch (x) { erreur = x; }
      return !!apres && apres !== e;
    };
    // Rendre `v` tel quel quand il est vide force Firebase à aller chercher la vraie valeur.
    const transaction = {
      preparation: (v: Preparation | null) => (!v ? v : decider(lireEvenement(v, base.direct)) ? rangerPreparation(apres!) : undefined),
      direct: (v: DirectRange | null) => (!v && base.direct ? v : decider({ ...base, direct: lireDirect(v?.etat, v?.historique) }) ? rangerDirect(apres!.direct) : undefined),
      'direct/etat': (v: string | null) => (!v ? v : decider({ ...base, direct: lireDirect(v) }) ? rangerEtat(apres!.direct!) : undefined),
    }[morceau] as (v: unknown) => unknown;

    // Sans la valeur sous la main, Firebase commence par proposer une fiche vide, que les règles refusent.
    const relacher = await this.garderSousLaMain(chemin);
    await runTransaction(chemin, transaction, { applyLocally: false }).catch((x) => {
      // Les règles interdisent d'écrire dans une fiche absente : ce n'est pas un problème d'accès.
      if (!apres) return;
      throw new ErreurMetier(`Firebase a refusé la demande (${(x as { code?: string }).code ?? 'erreur inconnue'}).`);
    }).finally(relacher);
    if (erreur) throw erreur;
    if (!apres) throw new ErreurMetier(morceau === 'preparation' ? DISPARU : 'Le show n’est pas ouvert.');
    await this.suivreCodes(avant, apres);
    return apres;
  }

  private garderSousLaMain(chemin: DatabaseReference): Promise<() => void> {
    return new Promise((pret, echec) => {
      const relacher = onValue(chemin, () => queueMicrotask(() => pret(relacher)), echec);
    });
  }

  /** Un code ajouté, renouvelé ou retiré change aussi l'annuaire. */
  private async suivreCodes(avant: Evenement, { id, personnes }: Evenement): Promise<void> {
    const anciens = avant.personnes.map((p) => p.cle), nouveaux = personnes.map((p) => p.cle);
    const changements = { ...codes(anciens.filter((c) => !nouveaux.includes(c)), null), ...codes(nouveaux.filter((c) => !anciens.includes(c)), id) };
    if (Object.keys(changements).length) await update(this.ref(), changements);
  }

  private garder = (e: Evenement) => this.demander(async (proprietaire) => {
    await set(this.ref(`evenements/${e.id}`), { proprietaire, preparation: rangerPreparation(e) } satisfies Fiche);
    await update(this.ref(), { [`proprietaires/${proprietaire}/${e.id}`]: true, ...codes(e.personnes.map((p) => p.cle), e.id) });
    return e;
  });

  /**
   * Sans réseau, Firebase garde les écritures et les envoie plus tard : la personne croirait à un échec et recommencerait.
   * On ne demande donc rien tant que la base n'est pas joignable.
   */
  private async demander<T>(action: (uid: string) => Promise<T>): Promise<T> {
    const uid = await this.acces.uid;
    await this.connexion();
    return action(uid).catch((x) => {
      throw /permission.?denied/i.test(`${x?.code} ${x?.message}`) ? new ErreurMetier(INTERDIT) : x;
    });
  }
  private connexion(): Promise<void> {
    return new Promise((pret, echec) => {
      const finir = (suite: () => void) => { clearTimeout(limite); queueMicrotask(() => arreter()); suite(); };
      const limite = setTimeout(() => finir(() => echec(new ErreurMetier(INJOIGNABLE))), ATTENTE_MAX);
      const arreter = onValue(this.ref('.info/connected'), (s) => { if (s.val()) finir(pret); });
    });
  }

  private async lireEvenement(id: Id): Promise<Evenement | undefined> {
    const [p, etat] = await Promise.all([this.lire<Preparation>(`evenements/${id}/preparation`), this.lire<string>(`evenements/${id}/direct/etat`)]);
    return p ? lireEvenement(p, lireDirect(etat)) : undefined;
  }
  private lire = async <T>(chemin: string): Promise<T | null> => (await get(this.ref(chemin))).val();
  private ref = (chemin?: string) => ref(this.acces.db, chemin);
  private contexte = () => ({ maintenant: Date.now() + this.decalage, nouvelleCle });
}

const codes = (liste: string[], id: Id | null) => Object.fromEntries(liste.filter(Boolean).map((c) => [`codes/${c}`, id]));

const SANS_ANONYME = 'La connexion anonyme n’est pas activée dans la console Firebase (Authentication).';
const CONNEXION_REFUSEE: Record<string, string> = {
  'auth/configuration-not-found': SANS_ANONYME,
  'auth/operation-not-allowed': SANS_ANONYME,
  'auth/admin-restricted-operation': SANS_ANONYME,
  'auth/api-key-not-valid.-please-pass-a-valid-api-key.': 'La clé « apiKey » de config.json n’est pas la bonne.',
  'auth/invalid-api-key': 'La clé « apiKey » de config.json n’est pas la bonne.',
  'auth/network-request-failed': 'Pas d’accès à internet. Vérifie ta connexion, puis recharge la page.',
};

function connecter(configuration: Record<string, string>): AccesFirebase {
  const manque = ['apiKey', 'projectId', 'databaseURL'].filter((c) => !configuration[c]);
  if (manque.length) throw new Error(`Il manque ${manque.join(', ')} dans la partie « firebase » de config.json.`);
  const app = initializeApp(configuration);
  const uid = signInAnonymously(getAuth(app)).then((r) => r.user.uid, (e) => {
    throw new ErreurMetier(CONNEXION_REFUSEE[e.code] ?? `Connexion à Firebase impossible (${e.code ?? e.message}).`);
  });
  uid.catch(() => undefined);
  return { db: getDatabase(app), uid };
}
