import { EnvironmentProviders, inject, provideBrowserGlobalErrorListeners, provideEnvironmentInitializer, Provider } from '@angular/core';
import { provideRouter, Routes, withAutoCleanupInjectors, withComponentInputBinding, withRouterConfig } from '@angular/router';
import { PASSERELLE, type PasserelleEvenements } from './evenement/evenement.passerelle';
import { EvenementStore } from './evenement/evenement.store';

export interface CoreOptions {
  routes: Routes;
  passerelle: PasserelleEvenements;
}

export function provideCore({ routes, passerelle }: CoreOptions): (Provider | EnvironmentProviders)[] {
  return [
    // 1. Angular
    provideBrowserGlobalErrorListeners(),
    provideRouter(
      routes,
      withComponentInputBinding(),
      withRouterConfig({ paramsInheritanceStrategy: 'always' }),
      // Un store de feature n'écoute plus les événements une fois sa page quittée.
      withAutoCleanupInjectors(),
    ),

    // 2. Infrastructure
    { provide: PASSERELLE, useValue: passerelle },

    // 3. Initialisation : le store du cœur écoute avant le premier événement.
    provideEnvironmentInitializer(() => void inject(EvenementStore)),
  ];
}
