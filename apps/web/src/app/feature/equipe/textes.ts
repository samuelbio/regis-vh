import { regiesTenues, type Evenement, type Id, type Personne, type RoleOrganisation } from '@eventflow/domaine';

export const ROLES: readonly { id: RoleOrganisation; nom: string }[] = [
  { id: 'organisateur', nom: 'Organisateur' },
  { id: 'regisseur', nom: 'Régisseur général' },
];

export const rolesEnTexte = (e: Evenement, p: Personne): string =>
  [...ROLES.filter((r) => p.roles.includes(r.id)), ...regiesTenues(e, p.id)].map((r) => r.nom).join(', ') || 'Lecteur';

export function etatDuCode(p: Personne, presents: readonly Id[] | null): { texte: string; entre: boolean } {
  if (presents?.includes(p.id)) return { texte: '● Connecté', entre: true };
  if (p.invitation === 'acceptee') return { texte: '✓ Entré', entre: true };
  return { texte: p.invitation === 'envoyee' ? 'Envoyé' : 'À envoyer', entre: false };
}

export function droitsEnTexte(e: Evenement, p: Personne): string {
  const regies = regiesTenues(e, p.id).map((r) => r.nom), peut: string[] = [];
  if (p.roles.includes('organisateur')) peut.push('gère l’équipe et prépare le déroulé');
  if (p.roles.includes('regisseur')) peut.push(p.roles.includes('organisateur') ? 'lance le GO' : 'prépare le déroulé et lance le GO');
  if (regies.length) peut.push(`écrit les consignes et confirme « Prêt » pour ${regies.join(', ')}`);
  return `${p.prenom || 'Cette personne'} ${peut.length ? peut.join(', et ') : 'suit le déroulé en lecture seule'}.`;
}
