# Workflow réel : du portail à l'API NestJS de test et retour

Ce guide décrit le parcours de bout en bout avec le portail Shoya et le dépôt NestJS de test relié à GitHub. Il s'appuie sur le fonctionnement actuel du code, pas sur les anciens guides.

## L'ordre à suivre

**Projet relié → tâche créée → endpoint planifié et lié à la tâche → branche/code poussés → Pull Request → merge → déploiement et import OpenAPI → fiche publiée → tâche terminée.**

Il faut créer **la tâche avant la branche** : le nom de branche et le contrôle CI doivent pouvoir retrouver une tâche existante. Il est donc recommandé de créer la tâche avant de planifier l'endpoint afin de pouvoir l'associer immédiatement dans le formulaire.

Exemple utilisé ci-dessous :

- Projet portail : `Shoya Test API`
- Clé du projet : `TEST`
- Tâche créée par le portail : `TEST-1`
- Endpoint planifié : `POST /api/orders`
- Branche Git : `TEST-1-ajout-orders`
- Ressource générée : `orders`

Remplacez ces valeurs par celles de votre projet. Le code de tâche est attribué par le portail ; ne supposez pas qu'il sera `TEST-1`.

## 0. Vérifier ce qui est déjà configuré

Vous avez indiqué que le projet est déjà relié au dépôt et que les fichiers CI sont présents. Vérifiez ces éléments, sans recréer un deuxième projet ni recopier les fichiers si tout est correct.

### Dans le portail

1. Connectez-vous avec un compte **ADMIN** ou **LEAD**.
2. Ouvrez **Administration → Projets**, puis sélectionnez le projet de test.
3. Dans l'onglet **Connexion GitHub** :
   - vérifiez que le dépôt est au format exact `organisation/nom-du-depot` ;
   - cliquez sur **Tester la connexion GitHub** ;
   - vérifiez que le projet a un jeton API. Ce jeton sert à la CI, ce n'est pas le jeton de session utilisateur.
4. Dans l'onglet **CI & OpenAPI**, confirmez les chemins des modèles :
   - `.github/workflows/portail-dev.yml`
   - `scripts/export-openapi.ts`
5. Dans **Administration → Utilisateurs**, vérifiez que le compte qui pousse le code a son login GitHub exact dans son profil. Cela permet d'attribuer l'activité au bon développeur.

### Dans GitHub

Dans **Settings → Webhooks** du dépôt de test, vérifiez que le webhook actif pointe vers l'URL affichée dans l'onglet **Connexion GitHub** du projet et que les événements nécessaires sont sélectionnés :

- création de branche (`create`) ;
- push ;
- Pull Request ;
- statut de déploiement (`deployment_status`) si le dépôt en envoie un.

Le secret du webhook doit être celui attendu par le backend du portail. Ne le copiez ni dans le guide ni dans le dépôt de test.

Dans **Settings → Secrets and variables → Actions**, vérifiez :

- le secret `PORTAIL_TOKEN` contient le jeton API du projet ;
- la variable `PORTAIL_URL` pointe vers l'URL de base du portail.

Le workflow du dépôt de test doit aussi avoir les dépendances nécessaires pour exporter Swagger (`@nestjs/swagger` et `ts-node`). Le fichier CI fourni est un modèle, pas un déploiement automatique de l'application.

## 1. Créer la tâche dans le portail — première action métier

1. Dans le menu principal, ouvrez **Tâches**.
2. Sélectionnez le projet de test dans le filtre **Projet** si nécessaire.
3. Cliquez sur **Créer une tâche**.
4. Remplissez :
   - **Titre** : par exemple `Ajouter les endpoints de commandes` ;
   - **Description** : l'objectif du test ;
   - **Projet** : impérativement le projet relié au dépôt GitHub de test ;
   - **Assigné** : le développeur dont le login GitHub est configuré ;
   - **Cycle** : choisissez le cycle voulu ou laissez la tâche hors cycle.
5. Cliquez sur **Créer la tâche**.
6. Notez le code affiché, par exemple `TEST-1`.

### Ce qui se passe après la création

- La tâche est enregistrée dans la base du portail avec le statut initial **Planifié** (`TODO`). Le statut initial n'est pas choisi dans le formulaire.
- Le code est calculé à partir de la clé du projet et du prochain numéro disponible.
- La requête frontend est `POST /api/tasks`. Le backend vérifie que le compte peut créer une tâche dans ce projet et journalise sa création.
- Le contrôle de branche de la CI pourra maintenant vérifier que le code existe et qu'il appartient bien au projet associé au jeton.

