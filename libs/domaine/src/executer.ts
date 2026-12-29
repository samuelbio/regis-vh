import { TYPES_SEQUENCE } from './bibliotheque';
import { COMMANDES_DU_DIRECT, type Commande, type Contexte } from './commandes';
import { exigerDate, exigerHeure, majuscule } from './creation';
import { exigerDroit } from './droits';
import { executerDirect } from './direct';
import { ErreurMetier, type Acteur, type Evenement, type Id, type Sequence } from './modele';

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
      const nom = majuscule(texteCourt(c.nom, 40));
      if (!nom) throw new ErreurMetier('Donne un nom à la régie.');
      const existante = e.regies.find((r) => r.id === c.regieId || r.nom.toLowerCase() === nom.toLowerCase());
      if (existante && !c.personneId) return e;
      if (c.personneId && !e.personnes.some((p) => p.id === c.personneId)) throw new ErreurMetier('Cette personne n’est plus dans l’équipe.');
      return {
        ...e,
        regies: existante ? e.regies : [...e.regies, { id: c.regieId, nom }],
        affectations: c.personneId ? { ...e.affectations, [existante?.id ?? c.regieId]: c.personneId } : e.affectations,
      };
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
      const modele = TYPES_SEQUENCE.find((t) => t.nom === c.modele);
      if (!modele) throw new ErreurMetier('Ce type de séquence n’existe pas.');
      const vide = !Object.keys(modele.consignes).length;
      // Une régie sans personne entre dans la séquence, mais ses consignes attendent.
      const consignes = Object.fromEntries(e.regies.filter((r) => modele.consignes[r.id]).map((r) => [r.id, e.affectations[r.id] ? modele.consignes[r.id] : []]));
      return inserer(e, { id: c.sequenceId, nom: vide ? 'Nouvelle séquence' : modele.nom, duree: modele.duree, consignes }, c.apres);
    }

    case 'dupliquerSequence': {
      exigerHorsDirect(e);
      const s = exigerSequence(e, c.sequenceId);
      return inserer(e, { ...structuredClone(s), id: c.copieId, nom: `${s.nom} (copie)` }, s.id);
    }

    case 'modifierSequence': {
      if (c.duree !== undefined) {
        exigerHorsDirect(e);
        if (!Number.isInteger(c.duree) || c.duree < 1 || c.duree > 600) throw new ErreurMetier('Une séquence dure entre 1 et 600 minutes.');
      }
      return surSequence(e, c.sequenceId, (s) => ({ ...s, nom: c.nom !== undefined ? c.nom.slice(0, 80) : s.nom, duree: c.duree ?? s.duree }));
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
      exigerRegie(e, c.regieId);
      if (e.direct && !e.affectations[c.regieId]) throw new ErreurMetier('Le show est ouvert : choisis d’abord qui tient cette régie.');
      return surSequence(e, c.sequenceId, (s) => (s.consignes[c.regieId] ? s : { ...s, consignes: { ...s.consignes, [c.regieId]: [] } }));
    }

    case 'fermerRegie':
      return surSequence(e, c.sequenceId, (s) => sansRegie(s, c.regieId));

    case 'ajouterConsigne': {
      const regie = exigerRegie(e, c.regieId);
      if (!e.affectations[c.regieId]) throw new ErreurMetier(`Choisis d’abord qui tient ${regie.nom}. Tu pourras ensuite écrire ses consignes.`);
      const texte = majuscule(texteCourt(c.texte, 200));
      if (!texte) throw new ErreurMetier('Écris d’abord la consigne.');
      return surSequence(e, c.sequenceId, (s) => ({ ...s, consignes: { ...s.consignes, [c.regieId]: [...(s.consignes[c.regieId] ?? []), texte] } }));
    }

    case 'retirerConsigne':
      return surSequence(e, c.sequenceId, (s) => {
        const liste = s.consignes[c.regieId] ?? [];
        // Le texte évite de retirer la mauvaise ligne si quelqu'un a modifié la liste entre-temps.
        return liste[c.index] === c.texte ? { ...s, consignes: { ...s.consignes, [c.regieId]: liste.filter((_, i) => i !== c.index) } } : s;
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
function inserer(e: Evenement, s: Sequence, apres?: Id): Evenement {
  const i = e.sequences.findIndex((x) => x.id === apres);
  return { ...e, sequences: i < 0 ? [...e.sequences, s] : e.sequences.toSpliced(i + 1, 0, s) };
}
function sansRegie(s: Sequence, regieId: Id): Sequence {
  const { [regieId]: _, ...consignes } = s.consignes;
  return { ...s, consignes };
}
