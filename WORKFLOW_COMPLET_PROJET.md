# Workflow Complet d'un Projet (Exemple de bout en bout)

Ce document retrace **pas à pas** le parcours complet d'une fonctionnalité dans le **Portail Dev Shoya**, de la création du projet jusqu'à la documentation publiée en production : **où passe chaque information, quel outil intervient, et ce qui se passe ensuite**.

---

## Contexte de l'exemple

- **Projet** : **NovaPay** (clé `NOVA`)
- **Dépôt GitHub** : `shoya-labs/novapay`
- **Développeur** : Kevin (`githubLogin: "kevin-dev"`)
- **Lead / Relecteur** : Sarah (`role: "LEAD"`)
- **Fonctionnalité à livrer** : Remboursement d'un paiement (`POST /payments/refund`)
- **Tâche** : `NOVA-42` — *« Implémenter le remboursement de paiement »*

---

## Vue d'ensemble du flux

```text
[1. Portail] Création Projet + Liaison GitHub + Tâche NOVA-42 + Endpoint PLANNED
      │
      ▼
[2. Git / GitHub] Branche NOVA-42-remboursement + Commits (Push)
      │  (Webhook via smee.io → /api/integrations/github/webhook)
      ▼
[3. Portail] Tâche NOVA-42 → IN_DEV  |  Endpoint POST /payments/refund → IN_DEV
      │
      ▼
[4. GitHub] Ouverture Pull Request #18 + Rédaction & Soumission de la fiche doc
      │  (Webhook PR opened → IN_TEST  |  Submit doc → IN_REVIEW)
      ▼
[5. GitHub] Merge de la PR #18 sur main
      │  (Webhook PR closed + merged → Tâche NOVA-42 passe à MERGED)
      ▼
[6. CI GitHub Actions] Déploiement Prod + Export Swagger (openapi.json)
      │  (Webhook deployment_status + POST /api/integrations/openapi?environment=production)
      ▼
[7. Portail] Endpoint → IN_PROD  |  Comparaison Swagger (drift / params)
      │
      ▼
[8. Portail] Relecture & Publication de la fiche (100 % + PUBLISHED + prodAt)
      │
      ▼
[9. Résultat Final] Endpoint → DOCUMENTED  |  Tâche NOVA-42 → DONE  |  Doc visible aux Readers
```

---

## Étape 1 : Initialisation dans le Portail Shoya

**Où ça se passe :** Interface Web du Portail (`api/src/projects/`, `api/src/tasks/`, `api/src/endpoints/`).

1. **Création du projet `NovaPay`** (clé `NOVA`) :
   - On renseigne `githubRepo: "shoya-labs/novapay"`.
   - Le portail génère un jeton unique `apiToken` pour ce projet (utilisé par la CI GitHub Actions).
   - Le développeur Kevin a son compte configuré avec `githubLogin: "kevin-dev"`.
2. **Création de la tâche `NOVA-42`** (statut initial : **`TODO`**).
3. **Approche Design-First — Planification de l'endpoint** (`POST /api/endpoints`) :
   - Section : `Paiements`
   - Méthode & URL : `POST /payments/refund`
   - Tâche liée : `NOVA-42` (enregistrée dans `TaskEndpoint`)
   - **Résultat immédiat :**
     - L'endpoint est créé au statut **`PLANNED`**.
     - Sa complétude est calculée (`completeness`).
     - L'indicateur `designFirstPct` du projet reste à **100 %** car l'endpoint a été planifié avant d'être codé.

---

## Étape 2 : Création de branche et Push sur GitHub

**Où ça se passe :** Poste de Kevin → GitHub → `smee.io` → `POST /api/integrations/github/webhook`.

1. Kevin crée sa branche en respectant la convention (`CODE-NUMERO-description`) :
   ```bash
   git checkout -b NOVA-42-remboursement
   ```
2. Il code l'endpoint dans NestJS, commit et pousse sur GitHub :
   ```bash
   git commit -m "NOVA-42: ajout route POST /payments/refund"
   git push -u origin NOVA-42-remboursement
   ```
3. **Ce qui se passe ensuite automatiquement :**
   - GitHub envoie les webhooks `create` et `push` vers `smee.io`, relayés vers `/api/integrations/github/webhook`.
   - Le portail vérifie la signature `x-hub-signature-256` avec `GITHUB_WEBHOOK_SECRET`.
   - `taskCodeFromBranch("NOVA-42-remboursement")` extrait **`NOVA-42`**.
   - La tâche `NOVA-42` passe de `TODO` à **`IN_DEV`**, sa date `lastActivity` est mise à jour et `github.push` est journalisé sous le nom de Kevin.
   - L'endpoint lié `POST /payments/refund` avance automatiquement de `PLANNED` à **`IN_DEV`**.

---

## Étape 3 : Ouverture de la Pull Request & Rédaction de la doc

