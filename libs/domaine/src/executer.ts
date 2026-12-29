import { COMMANDES_DU_DIRECT, type Commande, type Contexte } from './commandes';
import { borner, horsSequence, teinteLibre } from './creneau';
import { exigerDate, exigerHeure, idDepuisNom, majuscule } from './creation';
import { exigerDroit } from './droits';
import { executerDirect } from './direct';
import { ErreurMetier, type Acteur, type Consigne, type Evenement, type Id, type Sequence } from './modele';

/**
 * La seule porte d'entrée pour changer un événement.
 * Fonction pure : le serveur local, Firebase et l'appareil seul appellent tous celle-ci.
 */
export function executer(e: Evenement, c: Commande, acteur: Acteur, ctx: Contexte): Evenement {
  exigerDroit(e, acteur, c);
  const suite = estDuDirect(c) ? { ...e, direct: executerDirect(e, c, ctx.maintenant) } : preparer(e, c, ctx);
  return suite === e ? e : { ...suite, version: e.version + 1 };
}

type CommandeDirect = Extract<Commande, { type: 'ouvrirDirect' | 'go' | 'retour' | 'sauter' | 'jouerEnsuite' | 'ajuster' | 'direPret' | 'fermerDirect' }>;
const estDuDirect = (c: Commande): c is CommandeDirect => COMMANDES_DU_DIRECT.has(c.type);

const texteCourt = (t: string, max: number) => t.trim().slice(0, max);

