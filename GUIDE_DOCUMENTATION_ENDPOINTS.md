# Fonctionnement exact de la Documentation, des Endpoints et de leur Évaluation

Ce document décrit en détail le fonctionnement technique du système de documentation du **Portail Dev Shoya** (basé sur `api/src/endpoints/`, `api/src/integrations/`, `api/src/docs/` et `api/src/dashboard/`).

---

## 1. Comment sont générés les endpoints ?

Il existe **deux façons** de créer ou mettre à jour des endpoints dans le portail.

### A. Voie 1 : Création manuelle (« Design-first »)
Avant même de coder, le Lead Dev ou un développeur crée la fiche dans le portail (`POST /api/endpoints`) :
- L'endpoint est créé dans une **Section** d'un **Projet**, avec sa `method` (`GET`, `POST`, `PUT`, `PATCH`, `DELETE`), son `path` normalisé (commençant par `/`), sa `version` (par défaut `v1`) et son `title`.
- Son statut initial est **`PLANNED`** (« Planifié »).
- On peut déjà y attacher des paramètres (`PATH`, `QUERY`, `HEADER`, `BODY`, `RESPONSE`), des exemples (`REQUEST`, `RESPONSE_SUCCESS`, `RESPONSE_ERROR`), des codes d'erreur et une ou plusieurs **tâches** (`taskId` / `taskIds`).

### B. Voie 2 : Génération / Synchronisation automatique depuis Swagger (OpenAPI 3)
Après un déploiement ou un build CI (ex. via `ci/portail-dev.yml` et `ci/export-openapi.ts`), le pipeline envoie le fichier `openapi.json` vers :
```http
POST /api/integrations/openapi?environment=production&commit=<SHA>
X-Project-Token: <apiToken_du_projet>
```

Le backend (`IntegrationsController.openapi` + `parseOpenApi`) traite chaque route du Swagger :
1. **Normalisation des chemins** : les paramètres `:id` sont convertis au format `{id}` (ex. `/users/:id` → `/users/{id}`).
2. **Cas 1 — L'endpoint n'existe pas encore dans le portail** :
   - Il est créé automatiquement dans la section portant le nom du premier `tag` Swagger (ou `"Importé depuis Swagger"` par défaut).
   - Son statut initial est **`IN_PROD`** (si `environment` vaut `production` ou `prod`, avec `prodAt = maintenant`) ou **`IN_TEST`** (sinon).
   - Il est marqué `inOpenApi: true` et `openApiDrift: { unplanned: true }` (signalé comme **non planifié**).
3. **Cas 2 — L'endpoint existe déjà dans le portail** :
   - **Paramètres** : Swagger fait foi pour la structure technique (`location`, `name`, `type`, `required`, `constraints`, `defaultValue`), mais **les descriptions rédigées à la main dans le portail sont conservées**.
   - **Exemples** : les exemples `REQUEST` et `RESPONSE_SUCCESS` du Swagger sont ajoutés uniquement s'il n'en existe pas déjà et s'ils ne contiennent pas de secrets (`findSecrets`).
   - **Détection de dérive (`diffParams`)** : si des paramètres ont été ajoutés, supprimés ou modifiés, `openApiDrift` enregistre le diff et, si la fiche était `PUBLISHED`, son état de relecture repasse automatiquement en **`DRAFT`** pour obliger à relire la doc.
   - Le statut avance vers `IN_PROD` (si prod) ou `IN_TEST` (sinon), sans jamais reculer.
4. **Cas 3 — L'endpoint a disparu du Swagger** :
   - Tout endpoint qui avait `inOpenApi: true` et n'est plus dans `openapi.json` (hors `DEPRECATED`) passe à `inOpenApi: false` avec `openApiDrift: { removedFromCode: true }`.

---

## 2. Endpoint en production vs pas en production

Chaque endpoint suit un cycle de vie ordonné dans `api/src/endpoints/lifecycle.ts` :

```text
PLANNED  ──▶  IN_DEV  ──▶  IN_TEST  ──▶  IN_PROD  ──▶  DOCUMENTED
                                                        (ou DEPRECATED)
```

