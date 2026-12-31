# Workflow envisagé : une spec, une PR

Proposition, rien n'est encore implémenté ni testé. Nouveau workflow GitHub
Actions, en série, **sans agent pilote** : la skill `/implement-spec` n'est pas
utilisée, l'Orchestrator est GitHub Actions. Vocabulaire :
[factory-glossary.md](factory-glossary.md).
`agent-implement-spec.yml` (l'original de Matt Pocock) reste intact. Le
déclencheur doit être un label différent du sien (nom à confirmer :
`agent:spec-integration`).

**Avant de poser le label sur la Spec, toujours :** `/to-spec`, puis `/to-tickets` (vous y
validez le découpage et désignez les Human tickets). Le workflow n'a donc pas d'étape `decompose`.

## Schéma

```text
   /to-spec  -->  /to-tickets  -->  label sur la Spec (ou "Run workflow")
                                            |
                                            v
          +----------+
     +--->|  Survey  |  lit les Sub-tickets (logique d'orchestrateur, sans agent)
     |    +----+-----+
     |         |
     |         +-- aucun Sub-ticket --> arrêt, avec un message
     |         |
     |         +-- pas de notes ------> [ explore ]  Exploration notes (sur la Spec)
     |         |                             |
     |         |                             +--> Chain si succès
     |         |
     |         +-- un Ready ticket ---> [ implement ]
     |         |                          part de l'Integration branch
     |         |                          lit les Exploration notes
     |         |                          construit, puis relit et corrige
     |         |                          succès : push, label `agent:integrated`
     |         |                          échec  : Parked (`agent:blocked`)
     |         |                             |
     |         |                             +--> Chain
     |         |
     |         +-- plus de Ready -----> [ deliver ]  (conditions plus bas)
     |         |   ticket                 ouvre la Delivery PR en brouillon
     |         |                          pose `agent:review`
     |         |                             |
     |         |                             v
     |         |                          [ review ]  agent-review.yml, sur l'ensemble
     |         |                             |
     |         |                             v
     |         |                          Vous : relire et fusionner
     |         |                             |
     |         |                             v
     |         |                          GitHub ferme les Tickets livrés
     |         |
     |         +-- plus de Ready, mais un Parked --> arrêt, commentaire sur la Spec
     |
     +------- Chain (`gh workflow run`)
```

## Comment Survey lit les Tickets

| Besoin          | Source publiée par `/to-tickets`                                |
| --------------- | --------------------------------------------------------------- |
| Les Sub-tickets | sub-issues de la Spec                                           |
| Les Blockers    | dépendances natives GitHub, sinon section `## Blocked by`       |
| L'ordre         | ordre des sub-issues (Blockers en premier)                      |
| Done            | fermé, ou `agent:integrated`                                    |
| Ready ticket    | `ready-for-agent`, pas Done, pas Parked, tous ses Blockers Done |

Les **deux** formes de Blocker doivent être lues : avec des Blockers écrits en
texte seulement, un Ticket partirait trop tôt.

Le compteur natif `blocked_by` ne convient pas : un Blocker Integrated reste
ouvert. Survey lit la liste des Blockers de chaque Ticket
(`/issues/<n>/dependencies/blocked_by`) et vérifie que chacun est Done.

## Fermeture des Tickets : à la fusion de la Delivery PR

`implement` **ne ferme aucun Ticket**.

1. Après le push sur l'Integration branch, il pose `agent:integrated` sur le
   Sub-ticket, qui reste ouvert et ne sera pas reconstruit.
2. `deliver` écrit dans la Delivery PR un `Closes #<ticket>` par Sub-ticket
   livré, et `Closes #<spec>` seulement s'il ne reste aucun autre Sub-ticket
   ouvert.
3. À la fusion dans `main`, GitHub ferme les issues citées.

Si la PR est fermée sans fusion, tout reste ouvert. Pour refaire un Ticket :
retirer son code de l'Integration branch et son label `agent:integrated`. Ou
supprimer la branche et retirer le label de tous les Tickets.

Un Ticket fermé à la main est aussi Done.

## Human tickets

Déploiement, accord à donner, action sur un serveur, vérification du lendemain :
ces Sub-tickets reçoivent `ready-for-human` **à la place de** `ready-for-agent`,
quand vous validez le découpage. Aucun Run ne les prend.

- `deliver` ouvre une Delivery PR quand il n'y a plus de Ready ticket, qu'aucun
  Agent ticket n'est Parked, et que du code Integrated n'est pas encore livré.
- Un Agent ticket dont le Blocker est un Human ticket part dans une **Delivery PR
  suivante** : vous fusionnez la première, faites votre Ticket, le fermez, puis
  relancez le workflow.
- L'Integration branch de la PR suivante repart de `main` à jour.
- Une Spec peut donc donner plusieurs Delivery PR. Un Human ticket sans code
  n'en donne pas.
- Un Human ticket qui n'est le Blocker d'aucun autre ne retarde pas la PR. S'il
  doit avoir lieu en cours de série, faites-en un Blocker des Tickets suivants.

## Labels : qui les pose, et quand

### Sur la Spec

| Moment                | Label                                      | Posé par   |
| --------------------- | ------------------------------------------ | ---------- |
| publication           | `ready-for-agent`                          | `/to-spec` |
| lancement du workflow | `agent:spec-integration` (nom à confirmer) | vous       |
| fusion de la PR       | aucun changement, l'issue est fermée       | GitHub     |

### Sur les Sub-tickets

| Moment                   | Ajouté                               | Retiré              | Par                            |
| ------------------------ | ------------------------------------ | ------------------- | ------------------------------ |
| publication              | `ready-for-agent`                    |                     | `/to-tickets`                  |
| validation, Human ticket | `ready-for-human`                    | `ready-for-agent`   | `/to-tickets`, à votre demande |
| début d'`implement`      | `agent:in-progress`                  |                     | workflow                       |
| succès, après le push    | `agent:integrated`                   | `agent:in-progress` | workflow                       |
| échec                    | `agent:blocked`                      | `agent:in-progress` | workflow                       |
| nouvel essai             |                                      | `agent:blocked`     | vous, puis relance à la main   |
| fusion de la PR          | aucun changement, l'issue est fermée |                     | GitHub                         |

La Delivery PR reçoit `agent:review` à sa création (`deliver`).

`agent:queued` n'est pas repris : un Ticket ouvert sans autre label `agent:*`
est en attente.

À créer avant le premier essai : `ready-for-agent`, `ready-for-human`, `agent:spec-integration` et
`agent:integrated`, absents du dépôt. Les autres existent.

## Différences avec l'original

|                    | Original                  | Nouveau                                                |
| ------------------ | ------------------------- | ------------------------------------------------------ |
| Sub-tickets        | créés par `decompose`     | créés par vous avec `/to-tickets`                      |
| Explore            | refait à chaque Ticket    | une fois par Spec, Exploration notes partagées         |
| Départ d'un Ticket | `main`                    | pointe de l'Integration branch `agent/spec-<n>`        |
| PR                 | une par Ticket            | Delivery PR : une par Spec, plus après un Human ticket |
| Revue              | sur chaque PR, après coup | courte par Ticket, puis sur l'ensemble                 |
| Cron               | toutes les 15 min         | aucun (relance à la main)                              |

Comme les Tickets passent un par un, il n'y a pas de conflit entre eux. Un
conflit reste possible avec `main` si elle avance pendant la série.

## Ce qu'on perd sans agent pilote

- Personne ne pilote : le script applique des règles fixes.
- Une découverte d'un Run ne passe au suivant que si l'agent l'écrit dans les
  Exploration notes.
- Un Ticket Parked attend une intervention humaine.

## Reporté : l'observabilité

Les sessions des agents ne sont pas conservées : le dépôt reste public, et un
artefact y serait téléchargeable par d'autres. `/retro` ne pourra donc pas les
relire. Il reste la sortie dans les logs Actions, visibles eux aussi.

## Points ouverts

- [ ] `agent-review.yml` retrouve-t-il bien la Spec depuis la PR ?
- [ ] Sa limite de 30 minutes suffit-elle pour une grosse PR ?
- [ ] Premier essai sur une Spec de 2 ou 3 Sub-tickets.