function preparer(e: Evenement, c: Exclude<Commande, CommandeDirect>, ctx: Contexte): Evenement {
  switch (c.type) {
    case 'modifierEvenement': {
      if (c.nom !== undefined && !c.nom.trim()) throw new ErreurMetier('Un événement a besoin d’un nom.');
      if (c.date !== undefined) exigerDate(c.date);
      if (c.debut !== undefined && c.debut !== e.debut) { exigerHeure(c.debut); exigerHorsDirect(e); }
      return { ...e, nom: c.nom?.trim() ?? e.nom, date: c.date ?? e.date, lieu: c.lieu?.trim() ?? e.lieu, debut: c.debut ?? e.debut };
    }

    case 'ajouterPersonne': {
      if (e.personnes.some((p) => p.id === c.personneId)) return e;
      if (c.regieId) exigerRegie(e, c.regieId);
      return {
        ...e,
        personnes: [...e.personnes, { id: c.personneId, prenom: majuscule(texteCourt(c.prenom ?? '', 40)), contact: '', roles: [], invitation: 'aucune', cle: ctx.nouvelleCle() }],
        affectations: c.regieId ? { ...e.affectations, [c.regieId]: c.personneId } : e.affectations,
      };
    }

    case 'modifierPersonne':
      return surPersonne(e, c.personneId, (p) => ({ ...p, prenom: c.prenom !== undefined ? texteCourt(c.prenom, 40) : p.prenom, contact: c.contact !== undefined ? texteCourt(c.contact, 120) : p.contact }));

    case 'basculerRole':
      return surPersonne(e, c.personneId, (p) => ({ ...p, roles: p.roles.includes(c.role) ? p.roles.filter((r) => r !== c.role) : [...p.roles, c.role] }));

    case 'renouvelerCode':
      return surPersonne(e, c.personneId, (p) => ({ ...p, cle: ctx.nouvelleCle(), invitation: 'aucune' }));

    case 'noterInvitation':
      return surPersonne(e, c.personneId, (p) => ({ ...p, invitation: p.invitation === 'acceptee' ? 'acceptee' : 'envoyee' }));

    case 'accepterInvitation':
      return surPersonne(e, c.personneId, (p) => ({ ...p, invitation: 'acceptee' }));

    case 'retirerPersonne': {
      if (e.direct && Object.values(e.affectations).includes(c.personneId)) throw new ErreurMetier('Le show est ouvert : transfère d’abord ses régies à quelqu’un d’autre.');
      if (e.personnes.length === 1) throw new ErreurMetier('Il faut garder au moins une personne.');
      return { ...e, personnes: e.personnes.filter((p) => p.id !== c.personneId), affectations: Object.fromEntries(Object.entries(e.affectations).filter(([, p]) => p !== c.personneId)) };
    }

    case 'ajouterRegie': {
      const { suite, regieId } = avecRegie(e, c.regieId, c.nom);
      if (c.personneId && !e.personnes.some((p) => p.id === c.personneId)) throw new ErreurMetier('Cette personne n’est plus dans l’équipe.');
      return c.personneId ? { ...suite, affectations: { ...e.affectations, [regieId]: c.personneId } } : suite;
    }

    case 'supprimerRegie': {
      exigerHorsDirect(e);
      const { [c.regieId]: _, ...affectations } = e.affectations;
      return { ...e, regies: e.regies.filter((r) => r.id !== c.regieId), affectations, sequences: e.sequences.map((s) => sansRegie(s, c.regieId)) };
    }

    case 'attribuerRegie': {
      exigerRegie(e, c.regieId);
      const { [c.regieId]: _, ...reste } = e.affectations;
      if (c.personneId === null) {
        if (e.direct) throw new ErreurMetier('Le show est ouvert : choisis une autre personne plutôt que de laisser la régie vide.');
        return { ...e, affectations: reste };
      }
      if (!e.personnes.some((p) => p.id === c.personneId)) throw new ErreurMetier('Cette personne n’est plus dans l’équipe.');
      return { ...e, affectations: { ...reste, [c.regieId]: c.personneId } };
    }

    case 'ajouterSequence': {
      exigerHorsDirect(e);
      if (e.sequences.some((s) => s.id === c.sequenceId)) return e;
      const nom = texteCourt(c.nom, 80);
      if (!nom) throw new ErreurMetier('Donne un nom à la séquence.');
      exigerDuree(c.duree);
      const rang = borner(c.rang, 0, e.sequences.length);
      const { suite, consignes } = avecRegies(e, c.regies, {});
      return { ...suite, sequences: suite.sequences.toSpliced(rang, 0, { id: c.sequenceId, nom: majuscule(nom), duree: c.duree, teinte: teinteLibre(e.sequences, rang), consignes }) };
    }

    case 'dupliquerSequence': {
      exigerHorsDirect(e);
      const s = exigerSequence(e, c.sequenceId);
      if (e.sequences.some((x) => x.id === c.copieId)) return e;
      const rang = e.sequences.indexOf(s) + 1;
      return { ...e, sequences: e.sequences.toSpliced(rang, 0, { ...structuredClone(s), id: c.copieId, nom: `${s.nom} (copie)`, teinte: teinteLibre(e.sequences, rang) }) };
    }

    case 'modifierSequence': {
      if ([c.duree, c.rang, c.regies].some((x) => x !== undefined)) exigerHorsDirect(e);
      if (c.duree !== undefined) exigerDuree(c.duree);
      const s = exigerSequence(e, c.sequenceId), { suite, consignes } = c.regies ? avecRegies(e, c.regies, s.consignes) : { suite: e, consignes: s.consignes };
      const modifiee = { ...s, nom: c.nom !== undefined ? c.nom.trim().slice(0, 80) : s.nom, duree: c.duree ?? s.duree, consignes };
      const autres = e.sequences.filter((x) => x !== s);
      return { ...suite, sequences: autres.toSpliced(borner(c.rang ?? e.sequences.indexOf(s), 0, autres.length), 0, modifiee) };
    }

    case 'deplacerSequence': {
      exigerHorsDirect(e);
      const i = e.sequences.findIndex((s) => s.id === c.sequenceId), j = i + c.sens;
      if (i < 0 || j < 0 || j >= e.sequences.length) return e;
      const sequences = [...e.sequences];
      [sequences[i], sequences[j]] = [sequences[j], sequences[i]];
      return { ...e, sequences };
    }

    case 'supprimerSequence': {
      exigerHorsDirect(e);
      if (e.sequences.length === 1) throw new ErreurMetier('Il faut garder au moins une séquence.');
      return { ...e, sequences: e.sequences.filter((s) => s.id !== c.sequenceId) };
    }

    case 'ouvrirRegie': {
      // Avec un nom, la régie est créée si l'événement ne l'a pas encore.
      const { suite, regieId } = c.nom === undefined ? { suite: e, regieId: exigerRegie(e, c.regieId).id } : avecRegie(e, c.regieId, c.nom);
      if (e.direct && !e.affectations[regieId]) throw new ErreurMetier('Le show est ouvert : choisis d’abord qui tient cette régie.');
      return surSequence(suite, c.sequenceId, (s) => (s.consignes[regieId] ? s : { ...s, consignes: { ...s.consignes, [regieId]: [] } }));
    }

    case 'fermerRegie':
      return surSequence(e, c.sequenceId, (s) => sansRegie(s, c.regieId));

    case 'ajouterConsigne': {
      const regie = exigerRegie(e, c.regieId);
      if (!e.affectations[c.regieId]) throw new ErreurMetier(`Choisis d’abord qui tient ${regie.nom}. Tu pourras ensuite écrire ses consignes.`);
      return ajouterConsigne(e, c.sequenceId, c.regieId, c);
    }

    case 'placerRegie': {
      const { suite, regieId } = avecRegie(e, idLibre(e, c.nom), c.nom), connue = e.personnes.some((p) => p.id === c.personneId);
      if (!connue && !c.prenom.trim()) throw new ErreurMetier(`Choisis qui tient ${majuscule(c.nom.trim())}.`);
      const equipe = connue ? suite : preparer(suite, { type: 'ajouterPersonne', personneId: c.personneId, prenom: c.prenom }, ctx);
      return ajouterConsigne({ ...equipe, affectations: { ...e.affectations, [regieId]: c.personneId } }, c.sequenceId, regieId, c);
    }

    case 'modifierConsigne':
      return surSequence(e, c.sequenceId, (s) => {
        const avant = s.consignes[c.regieId]?.find((x) => x.id === c.consigneId);
        if (!avant) throw new ErreurMetier('Cette consigne n’existe plus.');
        const apres = { ...avant, texte: c.texte !== undefined ? ecrire(c.texte) : avant.texte, debut: c.debut ?? avant.debut, fin: c.fin !== undefined ? c.fin : avant.fin };
        // Corriger le texte d'une consigne restée hors de la séquence doit rester possible.
        const placee = c.debut === undefined && c.fin === undefined ? apres : situer(apres, s.duree);
        return { ...s, consignes: { ...s.consignes, [c.regieId]: s.consignes[c.regieId].map((x) => (x === avant ? placee : x)) } };
      });

    case 'retirerConsigne':
      return surSequence(e, c.sequenceId, (s) => {
        const liste = s.consignes[c.regieId] ?? [], reste = liste.filter((x) => x.id !== c.consigneId);
        return reste.length < liste.length ? { ...s, consignes: { ...s.consignes, [c.regieId]: reste } } : s;
      });

    case 'restaurerPreparation': {
      exigerHorsDirect(e);
      if (c.siVersion !== e.version) throw new ErreurMetier('Quelqu’un a modifié l’événement entre-temps : impossible d’annuler sans effacer son travail.');
      return { ...e, ...c.preparation };
    }
  }
}

