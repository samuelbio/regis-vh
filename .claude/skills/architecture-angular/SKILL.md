---
name: architecture-angular
description: Architecture du front Angular d'EventFlow Pro (apps/web), pilotée par événements avec NgRx SignalStore. À lire avant de créer ou modifier un écran, un composant, un store, un événement, une route, un adaptateur ou un test dans apps/web, et avant de reprendre un écran de apps/web-ancien.
---

# Architecture du front EventFlow Pro

Angular 22, `@ngrx/signals` 22 (module `events`), Nx, Vitest. Ce skill couvre `apps/web`. Les règles du show restent dans `libs/domaine`, partagées avec le serveur.

## 1. Les règles

1. **Tout passe par un événement.** Un composant annonce ce qui s'est passé, un store réagit. Ni `patchState`, ni `withMethods`.
2. **Une règle du show s'écrit dans `libs/domaine`**, jamais dans le front : droits, calculs d'heures, enchaînement des séquences.
3. **Une feature n'importe jamais une autre feature.** On peut supprimer `feature/live/` et sa route sans rien casser d'autre.
4. **Toute feature est lazy**, chargée par son fichier de routes.
5. **On place le code au plus près de son usage**, et on remonte d'un seul niveau quand le partage est réel.

`outils/architecture.spec.ts` vérifie les règles 1 et 3, et le sens des dépendances, à chaque `npm test`.

## 2. Organisation

```text
apps/web/src/app/
├── app.ts, app.config.ts, app.routes.ts
├── core/                    # sans interface, rangé par domaine
│   ├── core.ts              # provideCore() : tous les providers globaux
│   └── evenement/
│       ├── evenement.events.ts       # evenementEvents (l'utilisateur), sessionEvents (le réseau)
│       ├── evenement.store.ts        # état, reducers, effets
│       ├── evenement.session.ts      # traduit la passerelle en événements
│       ├── evenement.passerelle.ts   # port
│       ├── passerelle.fabrique.ts    # choisit l'adaptateur d'après config.json
│       └── adaptateurs/              # serveur local, Firebase, appareil seul
├── layout/evenement-layout/ # ouvre l'événement de l'adresse, montre connexion et erreurs
├── ui/                      # composants génériques (à créer au premier besoin)
├── pattern/                 # composants reliés au store, partagés (à créer au premier besoin)
└── feature/
    ├── accueil/             # a son propre état : modèle d'une feature avec store
    └── preparer/            # lit le store du cœur : modèle d'une feature sans store
```

| Type | Peut importer |
| --- | --- |
| `app` | `core`, `layout`, routes des features |
| `layout` | `core`, `ui`, `pattern` |
| `feature` | `core`, `ui`, `pattern` |
| `pattern` | `core`, `ui` (pas un autre `pattern`) |
| `ui`, `core` | seulement eux-mêmes |

Tous peuvent importer `@eventflow/domaine`. Un composant `ui` reçoit tout par `input()` et répond par `output()` : aucune injection.

**Où mettre un composant ?** Utilisé par une seule feature : dans cette feature. Par plusieurs, sans store : `ui/`. Par plusieurs, avec store ou événements : `pattern/`.

## 3. Le flux

```text
composant ──evenementEvents.commandeDemandee──▶ EvenementStore ──▶ passerelle ──▶ serveur
    ▲                                                                                │ libs/domaine
    └────── signaux ◀── reducers ◀── sessionEvents.evenementRecu ◀───────────────────┘
```

Le serveur décide et renvoie l'événement complet à tous les appareils. Le front n'anticipe pas le résultat : il affiche ce qu'il reçoit.

**Deux groupes par domaine** : ce que fait l'utilisateur (`evenementEvents`, `accueilEvents`), et ce que répond l'extérieur (`sessionEvents`, `accueilApiEvents`). Seuls les stores envoient le second.

**Nommage** : un fait passé (`ouvert`, `commandeDemandee`, `listeRecue`), pas un ordre (`ouvrir`, `chargerListe`).

## 4. Agir sur le show

Les actions du show existent déjà : c'est le type `Commande` du domaine. On ne crée pas d'événement par bouton, on envoie la commande :

```ts
private readonly dispatch = injectDispatch(evenementEvents);

protected changerDuree({ id, duree }: Sequence, pas: -1 | 1): void {
  this.dispatch.commandeDemandee({ type: 'modifierSequence', sequenceId: id, duree: duree + pas });
}
```

Les droits s'affichent avec `store.peutPreparer()` et `store.peutPiloter()`. C'est du confort : le vrai contrôle est dans le domaine.

**Nouvelle commande**, dans `libs/domaine/src`, avec son test dans `domaine.spec.ts` :

1. `commandes.ts` : le type.
2. `validation.ts` : sa forme dans `FORMES`.
3. `droits.ts` : qui peut l'envoyer.
4. `executer.ts` (préparation) ou `direct.ts` (live) : la règle.

## 5. Store et effets

```ts
withReducer(
  on(accueilEvents.exempleDemande, () => ({ occupe: true, erreur: '' })),
  on(accueilApiEvents.demandeEchouee, ({ payload: erreur }) => ({ erreur, occupe: false })),
),
withEventHandlers((_, events = inject(Events), passerelle = inject(PASSERELLE)) => ({
  creerExemple$: events.on(accueilEvents.exempleDemande).pipe(
    exhaustMap(() => from(passerelle.creerExemple()).pipe(map((e) => accueilApiEvents.exempleCree(e)), catchError(echec))),
  ),
})),
```

