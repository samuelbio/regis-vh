import type { Route, Routes } from '@angular/router';

const ECRANS: Routes = [
  { path: '', pathMatch: 'full', loadComponent: () => import('./ecrans/aiguillage').then((m) => m.Aiguillage) },
  { path: 'equipe', title: 'Équipe', loadComponent: () => import('./ecrans/equipe').then((m) => m.Equipe) },
  { path: 'preparer', title: 'Préparer', loadComponent: () => import('./ecrans/preparer').then((m) => m.Preparer) },
  { path: 'live', title: 'Live', loadComponent: () => import('./ecrans/live/live').then((m) => m.Live) },
  { path: 'suivre', title: 'Suivre', loadComponent: () => import('./ecrans/suivre').then((m) => m.Suivre) },
];
const evenement = (path: string): Route => ({ path, loadComponent: () => import('./ecrans/evenement').then((m) => m.EvenementOuvert), children: ECRANS });

export const ROUTES: Routes = [
  { path: '', pathMatch: 'full', title: 'EventFlow Pro', loadComponent: () => import('./ecrans/evenements').then((m) => m.Evenements) },
  // Sans clé : l'appareil qui héberge. Avec clé : le lien personnel de quelqu'un.
  evenement('e/:id'),
  evenement('r/:id/:cle'),
  { path: '**', redirectTo: '' },
];
