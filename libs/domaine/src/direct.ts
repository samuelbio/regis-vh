import type { Commande } from './commandes';
import { ErreurMetier, type Direct, type EtatDuShow, type Evenement, type Id } from './modele';

const MINUTE = 60_000;
/** Un second GO dans la seconde est un appui involontaire. */
export const VERROU_GO = 1_000;
/** « Retour » remonte au plus de 30 gestes. */
const PROFONDEUR = 30;

type CommandeDirect = Extract<Commande, { type: 'ouvrirDirect' | 'go' | 'retour' | 'sauter' | 'jouerEnsuite' | 'ajuster' | 'direPret' | 'fermerDirect' }>;

export const dureeTotale = (e: Evenement) => e.sequences.reduce((t, s) => t + s.duree, 0);

/** Début prévu, à l'heure de l'appareil qui calcule. Sans date, on prend aujourd'hui. */
export function debutPrevu(e: Evenement, maintenant: number): number {
  const d = e.date ? new Date(`${e.date}T00:00:00`) : new Date(maintenant);
  d.setHours(0, e.debut, 0, 0);
  return d.getTime();
}

/** Régies utilisées dans le déroulé, mais que personne ne tient. */
export function regiesSansPersonne(e: Evenement) {
  return e.regies.filter((r) => !e.affectations[r.id] && e.sequences.some((s) => s.consignes[r.id]));
}

export function executerDirect(e: Evenement, c: CommandeDirect, maintenant: number): Direct | null {
  if (c.type === 'ouvrirDirect') return ouvrir(e, c.repetition, maintenant);
  if (c.type === 'fermerDirect') return null;
  const d = e.direct;
  if (!d) throw new ErreurMetier('Le show n’est pas ouvert.');

  switch (c.type) {
    case 'go': return go(e, d, c.attendu, maintenant);
    case 'retour': {
      const avant = d.historique.at(-1);
      return avant ? { ...d, ...avant, termineA: null, dernierGo: 0, historique: d.historique.slice(0, -1) } : d;
    }
    case 'sauter': {
      if (d.ordre[0] !== c.sequenceId) return d;
      return memoriser(d, { ordre: d.ordre.slice(1), sautees: [...d.sautees, c.sequenceId], prets: [] });
    }
    case 'jouerEnsuite': {
      if (d.ordre[0] === c.sequenceId) return d;
      if (!d.ordre.includes(c.sequenceId) && !d.sautees.includes(c.sequenceId)) throw new ErreurMetier('Cette séquence a déjà été jouée.');
      return memoriser(d, { ordre: [c.sequenceId, ...d.ordre.filter((x) => x !== c.sequenceId)], sautees: d.sautees.filter((x) => x !== c.sequenceId), prets: [] });
    }
    case 'ajuster': {
      if (!d.enCours || d.termineA) return d;
      const fin = finDuBloc(e, d.enCours) + c.minutes * MINUTE;
      if (c.minutes < 0 && fin <= maintenant) throw new ErreurMetier('Il reste moins d’une minute.');
      return { ...d, enCours: { ...d.enCours, ajustement: d.enCours.ajustement + c.minutes * MINUTE } };
    }
    case 'direPret': {
      // Un « prêt » ne vaut que pour la séquence qu'il visait.
      if (d.ordre[0] !== c.sequenceId) throw new ErreurMetier('L’ordre vient de changer : regarde la nouvelle séquence suivante.');
      const autres = d.prets.filter((r) => !c.regieIds.includes(r));
      return { ...d, prets: c.pret ? [...autres, ...c.regieIds] : autres };
    }
  }
}

function ouvrir(e: Evenement, repetition: boolean, maintenant: number): Direct {
  if (e.direct) return e.direct;
  const vides = regiesSansPersonne(e);
  if (vides.length) throw new ErreurMetier(`${vides.length > 1 ? 'Régies' : 'Régie'} sans personne : ${vides.map((r) => r.nom).join(', ')}. Choisis qui ${vides.length > 1 ? 'les' : 'la'} tient avant de passer en live.`);
  return {
    repetition,
    enCours: null,
    ordre: e.sequences.map((s) => s.id),
    passees: [],
    sautees: [],
    prets: [],
    finPrevue: (repetition ? maintenant : debutPrevu(e, maintenant)) + dureeTotale(e) * MINUTE,
    dernierGo: 0,
    termineA: null,
    historique: [],
  };
}

function go(e: Evenement, d: Direct, attendu: Id | null, maintenant: number): Direct {
  if (d.termineA || maintenant - d.dernierGo < VERROU_GO) return d;
  const suivante = d.ordre[0] ?? null;
  // Deux personnes ont appuyé en même temps : le premier GO a déjà fait avancer le show.
  if (attendu !== suivante) return d;
  const passees = d.enCours ? [...d.passees, { sequenceId: d.enCours.sequenceId, debut: d.enCours.debut, fin: maintenant }] : d.passees;
  if (!suivante) return { ...memoriser(d, { enCours: null, passees, prets: [] }), termineA: maintenant, dernierGo: maintenant };
  const premier = !d.enCours && !d.passees.length;
  return {
    ...memoriser(d, {
      enCours: { sequenceId: suivante, debut: maintenant, ajustement: 0 },
      ordre: d.ordre.slice(1),
      passees,
      prets: [],
      // En répétition, l'horaire de référence démarre au premier GO.
      finPrevue: premier && d.repetition ? maintenant + dureeTotale(e) * MINUTE : d.finPrevue,
    }),
    dernierGo: maintenant,
  };
}

function memoriser(d: Direct, suite: Partial<EtatDuShow>): Direct {
  const { enCours, ordre, passees, sautees, prets, finPrevue } = d;
  return { ...d, ...suite, historique: [...d.historique, { enCours, ordre, passees, sautees, prets, finPrevue }].slice(-PROFONDEUR) };
}

export function finDuBloc(e: Evenement, b: NonNullable<Direct['enCours']>): number {
  const duree = e.sequences.find((s) => s.id === b.sequenceId)?.duree ?? 0;
  return b.debut + duree * MINUTE + b.ajustement;
}