- Un reducer est pur. Les appels, la navigation et les minuteries vont dans `withEventHandlers`.
- **`catchError` se place dans le flux interne.** Une erreur qui remonte coupe tous les effets du store.
- Un effet qui rend un événement l'envoie tout seul : pas de `dispatch` dans un effet.
- Valeur dérivée : `withComputed`, ou `computed` dans le composant si lui seul s'en sert.

| Opérateur | Quand |
| --- | --- |
| `switchMap` | La nouvelle demande remplace l'ancienne (charger, ouvrir une session) |
| `exhaustMap` | Ignorer les doubles clics (créer) |
| `mergeMap` | Ne jamais faire attendre (commandes du show, GO) |
| `concatMap` | L'ordre compte et l'attente est acceptable |

**Où déclarer le store ?** Partagé ou nécessaire dès le départ : `core/`, avec `providedIn: 'root'`. Propre à une feature : sans `providedIn`, dans les `providers` de sa route. `withAutoCleanupInjectors()` le détruit quand on quitte la page, et il cesse d'écouter.

**Un store n'écoute qu'une fois créé.** `EvenementStore` l'est au démarrage par `provideCore()`. Un composant injecte son store avant d'envoyer son premier événement.

`EvenementLayout` est le seul à envoyer `ouvert` et `quitte`.

## 6. Ajouter une feature

1. `feature/<nom>/<nom>.ts` : composant `ef-<nom>`, classe `<Nom>`.
2. Si elle a son propre état : `<nom>.events.ts`, puis `<nom>.store.ts` et son test.
3. `<nom>.routes.ts` :

```ts
export default [{ path: '', component: Accueil, providers: [AccueilStore] }] satisfies Routes;
```

4. Dans `app.routes.ts`, ajouter à `ECRANS` (écran d'un événement ouvert) ou à `routes` :

```ts
{ path: 'preparer', title: 'Préparer', loadChildren: () => import('./feature/preparer/preparer.routes') },
```

5. `npm test`, `npm run build`, puis essai à deux appareils : l'hôte et un lien personnel.

**Ajouter un mode de connexion** : une classe dans `adaptateurs/` qui respecte `PasserelleEvenements`, puis un `case` dans `passerelle.fabrique.ts`. Un adaptateur n'importe ni Angular ni NgRx.

## 7. Conventions

- Noms en français, textes affichés compris. Préfixe `ef-`.
- `inject()`, `input()`, `output()`, `@if`, `@for`. `OnPush` est le défaut d'Angular 22. `@Service()` pour un singleton.
- Styles : classes de `design-system/composants.css` et variables de `design-system/jetons.css`. Pas de couleur en dur.
- Accessibilité : vrai `<button>`, `aria-label` quand le texte ne suffit pas, `role="alert"` pour une erreur.
- Une phrase de commentaire quand le code ne dit pas pourquoi.

## 8. Tests

Les règles du show se testent dans `libs/domaine`. Un store se teste sans navigateur, avec une fausse passerelle : événement envoyé, puis état attendu. Modèle : `evenement.store.spec.ts`.

Tester au moins le succès, l'échec, et que le store écoute encore après un échec.

## 9. Reprise pas à pas

`apps/web-ancien` est la première version, complète. Elle sert de référence et se lance avec `npm run ancien`. On n'y ajoute rien, et `apps/web` n'en importe rien. On reprend le comportement, pas la structure.

| Écran ou fonction | Ancien fichier | Destination | État |
| --- | --- | --- | --- |
| Liste, ouverture de l'exemple | `ecrans/evenements.ts` | `feature/accueil` | Fait |
| Créer, supprimer, retrouver ses liens | `ecrans/evenements.ts`, `application/mes-liens.ts` | `feature/accueil` | À faire |
| Ouverture, connexion, erreurs | `ecrans/evenement.ts` | `layout/evenement-layout` | Fait |
| Menu Équipe / Préparer | `ui/entete.ts` | `layout/evenement-layout` | À faire |
| Déroulé et durées | `ecrans/preparer.ts` | `feature/preparer` | Fait |
| Séquences, régies, consignes | `ecrans/preparer.ts`, `ui/carte-regie.ts` | `feature/preparer` | À faire |
| Annuler | `application/evenement.store.ts` (`pile`) | `core/evenement` | À faire |
| Équipe et QR codes | `ecrans/equipe.ts`, `ui/lien-personnel.ts` | `feature/equipe` | À faire |
| Heure commune | `application/horloge.ts` | `core/horloge`, à partir de `store.decalage()` | À faire |
| Live et GO | `ecrans/live/` | `feature/live` | À faire |
| Suivi d'une régie, écran allumé | `ecrans/suivre.ts`, `application/ecran-allume.ts` | `feature/suivre` | À faire |
| Aiguillage selon le rôle | `ecrans/aiguillage.ts` | `app.routes.ts` ou `feature/aiguillage` | À faire |

Mettre ce tableau à jour à chaque étape. Quand tout est fait, supprimer `apps/web-ancien`, `outils/lancer-ancien.mjs` et le script `ancien`.
