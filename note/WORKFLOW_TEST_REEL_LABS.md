# Workflow Complet de Test en Conditions Réelles (Portail Labs `web_v2` + `api`)

Ce guide décrit **toutes les étapes concrètes** pour tester le **Portail Dev Shoya** (`api/` + `web_v2/`) en conditions réelles avec un vrai dépôt GitHub (par exemple votre projet de test `Shoya-Labs-Project-Test`) : de la connexion du dépôt jusqu'à la documentation complète des endpoints non documentés (`DOCUMENTED`) et la clôture automatique des tâches (`DONE`).

---

## 1. Comment documenter un endpoint non documenté dans le Labs ?

Dans le labs, un endpoint apparaît comme **non documenté** lorsqu'il est en statut `PLANNED`, `IN_DEV`, `IN_TEST` ou `IN_PROD` (avec un score `completeness < 100 %` ou `reviewState !== 'PUBLISHED'`).

### Les 5 éléments obligatoires pour atteindre `100 %` (`lifecycle.ts`)
1. **Description fonctionnelle** : au moins **20 caractères**.
2. **Paramètres** : décrits (`PATH`, `QUERY`, `HEADER`, `BODY`, `RESPONSE`).
3. **Exemple de requête (`REQUEST`)** : obligatoire pour toute méthode autre que `GET`.
4. **Exemple de réponse succès (`RESPONSE_SUCCESS`)** : au moins un exemple JSON (ex. `200` ou `201`).
5. **Exemple de réponse d'erreur (`RESPONSE_ERROR`)** : au moins un exemple JSON (ex. `400` ou `404`).

### Où le faire dans `web_v2` ?
1. Ouvrez **Documentation** dans le menu de gauche, puis sélectionnez votre projet.
2. Filtrez sur **« Documentation à traiter »** (ou ouvrez un endpoint dans l'arborescence).
3. Sur la fiche de l'endpoint, cliquez sur **Modifier** (en haut de la fiche) pour ouvrir l'éditeur :
   - Complétez la **description**, les **en-têtes (Headers)**, l'**authentification**, les **paramètres**, le **corps de requête**, la **réponse attendue** et les **codes d'erreur**.
   - Cliquez sur **Enregistrer**.

> **Important (état actuel de `web_v2`) :**
> Dans `web_v2`, la création d'endpoint (`EndpointCreate.jsx`) appelle bien l'API backend (`POST /api/endpoints`), mais l'éditeur de fiche existante (`EndpointDetails.jsx`) sauvegarde actuellement en `localStorage` et ne contient pas encore les boutons **Soumettre (`submit`)** et **Publier (`publish`)**.
> Pour finaliser la publication et déclencher le passage réel en `DOCUMENTED` côté backend lors de vos tests, utilisez les appels API `submit` et `publish` indiqués à l'**Étape 5** ci-dessous.

---

## 2. Préparation de l'environnement (Phase 0)

### A. Démarrer le Labs (Portail Shoya)
Dans 3 terminaux distincts :

1. **Backend API** (port `3000`) :
   ```bash
   cd C:\Users\USER\Desktop\Shoya-Portal-Dev
   npm run dev:api
   ```
2. **Frontend `web_v2`** (port `5174`) :
   ```bash
   cd C:\Users\USER\Desktop\Shoya-Portal-Dev\web_v2
   npm run dev
   ```
3. **Tunnel Webhook `smee.io`** (relais vers le backend) :
   ```bash
   npx smee-client --url https://smee.io/VOTRE_ID_CANAL --target http://localhost:3000/api/integrations/github/webhook
   ```

### B. Configurer le Webhook sur votre dépôt GitHub de test
Sur GitHub (`votre-org/Shoya-Labs-Project-Test` → **Settings > Webhooks > Add webhook**) :
- **Payload URL** : `https://smee.io/VOTRE_ID_CANAL`
- **Content type** : `application/json`
- **Secret** : la valeur exacte de `GITHUB_WEBHOOK_SECRET` dans `api/.env`
- **Événements cochés** : `Branch or tag creation`, `Pushes`, `Pull requests`, `Deployment statuses`.

---

## 3. Workflow complet étape par étape

### Étape 1 : Connecter le projet et les développeurs dans `web_v2`
1. Connectez-vous sur `http://localhost:5174` avec un compte **Admin** ou **Lead**.
2. Allez dans **Administration > Projets** :
   - Cliquez sur **« Ajouter un projet »** (ex. Nom : `Shoya Test API`, Clé : `TEST`).
   - Ouvrez l'onglet **Connexion GitHub** du projet et renseignez le dépôt au format strict `organisation/depot` (ex. `mon-compte/shoya-labs-project-test`).
   - Cliquez sur **Tester la connexion** puis **Enregistrer**.
   - Notez le **jeton API du projet (`apiToken`)** et l'**ID du projet** (nécessaires pour l'import Swagger).
