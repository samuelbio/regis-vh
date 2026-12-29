import type { Routes } from '@angular/router';
import { Accueil } from './accueil';
import { AccueilStore } from './accueil.store';

export default [{ path: '', component: Accueil, providers: [AccueilStore] }] satisfies Routes;
