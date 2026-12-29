import { COMMANDES_DU_DIRECT, relire, type Commande, type Direct, type Evenement } from '@eventflow/domaine';

/**
 * L'événement tel qu'il est rangé dans Firebase, en trois morceaux.
 * En 4G, dans un stade, chaque octet compte : un « prêt » ou un GO n'envoie que `etat`, pas tout le déroulé.
 * Chaque morceau est du JSON : Firebase efface les listes vides, ce qui casserait le modèle.
 */
export interface Fiche {
  proprietaire: string;
  preparation: Preparation;
  direct?: DirectRange | null;
}
export interface Preparation {
  version: number;
  contenu: string;
}
export interface DirectRange {
  etat: string;
  /** Ce que « Retour » sait restaurer. Seuls ceux qui pilotent le téléchargent. */
  historique: string;
}

/** Les commandes fréquentes du live ne touchent pas à l'historique. */
export const morceauDe = ({ type }: Commande): 'preparation' | 'direct' | 'direct/etat' =>
  type === 'direPret' || type === 'ajuster' ? 'direct/etat' : COMMANDES_DU_DIRECT.has(type) ? 'direct' : 'preparation';

export const rangerPreparation = ({ direct: _, ...e }: Evenement): Preparation => ({ version: e.version, contenu: JSON.stringify(e) });

export const rangerEtat = ({ historique: _, ...etat }: Direct): string => JSON.stringify(etat);

export const rangerDirect = (d: Direct | null): DirectRange | null => d && { etat: rangerEtat(d), historique: JSON.stringify(d.historique) };

export const lireDirect = (etat: string | null | undefined, historique?: string): Direct | null =>
  etat ? { ...JSON.parse(etat), historique: historique ? JSON.parse(historique) : [] } : null;

export const lireEvenement = (p: Preparation, direct: Direct | null): Evenement => relire({ ...JSON.parse(p.contenu), version: p.version, direct });
