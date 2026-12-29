# Vues et connexions

Qui ouvre quoi, qui envoie quoi. Ce document dit ce qui est décidé, et ce qui reste à coder.

## La règle

**Pendant le show, chaque personne qui tient une régie a la vue mobile ouverte sur son téléphone.** C'est là qu'elle dit « Prêt » ou « Pas prêt ». Sans cette vue, le régisseur pilote sans retour : elle fait partie du MVP, au même titre que le GO.

## Les vues

| Personne | Appareil | Vue | Elle peut |
| --- | --- | --- | --- |
| Tient une régie | Téléphone, obligatoire | Suivre | Lire ses consignes, voir le décompte et le GO, répondre Prêt ou Pas prêt |
| Régisseur général | Ordinateur ou tablette | Piloter, Équipe, Préparer | Lancer le GO, voir les réponses et les connexions, répondre à la place d'une régie jointe au casque |
| Organisateur | Ordinateur | Équipe, Préparer | Écrire le déroulé et inviter |

Chacun entre avec son code, et arrive directement sur sa vue. Quelqu'un qui a plusieurs casquettes arrive sur Piloter s'il est régisseur, sinon sur Suivre, et garde un menu pour changer.

Une personne qui tient deux régies répond une seule fois : sa réponse vaut pour les deux.

## L'état d'une régie

| État | D'où il vient | Chez le régisseur |
| --- | --- | --- |
| En attente | Le téléphone est connecté, pas encore de réponse | Gris |
| Prêt | La personne a appuyé | Vert |
| Pas prêt | La personne a appuyé | Rouge, son prénom est écrit sur le bouton GO |
| Hors ligne | Aucun téléphone connecté pour cette personne | Contour en pointillé |

- Une réponse vaut pour **la séquence suivante seulement**. Au GO, tout le monde repasse en attente.
- « Pas prêt » **ne bloque pas le GO**. Le régisseur décide toujours.
- Un « Prêt » déjà donné reste affiché si le téléphone se déconnecte ensuite.
- Un second appui sur la même réponse ne change rien. Pour changer d'avis, on appuie sur l'autre.

## Les connexions

```text
Régisseur ──séquences, consignes──▶ préparation ──ses consignes──▶ Téléphone
Régisseur ──GO, retour, ±1 min────▶ direct ───────GO, décompte───▶ Téléphone
Régisseur ◀──qui est prêt ou pas─── réponses ◀────Prêt, Pas prêt── Téléphone
Régisseur ◀──qui est hors ligne──── présence ◀────tout seul─────── Téléphone
```

Dans Firebase, les réponses ont **leur propre place, une ligne par régie**, à côté du direct :

```text
evenements/{id}/reponses/{regieId} = { sequenceId, reponse: "pret" | "pas-pret", le }
```

Pourquoi ne pas les garder dans `direct`, comme aujourd'hui (`prets`) :

- Dix téléphones peuvent répondre en même temps sans se gêner, ni gêner le GO.
- Chaque téléphone envoie une seule petite ligne : c'est ce qu'il faut en 4G.
- `sequenceId` rend une vieille réponse sans effet. Il n'y a rien à effacer au GO.

**Réseau coupé** : le décompte continue. La réponse est gardée et affichée « pas encore envoyée ». Au retour du réseau, elle part seulement si la séquence suivante est toujours la même.

## Ce qui change dans le code

| Où | Quoi |
| --- | --- |
| `libs/domaine` | `direPret` devient `repondre { sequenceId, regieIds, reponse }`. L'état d'une régie (en attente, prêt, pas prêt, hors ligne) est calculé ici. |
| `core/evenement` | Le port `PasserelleEvenements` reçoit et envoie les réponses. Les trois adaptateurs suivent. |
| `firebase/regles.json` | Règles pour `reponses/{regieId}`. |
| `feature/suivre` | La vue mobile. |
| `feature/live` | Les quatre états et le bouton GO. |
| `app.routes.ts` | L'arrivée sur la bonne vue après le code. Aujourd'hui, tout le monde arrive sur Préparer. |

Limite connue : tant qu'aucun serveur ne vérifie les codes, Firebase ne peut pas garantir qu'un téléphone répond seulement pour sa régie. L'application le contrôle, la base non.