| Critère | Pas en production (`PLANNED`, `IN_DEV`, `IN_TEST`) | En production (`IN_PROD`, `DOCUMENTED`) |
| :--- | :--- | :--- |
| **Date `prodAt`** | `null` | Renseignée lors du passage en `IN_PROD` |
| **Comment y arriver ?** | Création manuelle (`PLANNED`), branche/push GitHub (`IN_DEV`), ouverture de PR (`IN_TEST`), import OpenAPI non-prod (`IN_TEST`). | Webhook GitHub `deployment_status` (`state=success` sur `production`/`prod`), import OpenAPI avec `environment=production`/`prod`, ou forçage Admin/Lead. |
| **Peut devenir `DOCUMENTED` ?** | **Non.** Une fiche complète et publiée mais pas encore en prod reste `IN_TEST` (ou son statut courant). | **Oui**, dès que `completeness === 100` et `reviewState === 'PUBLISHED'`. |
| **Alertes Tableau de bord** | Aucune alerte de retard doc. | Si `status === 'IN_PROD'` (donc pas encore `DOCUMENTED`) : alerte `undocumented` (`warning`), qui passe en `undocumented_late` (`critical`) après `docDelayHours` (**48 h** par défaut). |
| **Visibilité Lecteur (`READER`)** | Invisible tant qu'aucune version n'a été publiée (`EndpointVersion`). | Visible dans `/api/docs/tree` dès qu'au moins une version a été publiée (le lecteur voit toujours la dernière version publiée figée). |

---

## 3. Comment fonctionne la santé de la documentation (`docHealth`) ?

La santé de la documentation d'un projet est calculée en temps réel dans `DashboardController.overview` (`GET /api/dashboard`).

Soit `total` le nombre d'endpoints du projet **hors `DEPRECATED`** (`mine.length - counts.DEPRECATED`) :

- **`completed` (%)** : pourcentage d'endpoints au statut **`DOCUMENTED`** :
  $$\text{completed} = \text{round}\left(\frac{\text{DOCUMENTED}}{\text{total}} \times 100\right)$$
- **`inProgress` (%)** : pourcentage d'endpoints en cours de cycle (**`IN_DEV` + `IN_TEST` + `IN_PROD`**) :
  $$\text{inProgress} = \text{round}\left(\frac{\text{IN\_DEV} + \text{IN\_TEST} + \text{IN\_PROD}}{\text{total}} \times 100\right)$$
- **`notStarted` (%)** : le reste (endpoints **`PLANNED`**) :
  $$\text{notStarted} = \max(0,\ 100 - \text{completed} - \text{inProgress})$$
- **`designFirstPct` (%)** : part des endpoints qui avaient été planifiés avant d'apparaître dans Swagger :
  $$\text{designFirstPct} = \text{round}\left(\frac{\text{total} - \text{unplanned}}{\text{total}} \times 100\right)$$

### Exemple chiffré de santé documentation
Un projet **NovaPay** possède **10 endpoints actifs** (et 1 `DEPRECATED` ignoré) :
- `2` sont `PLANNED`
- `1` est `IN_DEV`, `1` est `IN_TEST`, `2` sont `IN_PROD` (soit `4` en cours)
- `4` sont `DOCUMENTED`
- `1` des endpoints a été créé automatiquement par Swagger sans avoir été planifié (`unplanned = 1`).

Résultat retourné par l'API :
- `docHealth.completed` = **40 %** (`4 / 10`)
- `docHealth.inProgress` = **40 %** (`4 / 10`)
- `docHealth.notStarted` = **20 %** (`100 - 40 - 40`)
- `designFirstPct` = **90 %** (`(10 - 1) / 10`)

---

## 4. Comment fonctionne la liaison des tâches avec les endpoints ?

La liaison repose sur une relation **plusieurs-à-plusieurs (`N:N`)** via la table `TaskEndpoint` :
- Une tâche peut concerner un ou plusieurs endpoints (ex. `NOVA-42` crée `POST /payments/refund` et modifie `GET /payments/{id}`).
- Un endpoint peut être lié à plusieurs tâches successives.
- La liaison se fait lors de la création ou modification d'un endpoint (`taskId` ou `taskIds` sur `POST /api/endpoints` et `PATCH /api/endpoints/:id`).

### Double effet de la liaison

#### A. De GitHub / Tâche → vers l'Endpoint
Quand un webhook GitHub arrive sur une branche nommée `NOVA-42-remboursement` :
1. Le portail retrouve la tâche `NOVA-42` et tous ses endpoints liés.
2. **Création de branche / Push** : les endpoints liés avancent vers **`IN_DEV`**.
3. **Ouverture de Pull Request** (non-draft) : les endpoints liés avancent vers **`IN_TEST`**.
4. **Déploiement réussi en production** (`deployment_status: success` sur `production`/`prod`, ou import OpenAPI en prod) : toutes les tâches `MERGED` du projet font avancer leurs endpoints liés vers **`IN_PROD`**.

