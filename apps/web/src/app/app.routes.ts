import type { Route, Routes } from '@angular/router';
import { EvenementLayout } from './layout/evenement-layout/evenement-layout';

/** Les écrans d'un événement ouvert. Chaque nouvelle feature s'ajoute ici. */
const ECRANS: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'preparer' },
  { path: 'equipe', title: 'Équipe', loadChildren: () => import('./feature/equipe/equipe.routes') },
  { path: 'preparer', title: 'Préparer', loadChildren: () => import('./feature/preparer/preparer.routes') },
];
const evenement = (path: string): Route => ({ path, component: EvenementLayout, children: ECRANS });

export const routes: Routes = [
  { path: '', pathMatch: 'full', title: 'EventFlow Pro', loadChildren: () => import('./feature/accueil/accueil.routes') },
  { path: 'rejoindre', title: 'Entrer avec un code', loadChildren: () => import('./feature/rejoindre/rejoindre.routes') },
  // Sans clé : l'appareil qui héberge. Avec clé : quelqu'un entré avec son code.
  evenement('e/:id'),
  evenement('r/:id/:cle'),
  { path: '**', redirectTo: '' },
];