function exigerHorsDirect(e: Evenement): void {
  if (e.direct) throw new ErreurMetier('Le show est ouvert : le déroulé est figé. Tu peux encore changer les consignes.');
}
function exigerRegie(e: Evenement, id: Id) {
  const r = e.regies.find((x) => x.id === id);
  if (!r) throw new ErreurMetier('Cette régie n’existe plus.');
  return r;
}
/** L'événement avec cette régie, sans jamais en créer deux du même nom. */
function avecRegie(e: Evenement, id: Id, saisie: string): { suite: Evenement; regieId: Id } {
  const nom = majuscule(texteCourt(saisie, 40));
  if (!nom) throw new ErreurMetier('Donne un nom à la régie.');
  const existante = e.regies.find((r) => r.id === id || r.nom.toLowerCase() === nom.toLowerCase());
  return existante ? { suite: e, regieId: existante.id } : { suite: { ...e, regies: [...e.regies, { id, nom }] }, regieId: id };
}
function exigerSequence(e: Evenement, id: Id): Sequence {
  const s = e.sequences.find((x) => x.id === id);
  if (!s) throw new ErreurMetier('Cette séquence n’existe plus.');
  return s;
}
function surPersonne(e: Evenement, id: Id, f: (p: Evenement['personnes'][number]) => Evenement['personnes'][number]): Evenement {
  if (!e.personnes.some((p) => p.id === id)) throw new ErreurMetier('Cette personne n’est plus dans l’équipe.');
  return { ...e, personnes: e.personnes.map((p) => (p.id === id ? f(p) : p)) };
}
function surSequence(e: Evenement, id: Id, f: (s: Sequence) => Sequence): Evenement {
  const s = exigerSequence(e, id), n = f(s);
  return n === s ? e : { ...e, sequences: e.sequences.map((x) => (x === s ? n : x)) };
}
/** Les régies demandées, dans l'ordre : celles qui étaient là gardent leurs consignes, les nouvelles sont créées. */
function avecRegies(e: Evenement, noms: string[], consignes: Sequence['consignes']): { suite: Evenement; consignes: Sequence['consignes'] } {
  let suite = e;
  const gardees: Sequence['consignes'] = {};
  for (const nom of noms) {
    const r = avecRegie(suite, idLibre(suite, nom), nom);
    suite = r.suite;
    gardees[r.regieId] = consignes[r.regieId] ?? [];
  }
  return { suite, consignes: gardees };
}
/** « Danse ! » et « Danse » donneraient le même identifiant : le second prend un numéro. */
function idLibre(e: Evenement, nom: string): Id {
  const base = idDepuisNom(nom), pris = (id: Id) => e.regies.some((r) => r.id === id);
  let id = base;
  for (let n = 2; pris(id); n++) id = `${base}-${n}`;
  return id;
}
const ecrire = (t: string) => majuscule(texteCourt(t, 200));
/** Un créneau qui touche la fin de la séquence y reste accroché si la durée change. */
function situer(c: Consigne, duree: number): Consigne {
  if (c.debut < 0 || horsSequence(c, duree)) throw new ErreurMetier('Ce créneau commence en dehors de la séquence.');
  if (c.fin !== null && c.fin <= c.debut) throw new ErreurMetier('La fin doit venir après le début.');
  return { ...c, fin: c.fin !== null && c.fin >= duree ? null : c.fin };
}
function ajouterConsigne(e: Evenement, sequenceId: Id, regieId: Id, c: { consigneId: Id; texte: string; debut: number; fin: number | null }): Evenement {
  return surSequence(e, sequenceId, (s) => {
    const liste = s.consignes[regieId] ?? [];
    if (liste.some((x) => x.id === c.consigneId)) return s;
    return { ...s, consignes: { ...s.consignes, [regieId]: [...liste, situer({ id: c.consigneId, texte: ecrire(c.texte), debut: c.debut, fin: c.fin }, s.duree)] } };
  });
}
function exigerDuree(m: number): void {
  if (m < 1 || m > 600) throw new ErreurMetier('Une séquence dure entre 1 et 600 minutes.');
}
function sansRegie(s: Sequence, regieId: Id): Sequence {
  const { [regieId]: _, ...consignes } = s.consignes;
  return { ...s, consignes };
}
