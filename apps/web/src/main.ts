import { bootstrapApplication } from '@angular/platform-browser';
import { App } from './app/app';
import { creerAppConfig } from './app/app.config';

creerAppConfig()
  .then((config) => bootstrapApplication(App, config))
  .catch((e) => {
    console.error(e);
    const p = document.createElement('p');
    p.className = 'panne';
    p.textContent = `EventFlow Pro n’a pas pu démarrer. ${e instanceof Error ? e.message : ''}`;
    document.body.replaceChildren(p);
  });
