# Guide d'intégration GitHub & Webhooks (avec Smee.io)

Ce guide explique pas à pas comment connecter un dépôt **GitHub** au **Portail Dev Shoya** afin de suivre automatiquement la création de branches, les **push**, les **Pull Requests**, les **merges** et les déploiements, en utilisant **smee.io** pour recevoir les webhooks en développement local.

---

## 1. Architecture et fonctionnement

En développement local, GitHub ne peut pas joindre directement `http://localhost:3000`. **Smee.io** agit comme un relais sécurisé entre GitHub et votre machine locale :

```text
GitHub (create / push / pull_request / merge)
   │
   ▼  POST (HTTPS + signature HMAC-SHA256)
https://smee.io/VOTRE_CANAL
   │
   ▼  Flux SSE (smee-client en local)
http://localhost:3000/api/integrations/github/webhook
   │
   ▼  Backend NestJS (api/src/integrations/integrations.ts)
Base de données MySQL & Tableau de bord Shoya
```

---

## 2. Prérequis

- **Node.js 20+** installé sur votre poste.
- **Backend API (`api/`)** fonctionnel et démarré sur le port `3000` (`npm run dev:api` depuis la racine).
- **Droits d'administration** sur le dépôt GitHub (ou l'organisation) à connecter.

---

## 3. Configuration du Backend (`api/.env`)

Le backend vérifie l'authenticité de chaque requête envoyée par GitHub grâce à l'en-tête `x-hub-signature-256` et à la variable `GITHUB_WEBHOOK_SECRET`.

1. Ouvrez le fichier `api/.env`.
2. Définissez (ou générez) un secret robuste pour `GITHUB_WEBHOOK_SECRET` :

```ini
# --- Webhook GitHub ---
GITHUB_WEBHOOK_SECRET=shoya_github_webhook_secret_local_dev
```

> **Astuce :** Pour générer un secret aléatoire sécurisé en production :
> ```bash
> node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
> ```

3. **Redémarrez l'API** si elle était déjà lancée pour que la variable soit prise en compte :
   ```bash
   npm run dev:api
   ```

---

## 4. Création et lancement du tunnel Smee.io (local)