Le contrôle de branche est volontairement bloquant si la tâche n'existe pas encore. C'est pour cela qu'il ne faut pas commencer par pousser une branche liée à une tâche qui n'a pas été créée.

## 2. Planifier l'endpoint et le lier à cette tâche

1. Dans le menu principal, ouvrez **Saisie** (l'espace de gestion des endpoints).
2. Dans **Espace endpoints**, sélectionnez le projet de test. Vous pouvez aussi utiliser le bouton **Créer un endpoint** dans l'en-tête.
3. Dans le formulaire, renseignez :
   - **Projet** : le même projet que celui de la tâche ;
   - **Catégorie** : par exemple `Orders` ;
   - **Tâche liée** : sélectionnez le code créé à l'étape précédente, par exemple `TEST-1` ;
   - **Méthode** et **URL** : elles devront correspondre exactement à l'API NestJS générée, par exemple `POST` et `/api/orders` ;
   - **Titre**, description fonctionnelle, paramètres et authentification selon le scénario de test.
4. Cliquez sur **Créer l'endpoint**.

Pour un vrai test Design-First, faites cette étape **avant d'écrire/pousser le code**. Le chemin doit correspondre à celui qui apparaîtra dans le document OpenAPI de NestJS ; méthode et chemin servent à retrouver l'endpoint planifié lors de l'import.

Avant de fixer le chemin, vérifiez quel nom de ressource le générateur choisira : il prend le premier nom libre de sa liste en inspectant les sous-dossiers de `src/modules`. Si `src/modules/orders` existe déjà, il peut générer `invoices` ou un autre nom ; planifiez alors le chemin correspondant, ou choisissez un dépôt de test où le nom souhaité est disponible. Ne supposez pas que le générateur créera toujours `orders`.

### Ce qui se passe après la planification

- Le frontend envoie `POST /api/endpoints` avec le projet, la méthode, le chemin et la tâche liée. Une nouvelle catégorie est également créée si le nom de section saisi n'existe pas.
- Le backend crée la fiche et le lien tâche-endpoint. Son statut initial est **Planifié** (`PLANNED`).
- La fiche apparaît dans la liste de **Saisie** et dans l'arborescence du projet.
- L'import OpenAPI pourra mettre à jour cette fiche au lieu de créer une seconde fiche, à condition que méthode et chemin correspondent.

Si la tâche n'apparaît pas dans la liste **Tâche liée**, vérifiez que vous l'avez créée, que le chargement de la page est terminé et que vous avez le bon compte/projet.

## 3. Préparer et générer le code dans le dépôt NestJS

Cette étape se déroule dans le dépôt externe NestJS, pas dans le dépôt du portail.

### 3.1 Créer la branche liée à la tâche

Depuis la racine du dépôt NestJS, mettez à jour sa branche par défaut, puis créez une branche dont le nom commence par le code exact de la tâche :

```powershell
git switch main
git pull --ff-only
git switch -c TEST-1-ajout-orders
```

Remplacez `main` si la branche par défaut a un autre nom et remplacez `TEST-1` par le code réel. Le motif attendu est par exemple `TEST-1-description` ou `feature/TEST-1-description`.

### 3.2 Copier puis exécuter le générateur

Le script [`generate-endpoints.js`](../generate-endpoints.js) calcule ses chemins à partir de son emplacement. Copiez-le dans la racine du projet NestJS avant de le lancer ; ne l'exécutez pas directement depuis la racine du dépôt du portail.

```powershell
$PortalRepo = 'C:\Users\USER\Desktop\Shoya-Portal-Dev'
$TestRepo = 'C:\Users\USER\Desktop\Shoya-Labs-Project-Test'
Copy-Item (Join-Path $PortalRepo 'generate-endpoints.js') (Join-Path $TestRepo 'generate-endpoints.js')
Set-Location $TestRepo
node .\generate-endpoints.js
```

Avant l'exécution, vérifiez que le dépôt cible contient `src/app.module.ts` et que ce fichier contient les deux marqueurs attendus :

```typescript
// AUTO-GENERATED-IMPORTS
// AUTO-GENERATED-MODULES
```

Le premier doit se trouver près des imports TypeScript, le second dans le tableau `imports` du décorateur `@Module`. Sans ces marqueurs, le générateur peut créer les fichiers mais ne pas enregistrer le nouveau module dans `AppModule`.

Le script choisit la première ressource disponible dans son catalogue (`orders`, `invoices`, `customers`, etc.). Notez son nom dans la sortie. Pour `orders`, il crée :

```text
src/modules/orders/orders.dto.ts
src/modules/orders/orders.service.ts
src/modules/orders/orders.controller.ts
src/modules/orders/orders.module.ts
```

Il ajoute aussi les imports et le module dans `src/app.module.ts`. Les routes générées sont `GET`, `POST`, `PUT`, `PATCH` et `DELETE` sous `/<ressource>`. Elles seront sous `/api/<ressource>` seulement si l'application NestJS configure le préfixe global `api` dans `src/main.ts`.

**Limites du générateur :** les éléments sont stockés en mémoire et disparaissent au redémarrage du serveur ; les annotations Swagger `Bearer` et `X-Tenant-Id` décrivent les en-têtes mais ne mettent pas en place une authentification/validation. N'utilisez pas ces routes pour des données réelles ou sensibles.

### 3.3 Compiler et tester avant le push

```powershell
npm run build
npm run start:dev
```

Dans un autre terminal, adaptez le port et le préfixe à `src/main.ts` :

```powershell
$Base = 'http://localhost:3001/api'
Invoke-RestMethod -Uri "$Base/orders"
```

Testez également la création d'un élément :

```powershell
$Body = @{
  name = 'Commande de test'
  description = 'Élément fictif créé pour le test du portail'
  amount = 250
} | ConvertTo-Json

Invoke-RestMethod -Method Post -Uri "$Base/orders" -ContentType 'application/json' -Body $Body
```

Confirmez que Swagger contient les opérations générées et que le JSON OpenAPI est accessible selon la route configurée dans `src/main.ts`. La route souvent utilisée est `/api/docs-json`, mais la configuration réelle du projet fait foi.

## 4. Commit et push : le portail suit la branche

Relisez les changements dans le dépôt NestJS avant de les committer :

```powershell
git status --short
git diff --check
git diff
```

N'ajoutez ni fichier `.env`, ni jeton, ni mot de passe, ni donnée réelle. Le générateur peut être versionné dans le dépôt de test pour reproduire les modules ; c'est facultatif. Les fichiers générés, `src/app.module.ts` et les changements CI nécessaires, eux, doivent être inclus.

```powershell
git add src/app.module.ts src/modules
git commit -m "TEST-1: ajouter le module orders de test"
git push -u origin TEST-1-ajout-orders
```

### Ce qui est appelé et ce qui change

Le push de la nouvelle branche vers GitHub produit les événements de branche et de push. GitHub envoie le webhook au portail (`POST /api/integrations/github/webhook`, signé avec le secret configuré). Si le dépôt correspond au projet et si le code de tâche est reconnu :

- la tâche passe de `TODO` à **En développement** (`IN_DEV`) ;
- le portail enregistre la branche et l'activité GitHub ;
- l'endpoint lié passe à `IN_DEV`.

La tâche est reliée par le code extrait au début du nom de branche ; le login de l'auteur sert à attribuer l'activité. Si le portail n'évolue pas, vérifiez **Settings → Webhooks → Recent Deliveries**, le dépôt exact dans le projet, le secret et le code de branche.

## 5. Ouvrir une Pull Request

1. Sur GitHub, ouvrez une PR de `TEST-1-ajout-orders` vers la branche par défaut.
2. Attendez la fin du contrôle CI de nom de branche.
3. Vérifiez dans **Tâches** que la tâche et dans **Saisie** que l'endpoint lié ont avancé.

La CI appelle `GET /api/integrations/branch-check?branch=...` avec `X-Project-Token`. Elle vérifie que le nom commence par un code valide, que la tâche existe et qu'elle appartient au projet correspondant au jeton.

Quand GitHub envoie l'événement `pull_request` avec l'action `opened` :

- la tâche passe à `IN_TEST` (sauf si elle est déjà terminée/fusionnée) ;
- le numéro et l'URL de la PR sont enregistrés ;
- les sous-tâches existantes sont cochées automatiquement ;
- l'endpoint lié passe à `IN_TEST`.

Le job CI branch-check ne crée pas de tâche : il ne fait que valider la tâche créée à l'étape 1.

## 6. Merger la Pull Request

Après la revue de code habituelle, fusionnez la PR sur GitHub.

L'événement GitHub `pull_request` (`closed` et `merged: true`) est envoyé au webhook. Le portail :

- passe la tâche à **Code fusionné** (`MERGED`) ;
- enregistre le numéro/lien de PR et l'activité ;
- conserve la tâche en `MERGED` tant que l'endpoint lié n'est pas documenté.

Exception : une tâche sans endpoint lié peut être terminée dès la fusion. Pour le parcours complet avec documentation, gardez bien l'endpoint lié à la tâche.

## 7. Déployer l'API de test et importer OpenAPI

### 7.1 Déployer d'abord

Déployez l'application NestJS sur l'environnement que vous souhaitez tester. Le fichier CI `portail-dev.yml` fourni dans le portail **ne déploie pas l'API** : il vérifie la branche sur PR et exporte/transmet OpenAPI lors d'un push sur la branche par défaut.

Dans le modèle actuel, le job Swagger n'a pas de dépendance configurée vers le job de déploiement. Si votre workflow contient un job `deploy`, reliez le job Swagger au bon job (`needs: deploy`, avec le nom réel) et assurez-vous qu'il s'exécute seulement après le déploiement réussi. Sinon, le portail risque de marquer `IN_PROD` un endpoint avant que le code soit réellement déployé.

### 7.2 Exporter et transmettre le document

Après le déploiement, le workflow exécute `scripts/export-openapi.ts`, produit `openapi.json`, puis appelle :

```text
POST /api/integrations/openapi?environment=production&commit=<SHA>
X-Project-Token: <PORTAIL_TOKEN>
```

Le document est analysé et comparé aux endpoints du projet. Dans le portail :

- méthode + chemin identiques : la fiche planifiée est mise à jour par le contrat technique ;
- route du code sans fiche planifiée : un endpoint est créé et signalé comme non planifié ;
- les paramètres et exemples de requête/réponse de succès sont synchronisés depuis OpenAPI ;
- l'import `production` donne aux endpoints le statut de production et renseigne `prodAt`.

Un webhook `deployment_status` réussi avec l'environnement `production` ou `prod` peut aussi faire avancer les endpoints des tâches `MERGED`. L'import OpenAPI en `production` fait également cette synchronisation. Vous pouvez consulter l'historique du workflow dans **Actions** sur GitHub et l'activité/import dans le portail.

Dans le portail, ouvrez **Documentation**, sélectionnez le projet et vérifiez que `POST /api/orders` est associé à la fiche planifiée, tandis que les routes générées non planifiées apparaissent séparément. Si la fiche planifiée n'est pas reconnue, comparez le chemin exact et la méthode dans sa fiche et dans `openapi.json`.

## 8. Compléter, soumettre et publier la documentation

Le statut final `DOCUMENTED` dépend de **trois conditions cumulatives** :

1. l'endpoint a été importé comme étant en production (`prodAt` renseigné) ;
2. sa complétude est à `100 %` ;
3. sa fiche est publiée (`reviewState = PUBLISHED`).

La complétude backend vérifie actuellement :

- une description d'au moins 20 caractères ;
- pour une méthode autre que `GET`, un exemple de requête (`REQUEST`) ;
- un exemple de réponse de succès (`RESPONSE_SUCCESS`) ;
- un exemple de réponse d'erreur (`RESPONSE_ERROR`).

Le contrôle des paramètres est actuellement toujours considéré comme satisfait par le calcul backend ; documentez-les quand même pour que la fiche soit utile.

### Dans la page Documentation : compléter et enregistrer

Pour chaque fiche :

1. Connectez-vous comme **DEV**, **DOC**, **LEAD** ou **ADMIN**, selon votre rôle dans le processus.
2. Ouvrez **Documentation**, sélectionnez le projet, puis l'endpoint à compléter.
3. Cliquez sur **Modifier**.
4. Complétez les informations manquantes :
   - description fonctionnelle d'au moins 20 caractères ;
   - pour `POST`, `PUT` ou `PATCH`, les champs et valeurs d'exemple du corps de requête ;
   - exemple JSON de réponse réussie ;
   - au moins une erreur avec code HTTP et titre dans la section **Erreurs**.
5. Vérifiez la carte **Complétude de l'endpoint**, puis cliquez sur **Enregistrer**.

L'enregistrement met maintenant à jour la fiche côté serveur : propriétés de l'endpoint, paramètres, exemples et codes d'erreur. L'API recalcule la complétude. Pour les méthodes autres que `GET`, le portail enregistre l'exemple de requête construit avec les valeurs du formulaire ; si aucun corps n'est défini, il enregistre `{}`. Un code et un titre d'erreur permettent de créer l'exemple de réponse d'erreur requis.

Si une fiche publiée est modifiée, elle repasse en brouillon et doit être soumise et publiée de nouveau.

### DEV : soumettre la fiche en relecture

Après l'enregistrement, le **DEV** ouvre ou reste sur la page de l'endpoint. Sous l'en-tête de la fiche se trouve le bloc **Relecture et publication** :

1. Vérifiez que la **Complétude côté serveur** indique `100 %`.
2. Cliquez sur **Soumettre pour relecture**.
3. Le portail enregistre l'état `IN_REVIEW`. Le bouton est désactivé tant que la complétude serveur n'est pas à `100 %`.

Si la complétude affichée côté serveur n'est pas à `100 %`, consultez les champs manquants dans ce bloc, modifiez la fiche, enregistrez puis soumettez.

### DOC, LEAD ou ADMIN : relire et publier

Le **Responsable documentation (DOC)**, le **Lead (LEAD)** ou l'**Administrateur (ADMIN)** ouvre **Documentation → projet → endpoint** et relit la fiche soumise. Une fois la documentation validée :

1. Cliquez sur **Publier la documentation** dans le bloc **Relecture et publication**.
2. Le portail enregistre une version publiée et met `reviewState` à `PUBLISHED`.
3. La publication n'est acceptée que si la fiche est `IN_REVIEW`, complète à `100 %` et déjà importée en production.

Après publication, si ces conditions sont réunies, l'endpoint passe à `DOCUMENTED`. Dans **Tâches**, la tâche liée passe à **Terminée** (`DONE`) seulement lorsque tous les endpoints liés sont `DOCUMENTED` ou `DEPRECATED`.

## 9. Résultat attendu dans le portail, étape par étape

| Action externe | État attendu dans le portail |
|---|---|
| Création de la tâche dans **Tâches** | Tâche `TODO` / À faire, avec code généré |
| Planification dans **Saisie** | Endpoint `PLANNED` / Planifié, lié à la tâche |
| Push d'une branche `CODE-1-description` | Tâche et endpoint `IN_DEV` |
| Ouverture de la PR | Tâche et endpoint `IN_TEST`, PR visible sur la tâche |
| Merge de la PR | Tâche `MERGED` ; endpoint attend sa documentation de production |
| Déploiement + import OpenAPI production | Endpoint `IN_PROD`, date de production définie |
| Exemples complets + publication | Endpoint `DOCUMENTED`, fiche publiée |
| Tous les endpoints de la tâche documentés | Tâche `DONE` |

## 10. En cas de blocage

| Symptôme | Cause à vérifier |
|---|---|
| La tâche n'apparaît pas dans **Tâche liée** | Elle n'est pas créée, le mauvais projet est sélectionné ou son chargement n'est pas terminé. |
| Le CI refuse la PR | La tâche doit exister, le code au début de la branche doit être exact et la tâche doit appartenir au projet associé à `PORTAIL_TOKEN`. |
| Le push ne met pas la tâche en développement | Vérifiez l'événement `create`/`push` dans les livraisons webhook GitHub, le dépôt exact et le secret webhook. |
| La tâche passe en `MERGED` mais pas `DONE` | C'est attendu tant que l'endpoint n'est pas en `DOCUMENTED`, ou qu'un autre endpoint lié reste incomplet. |
| Une deuxième fiche est créée à l'import | La méthode ou le chemin OpenAPI ne correspond pas exactement à l'endpoint planifié. |
| Le bouton de soumission reste désactivé | Vérifiez la complétude côté serveur après l'enregistrement ; le score local du formulaire ne remplace pas celui du backend. |
| Le bouton de publication reste désactivé | La fiche doit être complète à `100 %`, en `IN_REVIEW` et déjà importée en production ; connectez-vous comme DOC, LEAD ou ADMIN. |
| Le statut production apparaît avant le déploiement | Le job Swagger a probablement importé avec `environment=production` avant le job de déploiement. Ajoutez une dépendance CI et relancez le parcours dans l'ordre. |

## Correspondance avec le code actuel

- Création de tâche : [TasksController](../api/src/tasks/tasks.ts) — `POST /api/tasks`.
- Création de fiche endpoint : [EndpointsController](../api/src/endpoints/endpoints.ts) — `POST /api/endpoints`, `submit`, `publish`.
- Calcul de cycle de vie et passage de la tâche à `DONE` : [LifecycleService](../api/src/endpoints/lifecycle.ts).
- Webhook, contrôle de branche et import OpenAPI : [IntegrationsController](../api/src/integrations/integrations.ts).
- Les fichiers CI modèles affichés dans l'onglet **CI & OpenAPI** sont [portail-dev.yml](../ci/portail-dev.yml) et [export-openapi.ts](../ci/export-openapi.ts).
