const p2 = (n: number) => String(n).padStart(2, '0');

/** 1002 minutes → 16:42 */
export const heureDeMinutes = (m: number) => `${p2(Math.floor(m / 60) % 24)}:${p2(((m % 60) + 60) % 60)}`;
/** Comprend 16:30, 16h30, 1630 et 16. Rend des minutes, ou `undefined`. */
export function lireHeure(texte: string): number | undefined {
  const m = /^\s*(\d{1,2})\s*(?:[:hH.]?\s*(\d{2})?)\s*$/.exec(texte);
  const h = Number(m?.[1]), min = Number(m?.[2] ?? 0);
  return m && h < 24 && min < 60 ? h * 60 + min : undefined;
}

export const heureCourte = (ms: number) => { const d = new Date(ms); return `${p2(d.getHours())}:${p2(d.getMinutes())}`; };
export const heureLongue = (ms: number) => `${heureCourte(ms)}:${p2(new Date(ms).getSeconds())}`;

/** 899 000 ms → 14:59, et +01:24 en dépassement. Au-delà d'une heure : 1:12:05. */
export function decompte(ms: number): string {
  // Arrondi vers le haut : 00:00 tombe pile à la fin, le « + » juste après.
  const s = Math.ceil(ms / 1000), a = Math.abs(s), h = Math.floor(a / 3600);
  return `${s < 0 ? '+' : ''}${h ? `${h}:` : ''}${p2(Math.floor((a % 3600) / 60))}:${p2(a % 60)}`;
}

export const ecartEnTexte = (minutes: number) => (minutes === 0 ? 'À l’heure' : `${minutes > 0 ? '+' : '−'}${Math.abs(minutes)} min`);
export const dureeEnTexte = (minutes: number) => (minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h ${p2(minutes % 60)}`);

/** Jour du calendrier, à l'heure de l'appareil : 2026-12-29 */
export const jourDe = (ms: number) => { const d = new Date(ms); return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`; };

const JOURS = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'];
const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];

export function dateEnTexte(iso: string): string {
  const d = new Date(`${iso}T12:00:00`);
  return iso && !Number.isNaN(d.getTime()) ? `${JOURS[d.getDay()]} ${d.getDate()} ${MOIS[d.getMonth()]} ${d.getFullYear()}` : 'Date à définir';
}
