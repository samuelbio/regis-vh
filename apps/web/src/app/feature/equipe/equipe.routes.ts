import type { Routes } from '@angular/router';
import { Equipe } from './equipe';
import { EquipeStore } from './equipe.store';

export default [{ path: '', component: Equipe, providers: [EquipeStore] }] satisfies Routes;
