import type { Commande } from './commandes';
import { ErreurMetier, type Acteur, type Evenement, type Id, type Personne } from './modele';

const LIVE: readonly Commande['type'][] = ['ouvrirDirect', 'go', 'retour', 'sauter', 'jouerEnsuite', 'ajuster', 'fermerDirect'];

export const personneDe = (e: Evenement, id: Id | undefined): Personne | undefined => e.personnes.find((p) => p.id === id);

export const regiesTenues = (e: Evenement, personneId: Id) => e.regies.filter((r) => e.affectations[r.id] === personneId);

const aRole = (e: Evenement, a: Acteur, role: 'organisateur' | 'regisseur') =>
  a.type === 'maitre' || !!personneDe(e, a.personneId)?.roles.includes(role);

export const peutPiloter = (e: Evenement, a: Acteur) => aRole(e, a, 'regisseur');
export const peutPreparer = (e: Evenement, a: Acteur) => aRole(e, a, 'regisseur') || aRole(e, a, 'organisateur');

export function autoriser(e: Evenement, a: Acteur, c: Commande): boolean {
  if (LIVE.includes(c.type)) return peutPiloter(e, a);
  if (peutPreparer(e, a)) return true;
  if (a.type === 'maitre') return true;
  const tient = (regieId: Id) => e.affectations[regieId] === a.personneId;
  switch (c.type) {
    case 'accepterInvitation': return c.personneId === a.personneId;
    case 'ajouterConsigne':
    case 'modifierConsigne':
    case 'retirerConsigne': return tient(c.regieId);
    case 'direPret': return c.regieIds.every(tient);
    default: return false;
  }
}

export function exigerDroit(e: Evenement, a: Acteur, c: Commande): void {
  if (!autoriser(e, a, c)) throw new ErreurMetier('Tu n’as pas le droit de faire ça sur cet événement.');
}

/** Ce qu'un acteur a le droit de voir : les clés des autres restent cachées. */
export function vuPar(e: Evenement, a: Acteur): Evenement {
  if (peutPreparer(e, a)) return e;
  const moi = a.type === 'personne' ? a.personneId : '';
  return { ...e, personnes: e.personnes.map((p) => (p.id === moi ? p : { ...p, cle: '', contact: '' })) };
}