#### B. De l'Endpoint → vers la Tâche (« Pas documenté = Pas terminé »)
La méthode `LifecycleService.syncTask(taskId)` applique la règle métier clé du portail :
- Quand la PR est fusionnée sur GitHub, la tâche passe au statut **`MERGED`**.
- **Si la tâche n'a aucun endpoint lié** : elle passe immédiatement à **`DONE`**.
- **Si la tâche a des endpoints liés** :
  - Elle reste **`MERGED`** tant qu'au moins un de ses endpoints n'est pas `DOCUMENTED` (ou `DEPRECATED`).
  - Dès que **tous** ses endpoints liés atteignent `DOCUMENTED`, la tâche passe automatiquement à **`DONE`**.
  - Inversement, si un endpoint `DOCUMENTED` est modifié et repasse en `DRAFT` (donc redevient `IN_PROD`), la tâche repasse automatiquement de `DONE` à **`MERGED`**.

---

## 5. Comment se fait l'évaluation des endpoints ?

L'évaluation d'un endpoint combine **deux dimensions** : son **score de complétude technique (`completeness`)** et sa **validation éditoriale (`reviewState`)**.

### A. Le score de complétude (`completeness`, de 0 % à 100 %)
Calculé automatiquement par `completeness()` (`api/src/endpoints/lifecycle.ts`) sur **5 critères** (chaque critère validé vaut **20 %**) :

| # | Critère évalué | Condition pour être validé (`ok: true`) |
| :---: | :--- | :--- |
| 1 | **Description fonctionnelle** | `description` renseignée et d'au moins **20 caractères** (après `.trim()`). |
| 2 | **Paramètres décrits** | Validé par défaut (ou liste de paramètres renseignée). |
| 3 | **Exemple de requête** | La méthode est `GET` **ou** il existe au moins un exemple de type `REQUEST`. |
| 4 | **Exemple de réponse succès** | Il existe au moins un exemple de type `RESPONSE_SUCCESS`. |
| 5 | **Exemple de réponse d'erreur** | Il existe au moins un exemple de type `RESPONSE_ERROR`. |

> **Sécurité sur les exemples (`PUT /api/endpoints/:id/examples`)** : le JSON est formaté et analysé par `findSecrets()`. Tout exemple contenant un vrai token ou secret (clé Stripe, JWT, jeton GitHub, etc.) est **bloqué**.

### B. Le workflow de relecture et publication (`reviewState`)
1. **`DRAFT`** (Brouillon) : état initial lors de la rédaction ou après toute modification d'une fiche déjà publiée (y compris lors d'une dérive détectée par Swagger).
2. **`IN_REVIEW`** (En relecture) : le développeur soumet sa fiche via `POST /api/endpoints/:id/submit`. Une alerte `review` apparaît pour le responsable doc.
3. **`PUBLISHED`** (Publié) : un relecteur autorisé (`ADMIN`, `LEAD` ou permission `endpoints.publish`) valide la fiche via `POST /api/endpoints/:id/publish`.
   - Un **snapshot figé (`EndpointVersion`)** est créé (numéro incrémenté `v1`, `v2`, etc.) et apparaît dans le **Changelog** (`/api/docs/changelog`).
   - C'est cette version figée que les utilisateurs `READER` consultent dans la documentation.

### C. Condition finale pour passer au statut `DOCUMENTED`
À chaque modification, soumission, publication ou déploiement, `LifecycleService.refresh(endpointId)` vérifie :

```ts
const documented = e.reviewState === 'PUBLISHED' && score === 100 && !!e.prodAt;
```

**Exemples concrets d'évaluation :**
- **Exemple 1** : `POST /payments/refund` a une description de 45 car., un exemple `REQUEST` et un exemple `RESPONSE_SUCCESS`, mais pas d'exemple `RESPONSE_ERROR`.
  - Score = `4 / 5` = **80 %** (`missing: ["Exemple de réponse d'erreur"]`).
  - Même s'il est en prod (`prodAt != null`) et publié, il reste **`IN_PROD`**.
- **Exemple 2** : On ajoute l'exemple `RESPONSE_ERROR` (`400 Bad Request`).
  - Score = **100 %**.
  - Mais comme la fiche vient d'être modifiée, `reviewState` est repassé à **`DRAFT`**. L'endpoint reste **`IN_PROD`** jusqu'à soumission + publication.
- **Exemple 3** : Le Lead valide et publie (`reviewState = 'PUBLISHED'`), `score = 100 %`, et l'endpoint est en production (`prodAt != null`).
  - L'endpoint passe immédiatement à **`DOCUMENTED`**, `documentedAt` est enregistré, et les tâches `MERGED` associées passent à **`DONE`**.
