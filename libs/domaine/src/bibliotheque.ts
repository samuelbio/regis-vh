/** Modèles proposés à la création. L'utilisateur peut toujours en sortir. */

export interface ModeleRegie {
  id: string;
  nom: string;
  /** Tracé SVG, trait de 1,6 sur une grille de 20. */
  icone: string;
  idees: string[];
}

export const ICONE_AUTRE = 'M10 4a6 6 0 1 0 0 12a6 6 0 0 0 0-12M10 10h.01';

const regie = (id: string, nom: string, icone: string, idees: string[] = []): ModeleRegie => ({ id, nom, icone, idees });

export const REGIES: readonly ModeleRegie[] = [
  regie('son', 'Son', 'M3 8v4h3l4 3V5L6 8zM13 7.5a4 4 0 0 1 0 5M15.5 5a7.5 7.5 0 0 1 0 10', ['Ouvrir micro', 'Mute', 'Reverb']),
  regie('lum', 'Lumière', 'M10 2v1.5M3.5 5l1 1M16.5 5l-1 1M7.5 13a4.5 4.5 0 1 1 5 0v2h-5zM8 18h4', ['Ambiance', 'Face', 'Noir plateau']),
  regie('vid', 'Vidéo', 'M2.5 4h15v10h-15zM7 17h6', ['Paroles', 'Titre', 'Lancer vidéo']),
  regie('cam', 'Caméra', 'M2.5 6h10v8h-10zM12.5 9l5-3v8l-5-3', ['Plan large', 'Gros plan', 'Public']),
  regie('pla', 'Plateau', 'M2.5 14h15M5 14v3M15 14v3M6.5 14V9.5h7V14', ['Installer', 'Dégager', 'Faire entrer']),
  regie('fx', 'Effets', 'M10 3v4M10 13v4M3 10h4M13 10h4M5 5l2.5 2.5M12.5 12.5L15 15M15 5l-2.5 2.5M7.5 12.5L5 15', ['Fumée', 'Confettis', 'Stop effets']),
  regie('mus', 'Musiciens', 'M7 15V5l9-2v10M7 15a2 2 0 1 1-4 0a2 2 0 0 1 4 0M16 13a2 2 0 1 1-4 0a2 2 0 0 1 4 0', ['En place', 'Intro', 'Fond musical']),
  regie('tra', 'Traduction', 'M3 4h14v9H9l-4 3v-3H3z', ['Ouvrir canal', 'Traduire', 'Pause']),
  regie('pro', 'Prompteur', 'M3 4h14v10H3zM6 8h8M6 11h5', ['Afficher texte', 'Paroles', 'Effacer']),
  regie('str', 'Streaming', 'M10 10h.01M6.5 6.5a5 5 0 0 0 0 7M13.5 6.5a5 5 0 0 1 0 7M4 4a8.5 8.5 0 0 0 0 12M16 4a8.5 8.5 0 0 1 0 12', ['Lancer direct', 'Écran pause', 'Titre']),
  regie('sec', 'Sécurité', 'M10 3l6 2v5c0 4-3 6-6 7c-3-1-6-3-6-7V5z', ['Accès scène', 'Allées libres', 'Escorte']),
];

export const modeleRegie = (idOuNom: string): ModeleRegie | undefined => {
  const cherche = idOuNom.trim().toLowerCase();
  return REGIES.find((r) => r.id === cherche || r.nom.toLowerCase() === cherche);
};

export interface TypeEvenement {
  nom: string;
  exemple: string;
  regies: string[];
}

export const TYPES_EVENEMENT: readonly TypeEvenement[] = [
  { nom: 'Concert', exemple: 'Concert de fin d’année', regies: ['Son', 'Lumière', 'Vidéo', 'Caméra', 'Plateau'] },
  { nom: 'Mariage', exemple: 'Mariage de…', regies: ['Cérémonie', 'Traiteur', 'Musique', 'Photo et vidéo', 'Décoration'] },
  { nom: 'Culte', exemple: 'Culte spécial', regies: ['Louange', 'Son', 'Vidéo', 'Accueil', 'Traduction'] },
  { nom: 'Conférence', exemple: 'Conférence annuelle', regies: ['Son', 'Vidéo', 'Intervenants', 'Accueil', 'Traduction'] },
  { nom: 'Autre', exemple: 'Nom de l’événement', regies: ['Son', 'Accueil'] },
];

export interface TypeSequence {
  nom: string;
  duree: number;
  /** Consignes proposées, par nom de régie. */
  consignes: Record<string, string[]>;
}

export const TYPES_SEQUENCE: readonly TypeSequence[] = [
  { nom: 'Louange', duree: 20, consignes: { son: ['Ouvrir micros chorale', 'Reverb chant'], lum: ['Ambiance douce'], vid: ['Paroles à l’écran'], cam: ['Plan large', 'Gros plan soliste'] } },
  { nom: 'Prise de parole', duree: 10, consignes: { son: ['Ouvrir micro orateur', 'Pas de reverb'], lum: ['Face chaude'], vid: ['Titre et nom'], cam: ['Plan taille orateur'] } },
  { nom: 'Transition', duree: 5, consignes: { son: ['Mute micros'], lum: ['Ambiance douce'], vid: ['Visuel en boucle'], cam: ['Plan large'] } },
  { nom: 'Prestation artiste', duree: 30, consignes: { son: ['Ouvrir micro artiste', 'Retours in-ear'], lum: ['Beams dynamiques'], vid: ['Live et visuels'], cam: ['Gros plan artiste', 'Plan public'] } },
  { nom: 'Vidéo', duree: 5, consignes: { son: ['Mute micros', 'Son de la vidéo'], lum: ['Noir plateau'], vid: ['Lancer vidéo'], cam: ['Plan public'] } },
  { nom: 'Séquence vide', duree: 10, consignes: {} },
];
