import type { Contexte } from './commandes';
import { creerEvenement, idDepuisNom } from './creation';
import { TEINTES } from './creneau';
import type { Evenement, Id, Sequence } from './modele';

/** Un concert fictif, pour essayer l'application tout de suite. */
export function exempleConcert(id: Id, ctx: Contexte, createur?: string): Evenement {
  const e = creerEvenement({ id, nom: 'Concert Milo (exemple)', type: 'Concert', lieu: 'Parc des Expositions', debut: 16 * 60, createur, regies: ['Son', 'Lumière', 'Vidéo', 'Caméra', 'Plateau', 'Musiciens', 'Com'] }, ctx);
  const equipe: [string, string][] = [['Karim', 'Son'], ['Awa', 'Lumière'], ['Inès', 'Vidéo'], ['Yann', 'Caméra'], ['Moussa', 'Plateau'], ['Léa', 'Musiciens'], ['Chloé', 'Com']];
  /** Une consigne s'écrit « texte », ou [texte, début], ou [texte, début, fin]. */
  type Courte = string | [string, number, number?];
  const s = (n: number, nom: string, duree: number, regies: Record<string, Courte[]>): Sequence => ({
    id: `s${n}`, nom, duree, teinte: (n - 1) % TEINTES,
    consignes: Object.fromEntries(Object.entries(regies).map(([regie, liste]) => [regie, liste.map((c, i) => {
      const [texte, debut = 0, fin = null] = typeof c === 'string' ? [c] : c;
      return { id: `${regie}-${i + 1}`, texte, debut, fin };
    })])),
  });
  return {
    ...e,
    personnes: [...e.personnes, ...equipe.map(([prenom], i) => ({ id: `p${i + 1}`, prenom, contact: '', roles: [], invitation: 'aucune' as const, cle: ctx.nouvelleCle() }))],
    affectations: Object.fromEntries(equipe.map(([, regie], i) => [idDepuisNom(regie), `p${i + 1}`])),
    sequences: [
      s(1, 'Ouverture', 5, { son: ['HF MC ouvert (Ch 01)', 'Jingle à −10 dB'], lum: ['Wash bleu et contre, 50 %'], vid: ['Logo du concert'], cam: ['Plan large', 'Cam 2 suit le MC'] }),
      s(2, 'Mot de bienvenue', 10, { son: ['HF MC (Ch 01)', 'Pas de reverb'], lum: ['Face chaude 3200 K'], vid: ['MC en incrustation, titre'], cam: ['Cam 1 taille MC', 'Cam 3 public'] }),
      s(3, 'Lounge 1', 20, { son: ['Micros chorale (Ch 11–20), reverb 25 %'], lum: [['Bleu et violet, beams lents', 0, 5], ['Baisser la salle', 5, 13], ['Plein feu', 13]], vid: ['Paroles', ['Fond dynamique', 0, 13], ['Fond fixe', 13]], cam: [['Plan large', 0, 8], ['Cam 2 soliste', 8]], com: [['Préparer les images', 0, 5], ['Afficher les images', 5, 13], ['Revenir au logo', 13]] }),
      s(4, 'Transition', 5, { son: ['Mute Ch 11–20', 'Ouvrir ligne Milo (Ch 02)'], lum: ['Ambiance ambre, douce'], vid: ['Visuel artiste Milo en boucle'], cam: ['Plan large'], pla: ['Préparer l’entrée de Milo'] }),
      s(5, 'Milo, partie 1', 45, { son: ['HF Milo (Ch 02), in-ear'], lum: ['Beams dynamiques, 80 %'], vid: [['Live et visuels', 0, 30], ['Titres', 30]], cam: [['Cam 1 gros plan', 0, 20], ['Cam 4 grue', 20]], pla: [['Faire entrer Milo', 0, 5], ['Dégager l’avant-scène', 5, 10]], mus: [['Intro', 0, 5]] }),
      s(6, 'Ministère', 35, { son: ['Nappe piano'], lum: ['Ambiance douce'], vid: ['Fond sobre'] }),
      s(7, 'Milo, partie 2', 90, { son: ['HF Milo (Ch 02), in-ear'], lum: ['Beams dynamiques'], vid: ['Live et visuels'], cam: ['Cam 1 gros plan'], mus: ['Reprise'] }),
      s(8, 'Final', 30, { son: ['Tous micros ouverts'], lum: ['Plein feu'], vid: ['Logo du concert'], cam: ['Plan large public'], pla: ['Faire monter toute l’équipe'] }),
    ],
  };
}
