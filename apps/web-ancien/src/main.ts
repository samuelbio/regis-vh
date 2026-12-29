import { bootstrapApplication } from '@angular/platform-browser';
import { provideRouter, withComponentInputBinding, withRouterConfig } from '@angular/router';
import { PASSERELLE } from './app/application/ports';
import { creerPasserelle, lireConfiguration } from './app/composition';
import { Racine } from './app/racine';
import { ROUTES } from './app/routes';

async function demarrer() {
  // Racine de composition : c'est ici, et seulement ici, qu'on choisit serveur local, Firebase ou appareil seul.
  const passerelle = await creerPasserelle(await lireConfiguration());
  await bootstrapApplication(Racine, {
    providers: [
      provideRouter(ROUTES, withComponentInputBinding(), withRouterConfig({ paramsInheritanceStrategy: 'always' })),
      { provide: PASSERELLE, useValue: passerelle },
    ],
  });
}

demarrer().catch((e) => {
  console.error(e);
  const p = document.createElement('p');
  p.className = 'panne';
  p.textContent = `EventFlow Pro n’a pas pu démarrer. ${e instanceof Error ? e.message : ''}`;
  document.body.replaceChildren(p);
});
