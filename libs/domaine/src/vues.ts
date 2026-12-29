import { debutPrevu, dureeTotale, finDuBloc, regiesSansPersonne } from './direct';
import { personneDe } from './droits';
import { jourDe } from './format';
import { horsSequence } from './creneau';
import type { Consigne, Evenement, Id, Personne, Regie, Sequence } from './modele';

const MINUTE = 60_000;
export type EtatBloc = 'passee' | 'encours' | 'ensuite' | 'avenir' | 'sautee';

export interface Bloc {
  sequence: Sequence;
  numero: number;
  debut: number;
  fin: number;
  etat: EtatBloc;
}

export interface PosteSuivant {
  regie: Regie;
  personne: Personne | undefined;
  consignes: string[];
  pret: boolean;
}

export interface VueDirect {
  etat: 'attente' | 'encours' | 'termine';
  repetition: boolean;
  blocs: Bloc[];
  sautees: Bloc[];
  enCours: Bloc | null;
  ensuite: Bloc | null;
  /** Négatif en dépassement. */
  restant: number;
  /** De 0 à 100. */
  progression: number;
  finEstimee: number;
  /** En minutes, positif si le show est en retard. */
  ecart: number;
  postes: PosteSuivant[];
  /** « On attend Inès » */
  note: string;
}

/** Tout ce que les écrans de live affichent, calculé à partir de l'événement et de l'heure. */
export function vueDirect(e: Evenement, maintenant: number): VueDirect | null {
  const d = e.direct;
  if (!d) return null;
  const parId = new Map(e.sequences.map((s, i) => [s.id, { s, i }]));
  const bloc = (id: Id, debut: number, fin: number, etat: EtatBloc): Bloc[] => {
    const x = parId.get(id);
    return x ? [{ sequence: x.s, numero: x.i + 1, debut, fin, etat }] : [];
  };

  const etat = d.termineA ? 'termine' : d.enCours ? 'encours' : 'attente';
  const finTheorique = d.enCours ? finDuBloc(e, d.enCours) : 0;
  let t = d.termineA ?? (d.enCours ? Math.max(finTheorique, maintenant) : d.repetition ? maintenant : Math.max(debutPrevu(e, maintenant), maintenant));

  const blocs = d.passees.flatMap((p) => bloc(p.sequenceId, p.debut, p.fin, 'passee'));
  const enCours = d.enCours ? (bloc(d.enCours.sequenceId, d.enCours.debut, t, 'encours')[0] ?? null) : null;
  if (enCours) blocs.push(enCours);
  d.ordre.forEach((id, i) => {
    const [b] = bloc(id, t, t + (parId.get(id)?.s.duree ?? 0) * MINUTE, i ? 'avenir' : 'ensuite');
    if (b) { blocs.push(b); t = b.fin; }
  });
  const ensuite = blocs.find((b) => b.etat === 'ensuite') ?? null;
  const postes = ensuite ? postesDe(e, ensuite.sequence) : [];
  const enAttente = d.repetition && etat === 'attente';

  return {
    etat,
    repetition: d.repetition,
    blocs,
    sautees: d.sautees.flatMap((id) => bloc(id, 0, 0, 'sautee')),
    enCours,
    ensuite,
    restant: d.enCours ? finTheorique - maintenant : 0,
    progression: d.enCours ? Math.min(100, Math.max(0, ((maintenant - d.enCours.debut) / Math.max(1, finTheorique - d.enCours.debut)) * 100)) : 0,
    finEstimee: t,
    ecart: enAttente ? 0 : Math.round((t - d.finPrevue) / MINUTE),
    postes,
    note: noteDe(postes),
  };
}

export function postesDe(e: Evenement, s: Sequence): PosteSuivant[] {
  return e.regies.filter((r) => s.consignes[r.id]).map((regie) => ({
    regie,
    personne: personneDe(e, e.affectations[regie.id]),
    consignes: s.consignes[regie.id].map((c) => c.texte).filter(Boolean),
    pret: e.direct?.prets.includes(regie.id) ?? false,
  }));
}

function noteDe(postes: PosteSuivant[]): string {
  if (!postes.length) return '';
  const attendus = [...new Set(postes.filter((p) => !p.pret).map((p) => p.personne?.prenom || p.regie.nom))];
  if (!attendus.length) return '✓ Tout le monde est prêt';
  if (attendus.length <= 2) return `On attend ${attendus.join(' et ')}`;
  return `${postes.filter((p) => p.pret).length} sur ${postes.length} prêts`;
}

export interface LignePreparation {
  sequence: Sequence;
  numero: number;
  /** Minutes depuis minuit. */
  debut: number;
  regies: number;
  aCompleter: boolean;
}

export function lignesDePreparation(e: Evenement): LignePreparation[] {
  let t = e.debut;
  const bancale = (s: Sequence, c: Consigne) => !c.texte || horsSequence(c, s.duree);
  return e.sequences.map((sequence, i) => {
    const ids = Object.keys(sequence.consignes);
    const ligne = { sequence, numero: i + 1, debut: t, regies: ids.length, aCompleter: !ids.length || ids.some((id) => !sequence.consignes[id].length || !e.affectations[id] || sequence.consignes[id].some((c) => bancale(sequence, c))) };
    t += sequence.duree;
    return ligne;
  });
}

export interface EtatEquipe {
  personnes: number;
  regiesTenues: number;
  regies: number;
  alertes: string[];
}

export function etatEquipe(e: Evenement): EtatEquipe {
  const libres = e.regies.filter((r) => !e.affectations[r.id]);
  const alertes: string[] = [];
  if (libres.length) alertes.push(`${libres.length > 1 ? 'Régies' : 'Régie'} sans personne : ${libres.map((r) => r.nom).join(', ')}. ${libres.length > 1 ? 'Leurs' : 'Ses'} consignes restent bloquées.`);
  if (!e.personnes.some((p) => p.roles.includes('regisseur'))) alertes.push('Il manque un régisseur général : seul cet ordinateur peut lancer le GO.');
  return { personnes: e.personnes.length, regiesTenues: e.regies.length - libres.length, regies: e.regies.length, alertes };
}

export interface EvenementsRanges {
  /** Du plus proche au plus lointain. */
  aVenir: Evenement[];
  sansDate: Evenement[];
  /** Du plus récent au plus ancien. */
  passes: Evenement[];
}

export function rangerEvenements(evenements: readonly Evenement[], maintenant: number): EvenementsRanges {
  const aujourdhui = jourDe(maintenant);
  const parDate = (a: Evenement, b: Evenement) => a.date.localeCompare(b.date) || a.debut - b.debut;
  // Un show ouvert reste devant, même s'il a commencé la veille.
  const passe = (e: Evenement) => !!e.date && e.date < aujourdhui && !e.direct;
  return {
    aVenir: evenements.filter((e) => e.direct || (e.date && !passe(e))).sort((a, b) => Number(!!b.direct) - Number(!!a.direct) || parDate(a, b)),
    sansDate: evenements.filter((e) => !e.date && !e.direct),
    passes: evenements.filter(passe).sort((a, b) => parDate(b, a)),
  };
}

export { debutPrevu, dureeTotale, regiesSansPersonne };
