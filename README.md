# EventFlow Pro

Préparer et conduire un événement en direct : un régisseur lance le GO, chaque régie suit ses consignes sur son téléphone.

Le show avance au GO, jamais tout seul.

> **Reprise du front en cours.** `pnpm start` lance la nouvelle base : Mes événements, Équipe avec les codes, entrée avec un code, Préparer en Gantt : les séquences, leurs régies et le créneau de chaque consigne. La première version complète (Live, Suivre) reste disponible avec `pnpm ancien`. Les étapes sont suivies dans `.claude/skills/architecture-angular/SKILL.md`.

## Démarrer

Il faut Node 22.22.3 ou plus récent (ou 24.15 et plus). `node -v` pour vérifier.

```bash
pnpm install
pnpm start
```

Ouvre ensuite http://localhost:3000 et clique sur **Ouvrir l'exemple**.

## Répéter avec un téléphone

Ces écrans sont encore dans la première version : lance `pnpm ancien`.

1. Mets l'ordinateur et le téléphone sur le même Wi-Fi. Internet n'est pas nécessaire.
2. Dans **Équipe**, choisis une personne et scanne son QR code.
3. Dans **Préparer**, clique sur **Passer en live**, puis **Répéter**.
4. Appuie sur **GO**, ou sur la barre d'espace.

Au premier lancement, macOS peut demander d'autoriser les connexions entrantes : accepte, sinon les téléphones ne verront pas l'ordinateur. Certains Wi-Fi publics empêchent les appareils de se parler ; utilise alors ton routeur ou un partage de connexion.

Pour piloter depuis un téléphone ou une tablette, donne le rôle **Régisseur général** à la personne, puis ouvre son lien sur l'appareil.

## Changer de mode

Tout se joue dans `apps/web/public/config.json`. Relance `pnpm start` après un changement.

| Mode | Fichier | Usage |
| --- | --- | --- |
| Serveur local | `{ "mode": "serveur" }` | Le vrai show. Sans internet. Les données sont dans `donnees/eventflow.db`. |
| Appareil seul | `{ "mode": "appareil" }` | Démo dans plusieurs onglets d'un même navigateur. |
| Firebase | `{ "mode": "firebase", "firebase": { … } }` | À distance, en 4G. Demande internet. |

### Mettre Firebase en place

Dans la [console Firebase](https://console.firebase.google.com), dans cet ordre :

1. Crée un projet.
2. Crée une **Realtime Database**, région Belgique (`europe-west1`), en mode verrouillé.
3. Onglet **Règles** de la base : remplace tout par le contenu de `firebase/regles.json`, puis publie.
4. **Authentication**, méthode de connexion : active **Anonyme**.
5. Paramètres du projet : ajoute une application **Web**. Recopie ses valeurs dans `apps/web/public/config.json` et passe `mode` à `firebase`.

Relance `pnpm start`. Les événements du mode serveur ne sont pas recopiés dans Firebase.

Ces valeurs web ne sont pas secrètes : ce sont les règles qui protègent la base. Ne mets jamais ici une clé de « compte de service ».

Pour que les téléphones ouvrent le site de partout, mets-le en ligne. Le message copié dans **Équipe** contient cette adresse, `https://regis-app-bab4d.web.app`. `pnpm deployer` envoie le site et les règles de la base :

```bash
npx firebase-tools login   # une seule fois
pnpm deployer
```

À savoir dans ce mode :

- Un événement appartient au navigateur qui l'a créé. Vider ses données, ou changer d'ordinateur, fait perdre l'accès à la liste.
- Il n'y a pas encore de serveur pour vérifier les droits : quelqu'un de technique qui a reçu un code pourrait modifier tout l'événement. À garder pour les essais avec des gens de confiance.

## Architecture

Les dépendances vont toujours vers le domaine.

```
libs/domaine            Les règles du show. TypeScript pur, aucun import.
apps/serveur
  application           Cas d'usage et ports (DepotEvenements, Horloge…)
  infrastructure        Adaptateurs : SQLite, HTTP, WebSocket
apps/web/src/app         Piloté par événements (NgRx SignalStore)
  core                  Événements, store, port PasserelleEvenements et ses adaptateurs
  layout                Ouvre l'événement, montre la connexion et les erreurs
  ui, pattern           Composants partagés, sans ou avec le store
  feature               Un dossier par écran, isolé et lazy
apps/web-ancien         Première version du front, gardée comme référence
```

- **Une seule porte d'entrée** : `executer(evenement, commande, acteur, contexte)`. Le serveur local, Firebase et l'appareil seul appellent tous cette fonction. Les règles et les droits ne sont écrits qu'une fois.
- **Ajouter un mode** : écrire une classe qui respecte `PasserelleEvenements`, puis l'ajouter dans `passerelle.fabrique.ts`.
- **GO** : la commande porte la séquence attendue. Deux appuis, ou deux appareils en même temps, ne font avancer le show qu'une fois.
- **Heure** : chaque appareil se cale sur celle du serveur. Le décompte est le même partout et continue pendant une coupure.
- **Accès** : l'ordinateur qui héberge a tous les droits. Les autres entrent avec leur code personnel.
- **Vue mobile obligatoire** : chaque régie répond « Prêt » ou « Pas prêt » depuis son téléphone. Voir [Vues et connexions](docs/vues-et-connexions.md).

`outils/architecture.spec.ts` vérifie ces règles à chaque `pnpm test`.

## Commandes

| Commande | Effet |
| --- | --- |
| `pnpm start` | Compile et lance l'application sur le port 3000. `PORT=3001 pnpm start` pour en changer. |
| `pnpm ancien` | Lance la première version du front, sur le même port. |
| `pnpm dev` | Développement, avec rechargement, sur http://localhost:4200. Les téléphones ne s'y connectent pas. |
| `pnpm test` | Tests du domaine, du serveur, du front et de l'architecture. |
| `pnpm deployer` | Compile et met en ligne sur Firebase, avec les règles de la base. |
| `pnpm build` | Compile dans `dist/`. |

## Limites de cette version

- La nouvelle base ne remplace pas encore la première version pour un vrai show.
- Pas d'envoi automatique des codes : dans **Équipe**, on copie le message et on le colle dans un SMS ou WhatsApp.
- En `http` sur le réseau local, le navigateur ne peut pas empêcher un téléphone de se mettre en veille. Règle la veille sur « Jamais » pendant le show. Le passage en `https` est la prochaine étape technique.
- Le déroulé est figé pendant le live : on peut sauter, avancer une séquence et changer les consignes, mais pas en ajouter une.
- Pas encore testé sur un iPad ou une tablette Android réels.