3. Allez dans **Administration > Utilisateurs** :
   - Éditez votre utilisateur et renseignez votre **Identifiant GitHub** exact (`githubUsername` / `githubLogin`).

---

### Étape 2 : Créer une tâche et planifier un endpoint lié dans `web_v2`
1. Allez dans **Tâches** et créez une nouvelle tâche :
   - Exemple : code **`TEST-1`**, titre *« Ajouter la gestion des commandes (Orders) »*.
   - Statut initial : **`TODO`**.
2. Allez dans **Documentation > Shoya Test API** et cliquez sur **Créer un endpoint** :
   - Section : `Orders`
   - Méthode : `POST`
   - URL : `/api/orders`
   - Titre : `Créer une commande`
   - **Liez la tâche `TEST-1`** à cet endpoint.
   - Cliquez sur **Créer l'endpoint** → statut initial : **`PLANNED`**.

*(Si vous voulez tester le cas d'endpoints déjà existants sans les créer à la main, passez directement à l'Étape 3 puis l'Étape 4 avec Swagger.)*

---

### Étape 3 : Générer le code, pousser et merger sur GitHub
Dans votre projet de test `C:\Users\USER\Desktop\Shoya-Labs-Project-Test` :

1. **Créer la branche avec le code de tâche** :
   ```bash
   git checkout -b TEST-1-ajout-orders
   ```
   ➜ *Dans le labs* : le webhook `create` passe la tâche `TEST-1` et l'endpoint lié à **`IN_DEV`**.

2. **Générer les endpoints avec votre script** :
   ```bash
   npm run gen:endpoints
   ```
   *(Cela génère `src/modules/orders/` avec `GET`, `POST`, `PUT`, `PATCH`, `DELETE`, headers, auth Bearer et erreurs `400/401/403/404/409/500`.)*

3. **Commit et Push** :
   ```bash
   git add .
   git commit -m "TEST-1: ajout module orders avec Swagger"
   git push -u origin TEST-1-ajout-orders
   ```
   ➜ *Dans le labs* : le webhook `push` met à jour `lastActivity` et journalise l'activité sous votre nom.

4. **Ouvrir une Pull Request sur GitHub** (`TEST-1-ajout-orders` → `main`) :
   ➜ *Dans le labs* : la tâche `TEST-1` passe en **`IN_TEST`** (avec lien et numéro de PR), ses sous-tâches sont cochées, et l'endpoint passe en **`IN_TEST`**.

5. **Merger la Pull Request sur GitHub** :
   ➜ *Dans le labs* : la tâche `TEST-1` passe au statut **`MERGED`**. Elle **ne passe pas encore à `DONE`** car l'endpoint lié n'est pas encore `DOCUMENTED`.

---

### Étape 4 : Simuler la mise en production & importer le Swagger
Démarrez votre projet de test pour exposer son OpenAPI JSON :
```bash
cd C:\Users\USER\Desktop\Shoya-Labs-Project-Test
npm run start:dev
```
Son Swagger JSON est disponible sur `http://localhost:3001/api/docs-json`.

Envoyez ce `openapi.json` au portail labs en mode `production` (remplacez `VOTRE_PROJECT_API_TOKEN`) :
```bash
curl -s http://localhost:3001/api/docs-json -o openapi.json

curl -X POST "http://localhost:3000/api/integrations/openapi?environment=production" \
  -H "X-Project-Token: VOTRE_PROJECT_API_TOKEN" \
  -H "Content-Type: application/json" \
  --data-binary @openapi.json
```

**Ce qui se passe dans le labs :**
- `POST /api/orders` (qui était planifié) est reconnu, ses paramètres/headers/exemples Swagger sont importés et son statut passe à **`IN_PROD`** (`prodAt` renseigné).
- Les autres routes générées (`GET /api/orders`, `GET /api/orders/:id`, `PUT`, `PATCH`, `DELETE`) sont créées automatiquement au statut **`IN_PROD`** avec le marqueur **`unplanned: true`** (non planifiées).
- Dans le **Tableau de bord** de `web_v2`, une alerte apparaît car ces endpoints sont en production mais pas encore `DOCUMENTED`.

---

### Étape 5 : Documenter les endpoints non documentés jusqu'à `DOCUMENTED`

Pour chaque endpoint `IN_PROD` (par exemple `POST /api/orders`, ID `eid`) :

1. **Vérifier ce qu'il manque** (`GET /api/endpoints/:eid`) :
   Le champ `missing` indique exactement les critères manquants parmi les 5 obligatoires (ex. `["Description fonctionnelle", "Exemple de réponse d'erreur"]`).

2. **Compléter la fiche via l'API** (avec votre token JWT de session `ADMIN` ou `LEAD`) :
   - **Mettre à jour la description** (≥ 20 caractères) :
     ```bash
     curl -X PATCH "http://localhost:3000/api/endpoints/EID" \
       -H "Authorization: Bearer VOTRE_JWT" \
       -H "Content-Type: application/json" \
       -d '{"description": "Crée une nouvelle commande client avec validation du stock et calcul du montant."}'
     ```
   - **Compléter les exemples** (inclure `REQUEST`, `RESPONSE_SUCCESS` et `RESPONSE_ERROR` sans vrais secrets) :
     ```bash
     curl -X PUT "http://localhost:3000/api/endpoints/EID/examples" \
       -H "Authorization: Bearer VOTRE_JWT" \
       -H "Content-Type: application/json" \
       -d '{
         "examples": [
           { "kind": "REQUEST", "title": "Requête valide", "body": "{\"name\":\"Commande #1\",\"amount\":150}" },
           { "kind": "RESPONSE_SUCCESS", "httpStatus": 201, "title": "Créée", "body": "{\"id\":1,\"name\":\"Commande #1\",\"status\":\"active\"}" },
           { "kind": "RESPONSE_ERROR", "httpStatus": 404, "title": "Introuvable", "body": "{\"statusCode\":404,\"message\":\"Order #99 introuvable\",\"error\":\"Not Found\"}" }
         ]
       }'
     ```
   *(À ce stade, `completeness` passe à **100 %**.)*

3. **Soumettre pour relecture** :
   ```bash
   curl -X POST "http://localhost:3000/api/endpoints/EID/submit" \
     -H "Authorization: Bearer VOTRE_JWT"
   ```
   ➜ `reviewState` passe à **`IN_REVIEW`**.

4. **Valider et Publier** (rôle `ADMIN` ou `LEAD`) :
   ```bash
   curl -X POST "http://localhost:3000/api/endpoints/EID/publish" \
     -H "Authorization: Bearer VOTRE_JWT" \
     -H "Content-Type: application/json" \
     -d '{"summary": "Publication initiale de la documentation Orders"}'
   ```

---

### Étape 6 : Vérification finale dans `web_v2`
1. **Endpoint** : `POST /api/orders` a maintenant le statut **`DOCUMENTED`** (`completeness: 100`, `reviewState: PUBLISHED`, `prodAt != null`) et une version **v1** dans le Changelog.
2. **Tâche** : allez dans **Tâches** → `TEST-1` est passée automatiquement de `MERGED` à **`DONE`** !
3. **Santé documentation** : allez dans le **Tableau de bord** → la jauge **Santé de la documentation** (`completed %`) a augmenté et l'alerte `undocumented` de cet endpoint a disparu.
