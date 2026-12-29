import type { Contexte } from './commandes';
import { creerEvenement, idDepuisNom } from './creation';
import type { Evenement, Id } from './modele';

/** Un concert fictif, pour essayer l'application tout de suite. */
export function exempleConcert(id: Id, ctx: Contexte, createur?: string): Evenement {
  const e = creerEvenement({ id, nom: 'Concert Milo (exemple)', type: 'Concert', lieu: 'Parc des Expositions', debut: 16 * 60, createur, regies: ['Son', 'Lumière', 'Vidéo', 'Caméra', 'Plateau', 'Musiciens'] }, ctx);
  const equipe: [string, string][] = [['Karim', 'Son'], ['Awa', 'Lumière'], ['Inès', 'Vidéo'], ['Yann', 'Caméra'], ['Moussa', 'Plateau'], ['Léa', 'Musiciens']];
  const s = (n: number, nom: string, duree: number, consignes: Record<string, string[]>) => ({ id: `s${n}`, nom, duree, consignes });
  return {
    ...e,
    personnes: [...e.personnes, ...equipe.map(([prenom], i) => ({ id: `p${i + 1}`, prenom, contact: '', roles: [], invitation: 'aucune' as const, cle: ctx.nouvelleCle() }))],
    affectations: Object.fromEntries(equipe.map(([, regie], i) => [idDepuisNom(regie), `p${i + 1}`])),
    sequences: [
      s(1, 'Ouverture', 5, { son: ['HF MC ouvert (Ch 01)', 'Jingle à −10 dB'], lum: ['Wash bleu et contre, 50 %'], vid: ['Logo du concert'], cam: ['Plan large', 'Cam 2 suit le MC'] }),
      s(2, 'Mot de bienvenue', 10, { son: ['HF MC (Ch 01)', 'Pas de reverb'], lum: ['Face chaude 3200 K'], vid: ['MC en incrustation, titre'], cam: ['Cam 1 taille MC', 'Cam 3 public'] }),
      s(3, 'Lounge 1', 20, { son: ['Micros chorale (Ch 11–20)', 'Reverb 25 %'], lum: ['Bleu et violet, beams lents'], vid: ['Paroles', 'Fond dynamique'], cam: ['Plan large', 'Cam 2 soliste'] }),
      s(4, 'Transition', 5, { son: ['Mute Ch 11–20', 'Ouvrir ligne Milo (Ch 02)'], lum: ['Ambiance ambre, douce'], vid: ['Visuel artiste Milo en boucle'], cam: ['Plan large'], pla: ['Préparer l’entrée de Milo'] }),
      s(5, 'Milo, partie 1', 45, { son: ['HF Milo (Ch 02), in-ear', 'Reverb 30 %'], lum: ['Beams dynamiques, 80 %'], vid: ['Live et visuels, titres'], cam: ['Cam 1 gros plan', 'Cam 4 grue'], pla: ['Faire entrer Milo', 'Dégager l’avant-scène'], mus: ['Musiciens en place', 'Intro'] }),
      s(6, 'Ministère', 35, { son: ['Nappe piano'], lum: ['Ambiance douce'], vid: ['Fond sobre'] }),
      s(7, 'Milo, partie 2', 90, { son: ['HF Milo (Ch 02), in-ear'], lum: ['Beams dynamiques'], vid: ['Live et visuels'], cam: ['Cam 1 gros plan'], mus: ['Reprise'] }),
      s(8, 'Final', 30, { son: ['Tous micros ouverts'], lum: ['Plein feu'], vid: ['Logo du concert'], cam: ['Plan large public'], pla: ['Faire monter toute l’équipe'] }),
    ],
  };
}