1. Rendez-vous sur **[https://smee.io/](https://smee.io/)**.
2. Cliquez sur **"Start a new channel"**.
3. Copiez l'URL générée (exemple : `https://smee.io/AbCdEf123456`).
4. Dans un terminal dédié (que vous laisserez ouvert pendant vos tests), lancez le client Smee pour rediriger les événements vers l'endpoint exact du backend :

```bash
npx smee-client --url https://smee.io/VOTRE_ID_CANAL --target http://localhost:3000/api/integrations/github/webhook
```

*(Optionnel : vous pouvez installer le client globalement avec `npm install -g smee-client`, puis exécuter `smee -u https://smee.io/VOTRE_ID_CANAL -t http://localhost:3000/api/integrations/github/webhook`.)*

Si la connexion réussit, le terminal affiche :
```text
Forwarding https://smee.io/VOTRE_ID_CANAL to http://localhost:3000/api/integrations/github/webhook
Connected https://smee.io/VOTRE_ID_CANAL
```

---

## 5. Configuration du Webhook sur GitHub

1. Allez sur votre dépôt GitHub : **Settings** > **Webhooks** > **Add webhook**.
2. Remplissez les champs suivants :

| Champ | Valeur à renseigner |
| :--- | :--- |
| **Payload URL** | **En local :** `https://smee.io/VOTRE_ID_CANAL`<br>**En production :** `https://votre-domaine.com/api/integrations/github/webhook` |
| **Content type** | `application/json` *(obligatoire)* |
| **Secret** | La valeur exacte de `GITHUB_WEBHOOK_SECRET` définie dans `api/.env` |
| **SSL verification** | **Enable SSL verification** |

3. Dans **Which events would you like to trigger this webhook?**, sélectionnez **Let me select individual events** et cochez :
   - **Branch or tag creation** (`create`) — création de branche
   - **Pushes** (`push`) — envoi de commits
   - **Pull requests** (`pull_request`) — ouverture, mise à jour, fermeture et **merge** de PR
   - **Deployment statuses** (`deployment_status`) — *(optionnel)* passage en production
4. Cochez **Active** puis cliquez sur **Add webhook**.

### Vérification immédiate (`ping`)
Dès la création, GitHub envoie un événement `ping` :
- Dans GitHub (**Settings > Webhooks > Recent Deliveries**), l'icône doit être **verte (HTTP 200)**.
- Dans votre terminal `smee-client`, vous devez voir passer la requête avec la réponse `{"ok":true,"pong":true}`.

---

## 6. Liaison du projet et des utilisateurs dans le Portail Shoya

Pour que le backend associe correctement les webhooks reçus à vos projets et développeurs :

### A. Lier le dépôt au projet
Dans les paramètres du projet sur le portail, renseignez le champ **Dépôt GitHub** (`githubRepo`) au format strict `organisation/depot` (sans `https://github.com/` ni `.git`) :
- Exemple valide : `shoya-labs/novapay`
- Vous pouvez tester l'accessibilité du dépôt depuis l'interface (route `POST /api/projects/test-github`).

### B. Lier les comptes GitHub des développeurs
Dans **Administration > Utilisateurs**, renseignez l'**Identifiant GitHub** (`githubLogin`) de chaque membre (ex. `mickael-dev`). Cela permet au portail d'attribuer les pushs, branches et merges au bon utilisateur dans le fil d'activité.

---

## 7. Convention de branches et automatismes (Push, PR, Merge)

Le portail associe automatiquement l'activité GitHub à une tâche en extrayant le **code de tâche** au début du nom de la branche (regex `BRANCH_RE` dans `api/src/integrations/integrations.ts`).

### Format de branche attendu
```text
CODE-NUMERO-description
# ou avec un préfixe dossier :
feature/CODE-NUMERO-description
```
- **Exemples valides :** `NOVA-12-paiement-carte`, `fix/NOVA-45-timeout`
- La tâche `NOVA-12` doit déjà exister dans le projet correspondant sur le portail.

### Actions automatiques déclenchées par les webhooks

| Événement GitHub | Condition | Action sur la tâche & les endpoints dans le portail |
| :--- | :--- | :--- |
| **Création de branche** (`create`) | Branche avec code de tâche valide | La tâche `TODO` passe en `IN_DEV` ; ses endpoints passent en `IN_DEV` ; activité `github.branch` journalisée. |
| **Push** (`push`) | Au moins 1 commit poussé sur une branche liée | Met à jour `lastActivity`, passe `TODO` en `IN_DEV`, journalise `github.push` avec le nombre de commits. |
| **Ouverture de PR** (`pull_request`: `opened`, `reopened`, `ready_for_review`) | PR non brouillon (`draft: false`) | Coche automatiquement les sous-tâches à l'ouverture, passe la tâche et ses endpoints en `IN_TEST`, enregistre `prNumber` et `prUrl`. |
| **Merge de PR** (`pull_request`: `closed` + `merged: true`) | PR fusionnée | Passe la tâche au statut `MERGED` (et la synchronise si aucun endpoint n'est lié), journalise `github.pr_merged`. |
| **Fermeture sans merge** (`pull_request`: `closed` + `merged: false`) | PR fermée sans fusion | Repasse la tâche de `IN_TEST` à `IN_DEV`, journalise `github.pr_closed`. |
| **Déploiement réussi** (`deployment_status`: `success`) | Environnement `production` ou `prod` | Passe les tâches `MERGED` du projet et leurs endpoints au statut `IN_PROD`. |

---

## 8. Tester l'intégration de bout en bout

1. Créez une tâche dans le portail (ex. `TEST-1`).
2. Vérifiez que le backend (`npm run dev:api`) et `smee-client` tournent.
3. Créez et poussez une branche locale :
   ```bash
   git checkout -b TEST-1-test-webhook
   git commit --allow-empty -m "TEST-1: test integration webhook"
   git push -u origin TEST-1-test-webhook
   ```
   ➜ Dans le portail, `TEST-1` doit passer en **En développement (`IN_DEV`)** et afficher l'événement `push`.
4. Ouvrez une Pull Request sur GitHub depuis `TEST-1-test-webhook` vers `main`.
   ➜ `TEST-1` passe en **En test (`IN_TEST`)** avec le numéro et le lien de la PR.
5. Fusionnez (**Merge**) la Pull Request sur GitHub.
   ➜ `TEST-1` passe automatiquement au statut **Fusionnée (`MERGED`)**.

---

## 9. Optionnel : Contrôle CI & Import OpenAPI (GitHub Actions)

Un modèle de workflow est déjà fourni dans `ci/portail-dev.yml`. Pour l'activer dans votre dépôt cible :
1. Copiez `ci/portail-dev.yml` vers `.github/workflows/portail-dev.yml`.
2. Ajoutez dans les paramètres GitHub du dépôt :
   - **Secret** `PORTAIL_TOKEN` : le jeton API du projet (`apiToken`).
   - **Variable** `PORTAIL_URL` : l'URL publique du portail (ex. `https://dev.shoya.mg`).

Ce workflow vérifie automatiquement le nom de branche sur chaque PR (`/api/integrations/branch-check`) et importe la documentation Swagger/OpenAPI après un push sur `main` (`/api/integrations/openapi`).

---

## 10. Dépannage (Troubleshooting)

| Symptôme / Erreur | Cause probable | Solution |
| :--- | :--- | :--- |
| `ECONNREFUSED 127.0.0.1:3000` dans `smee-client` | Le serveur backend NestJS n'est pas démarré. | Lancez `npm run dev:api` et vérifiez le port `3000`. |
| `401 Unauthorized: GITHUB_WEBHOOK_SECRET non configuré` | Variable absente dans `api/.env` ou serveur non redémarré. | Ajoutez `GITHUB_WEBHOOK_SECRET` dans `api/.env` et redémarrez l'API. |
| `401 Unauthorized: Signature GitHub invalide` | Secret différent entre GitHub et `api/.env`, ou `Content type` incorrect. | Vérifiez que le secret est identique des deux côtés et que `Content type` est bien `application/json`. |
| `{"ok":true,"ignored":"dépôt ... non relié à un projet"}` | Le champ `githubRepo` du projet ne correspond pas au dépôt GitHub. | Renseignez exactement `organisation/depot` dans les paramètres du projet sur le portail. |
| `{"ok":true,"warning":"branche sans tâche"}` | Le nom de la branche ne commence pas par un code de tâche existant. | Renommez la branche au format `CODE-12-description` et vérifiez que la tâche existe. |
| `{"ok":true,"duplicate":true}` | Rejeu d'un webhook ayant déjà le même `x-github-delivery`. | Comportement normal : le portail ignore les doublons. Déclenchez un nouvel événement ou utilisez **Redeliver** sur un autre événement si besoin. |