**Où ça se passe :** GitHub (PR #18) + GitHub Actions + Portail Shoya.

1. Kevin ouvre la Pull Request **#18** sur GitHub (`NOVA-42-remboursement` → `main`).
2. **Contrôle CI (`ci/portail-dev.yml`)** :
   - Le job `nom-de-branche` appelle `GET /api/integrations/branch-check?branch=NOVA-42-remboursement` avec `X-Project-Token`.
   - Le portail confirme que `NOVA-42` existe bien dans le projet `NovaPay` → le check CI passe au vert.
3. **Webhook `pull_request` (`action: opened`)** :
   - Les sous-tâches de `NOVA-42` sont cochées automatiquement (`autoChecked: true`).
   - La tâche `NOVA-42` passe à **`IN_TEST`** (avec `prNumber: 18` et `prUrl`).
   - L'endpoint `POST /payments/refund` avance à **`IN_TEST`**.
4. **En parallèle, Kevin complète la fiche documentation dans le portail** :
   - Description fonctionnelle (> 20 caractères).
   - Paramètres `BODY` (`paymentId`, `amount`, `reason`).
   - 3 exemples JSON (sans secrets) : `REQUEST`, `RESPONSE_SUCCESS` (`200`), `RESPONSE_ERROR` (`400`).
   - Le score `completeness` passe à **100 %**.
   - Kevin clique sur **Soumettre pour relecture** (`POST /api/endpoints/:id/submit`) → `reviewState` passe à **`IN_REVIEW`**.

---

## Étape 4 : Merge de la Pull Request

**Où ça se passe :** GitHub → Webhook `pull_request` (`action: closed`, `merged: true`).

1. Sarah valide la revue de code et clique sur **Merge pull request** sur la PR #18.
2. **Ce qui se passe ensuite automatiquement :**
   - Le portail reçoit le webhook et passe `NOVA-42` au statut **`MERGED`**.
   - Le portail vérifie la règle *« pas documenté = pas terminé »* (`syncTask`) : comme `POST /payments/refund` n'est pas encore en production ni publié (`DOCUMENTED`), **`NOVA-42` reste à `MERGED`** (elle ne passe pas encore à `DONE`).

---

## Étape 5 : Déploiement en Production & Import Swagger (OpenAPI)

**Où ça se passe :** Pipeline CI/CD après le merge sur `main` → `POST /api/integrations/openapi`.

1. Le pipeline déploie l'API NovaPay en production.
2. GitHub envoie un `deployment_status` (`state: success`, `environment: production`), **et/ou** le job Swagger de `ci/portail-dev.yml` exécute `scripts/export-openapi.ts` puis envoie `openapi.json` au portail :
   ```bash
   curl -fsS -X POST "$PORTAIL_URL/api/integrations/openapi?environment=production&commit=$SHA" \
     -H "X-Project-Token: $PORTAIL_TOKEN" \
     -H "Content-Type: application/json" \
     --data-binary @openapi.json
   ```
3. **Ce qui se passe ensuite automatiquement :**
   - `POST /payments/refund` est reconnu dans `openapi.json` (`inOpenApi: true`).
   - Ses paramètres techniques sont synchronisés avec le code (tout en gardant les descriptions de Kevin).
   - S'il n'y a aucune différence entre le code et la fiche planifiée, `openApiDrift` reste propre. *(S'il y avait une différence, une alerte `drift` préviendrait le Lead.)*
   - L'endpoint passe au statut **`IN_PROD`** et sa date **`prodAt`** est enregistrée.
   - Le compteur d'alerte démarre : si la fiche n'est pas publiée sous `48 h` (`docDelayHours`), une alerte critique `undocumented_late` remontera au Lead.

---

## Étape 6 : Publication finale & Clôture automatique

**Où ça se passe :** Portail Shoya (`POST /api/endpoints/:id/publish`).

1. Sarah (Lead) voit dans son tableau de bord l'alerte `review` : *« POST /payments/refund attend une relecture »*.
2. Elle relit la fiche et clique sur **Publier** (`POST /api/endpoints/:id/publish`).
3. **Ce qui se passe ensuite en chaîne (`LifecycleService.refresh` + `syncTask`) :**
   1. Une version figée **v1** (`EndpointVersion`) est créée et ajoutée au **Changelog** (`/api/docs/changelog`).
   2. `reviewState` passe à **`PUBLISHED`**.
   3. Les 3 conditions sont réunies (`reviewState === 'PUBLISHED'` + `completeness === 100` + `prodAt !== null`) :
      ➜ L'endpoint `POST /payments/refund` passe au statut **`DOCUMENTED`**.
   4. La santé documentation (`docHealth.completed`) du projet **NovaPay** augmente.
   5. La tâche liée `NOVA-42` (qui était `MERGED`) vérifie que tous ses endpoints sont `DOCUMENTED` :
      ➜ `NOVA-42` passe automatiquement au statut **`DONE`** !
   6. Les utilisateurs ayant le rôle **`READER`** voient désormais la documentation officielle de `POST /payments/refund` (version `v1`) dans l'espace Documentation.

---

## Résumé des états à chaque étape

| Étape | Événement déclencheur | Statut Tâche (`NOVA-42`) | Statut Endpoint (`POST /payments/refund`) | État Doc (`reviewState`) |
| :--- | :--- | :---: | :---: | :---: |
| **1** | Planification dans le portail | `TODO` | `PLANNED` | `DRAFT` |
| **2** | Branche `NOVA-42-...` + `git push` | `IN_DEV` | `IN_DEV` | `DRAFT` |
| **3** | Ouverture PR #18 + Soumission doc | `IN_TEST` | `IN_TEST` | `IN_REVIEW` |
| **4** | Merge de la PR #18 sur `main` | `MERGED` | `IN_TEST` | `IN_REVIEW` |
| **5** | Déploiement Prod + Import OpenAPI | `MERGED` | `IN_PROD` (`prodAt` défini) | `IN_REVIEW` |
| **6** | Publication de la fiche (`completeness = 100 %`) | **`DONE`** | **`DOCUMENTED`** | **`PUBLISHED`** (v1) |
