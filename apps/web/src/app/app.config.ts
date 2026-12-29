import { ApplicationConfig } from '@angular/core';
import { routes } from './app.routes';
import { provideCore } from './core/core';
import { creerPasserelle, lireConfiguration } from './core/evenement/passerelle.fabrique';

/** L'adaptateur (serveur local, Firebase ou appareil seul) est choisi avant le démarrage, d'après config.json. */
export async function creerAppConfig(): Promise<ApplicationConfig> {
  const passerelle = await creerPasserelle(await lireConfiguration());
  return { providers: [provideCore({ routes, passerelle })] };
}
