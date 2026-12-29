import type { Routes } from '@angular/router';
import { Rejoindre } from './rejoindre';
import { RejoindreStore } from './rejoindre.store';

export default [{ path: '', component: Rejoindre, providers: [RejoindreStore] }] satisfies Routes;
