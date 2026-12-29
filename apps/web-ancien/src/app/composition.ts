import type { Mode, PasserelleEvenements } from './application/ports';

export interface Configuration {
  mode: Mode;
  /** Objet fourni par la console Firebase. Obligatoire en mode « firebase ». */
  firebase?: Record<string, string>;
}

export async function lireConfiguration(): Promise<Configuration> {
  const r = await fetch('config.json', { cache: 'no-store' });
  if (!r.ok) throw new Error('Le fichier config.json est introuvable.');
  return r.json();
}

/** Chaque adaptateur n'est téléchargé que s'il sert. */
export async function creerPasserelle(c: Configuration): Promise<PasserelleEvenements> {
  switch (c.mode) {
    case 'serveur': return new (await import('./infrastructure/serveur-local.passerelle')).ServeurLocalPasserelle();
    case 'appareil': return new (await import('./infrastructure/appareil.passerelle')).AppareilPasserelle();
    case 'firebase':
      if (!c.firebase) throw new Error('Le mode Firebase demande une clé « firebase » dans config.json.');
      return new (await import('./infrastructure/firebase.passerelle')).FirebasePasserelle(c.firebase);
    default: throw new Error(`Mode inconnu dans config.json : ${c.mode}`);
  }
}
