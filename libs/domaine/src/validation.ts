import type { Commande, TypeCommande } from './commandes';
import { ErreurMetier } from './modele';

type Champ = 'texte' | 'texte?' | 'texte|null' | 'nombre' | 'nombre?' | 'nombre|null' | 'nombre|null?' | 'booleen' | 'textes' | 'textes?' | 'objet';

/** Forme attendue de chaque commande. Le réseau peut envoyer n'importe quoi, le domaine non. */
const FORMES: Record<TypeCommande, Record<string, Champ>> = {
  modifierEvenement: { nom: 'texte?', date: 'texte?', lieu: 'texte?', debut: 'nombre?' },
  ajouterPersonne: { personneId: 'texte', prenom: 'texte?', regieId: 'texte?' },
  modifierPersonne: { personneId: 'texte', prenom: 'texte?', contact: 'texte?' },
  basculerRole: { personneId: 'texte', role: 'texte' },
  retirerPersonne: { personneId: 'texte' },
  renouvelerCode: { personneId: 'texte' },
  noterInvitation: { personneId: 'texte' },
  accepterInvitation: { personneId: 'texte' },
  ajouterRegie: { regieId: 'texte', nom: 'texte', personneId: 'texte?' },
  supprimerRegie: { regieId: 'texte' },
  attribuerRegie: { regieId: 'texte', personneId: 'texte|null' },
  ajouterSequence: { sequenceId: 'texte', nom: 'texte', duree: 'nombre', rang: 'nombre', regies: 'textes' },
  dupliquerSequence: { sequenceId: 'texte', copieId: 'texte' },
  modifierSequence: { sequenceId: 'texte', nom: 'texte?', duree: 'nombre?', rang: 'nombre?', regies: 'textes?' },
  deplacerSequence: { sequenceId: 'texte', sens: 'nombre' },
  supprimerSequence: { sequenceId: 'texte' },
  ouvrirRegie: { sequenceId: 'texte', regieId: 'texte', nom: 'texte?' },
  fermerRegie: { sequenceId: 'texte', regieId: 'texte' },
  ajouterConsigne: { sequenceId: 'texte', regieId: 'texte', consigneId: 'texte', texte: 'texte', debut: 'nombre', fin: 'nombre|null' },
  placerRegie: { sequenceId: 'texte', nom: 'texte', personneId: 'texte', prenom: 'texte', consigneId: 'texte', texte: 'texte', debut: 'nombre', fin: 'nombre|null' },
  modifierConsigne: { sequenceId: 'texte', regieId: 'texte', consigneId: 'texte', texte: 'texte?', debut: 'nombre?', fin: 'nombre|null?' },
  retirerConsigne: { sequenceId: 'texte', regieId: 'texte', consigneId: 'texte' },
  restaurerPreparation: { siVersion: 'nombre', preparation: 'objet' },
  ouvrirDirect: { repetition: 'booleen' },
  go: { attendu: 'texte|null' },
  retour: {},
  sauter: { sequenceId: 'texte' },
  jouerEnsuite: { sequenceId: 'texte' },
  ajuster: { minutes: 'nombre' },
  direPret: { sequenceId: 'texte', regieIds: 'textes', pret: 'booleen' },
  fermerDirect: {},
};

const textes = (v: unknown) => Array.isArray(v) && v.length <= 100 && v.every(texte);
const texte = (v: unknown) => typeof v === 'string' && v.length <= 500;
const TESTS: Record<Champ, (v: unknown) => boolean> = {
  texte,
  'texte?': (v) => v === undefined || texte(v),
  'texte|null': (v) => v === null || texte(v),
  nombre: (v) => Number.isInteger(v),
  'nombre?': (v) => v === undefined || Number.isInteger(v),
  'nombre|null': (v) => v === null || Number.isInteger(v),
  'nombre|null?': (v) => v === undefined || v === null || Number.isInteger(v),
  booleen: (v) => typeof v === 'boolean',
  textes,
  'textes?': (v) => v === undefined || textes(v),
  objet: (v) => typeof v === 'object' && v !== null && !Array.isArray(v),
};

export function lireCommande(brut: unknown): Commande {
  const c = brut as Record<string, unknown> | null;
  const forme = typeof c?.['type'] === 'string' && Object.hasOwn(FORMES, c['type']) ? FORMES[c['type'] as TypeCommande] : undefined;
  if (!c || !forme || Object.entries(forme).some(([nom, champ]) => !TESTS[champ](c[nom]))) throw new ErreurMetier('Demande incomprise.');
  if (c['type'] === 'basculerRole' && c['role'] !== 'organisateur' && c['role'] !== 'regisseur') throw new ErreurMetier('Ce rôle n’existe pas.');
  if ((c['type'] === 'ajuster' && Math.abs(c['minutes'] as number) !== 1) || (c['type'] === 'deplacerSequence' && Math.abs(c['sens'] as number) !== 1)) throw new ErreurMetier('Demande incomprise.');
  if (c['type'] === 'restaurerPreparation') verifierPreparation(c['preparation'] as Record<string, unknown>);
  // On ne garde que les champs connus.
  return Object.fromEntries([['type', c['type']], ...Object.keys(forme).filter((k) => c[k] !== undefined).map((k) => [k, c[k]])]) as Commande;
}

function verifierPreparation(p: Record<string, unknown>): void {
  const listes = ['regies', 'personnes', 'sequences'].every((k) => Array.isArray(p[k]) && (p[k] as unknown[]).every((x) => typeof x === 'object' && x !== null && texte((x as { id?: unknown }).id)));
  const autres = ['nom', 'date', 'lieu'].every((k) => texte(p[k])) && Number.isInteger(p['debut']) && TESTS.objet(p['affectations']);
  const cles = Object.keys(p).every((k) => ['nom', 'date', 'lieu', 'debut', 'regies', 'personnes', 'affectations', 'sequences'].includes(k));
  if (!listes || !autres || !cles) throw new ErreurMetier('Demande incomprise.');
}
