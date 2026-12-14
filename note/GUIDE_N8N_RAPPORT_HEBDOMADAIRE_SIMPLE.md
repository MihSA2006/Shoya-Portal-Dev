# Guide simple - Rapport hebdomadaire n8n

Ce guide explique comment configurer le rapport hebdomadaire, sans connaissances techniques avancées.

## Avant de commencer

Il faut avoir :

1. l'API du portail démarrée;
2. n8n installé ou accessible;
3. une adresse e-mail de test;
4. un compte GitHub avec accès aux dépôts;
5. un compte SMTP pour envoyer les e-mails;
6. la clé n8n configurée dans l'API.

Le workflow est configuré pour rédiger avec Gemini. Vous pouvez d'abord tester les chiffres sans IA en mettant `aiEnabled` à `false`, puis remettre `true` après avoir créé le credential Gemini.

---

## Étape 1 - Démarrer le portail

Ouvrir un terminal PowerShell.

```powershell
cd c:\Users\USER\Desktop\Shoya-Portal-Dev\api
npm run start:dev
```

Laisser ce terminal ouvert.

Dans un navigateur, ouvrir :

```text
http://localhost:3000/api/health
```

Si la page affiche `{"ok":true,...}`, l'API fonctionne.

Si l'API utilise une autre adresse, cette adresse remplacera `localhost:3000` plus tard.

---

## Étape 2 - Configurer la clé n8n

Le fichier [api/.env](api/.env) doit contenir :

```ini
N8N_REPORT_API_KEY="UNE_CLE_LONGUE_ET_SECRETE"
```

Pour créer une clé aléatoire, exécuter :

```powershell
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Copier le résultat dans `N8N_REPORT_API_KEY`.

Redémarrer l'API.

Cette clé permet à n8n d'utiliser les routes réservées au rapport.

Ne jamais envoyer cette clé dans un e-mail ou dans Git.

---

## Étape 3 - Importer le workflow

Dans n8n :

1. cliquer sur **Import from File** ou **Importer depuis un fichier**;
2. sélectionner [rapport-hebdomadaire-pilotage.n8n.json](rapport-hebdomadaire-pilotage.n8n.json);
3. ouvrir le workflow;
4. ne pas l'activer immédiatement.

Le workflow contient :

- un déclencheur automatique chaque vendredi;
- un déclencheur manuel;
- les appels au portail;
- l'appel GitHub;
- le calcul du rapport;
- l'envoi e-mail;
- l'archivage.

---

## Étape 4 - Modifier le nœud Configuration

Cliquer sur le nœud **Configuration**.

Modifier les champs suivants.

### `portalUrl`

Adresse de l'API du portail.

Premier test local :

```text
http://localhost:3000
```

Si n8n tourne sur un autre ordinateur ou dans Docker, `localhost` désigne cet autre ordinateur. Dans ce cas, utiliser une adresse publique HTTPS du portail.

### `githubOwner`

Nom de l'organisation GitHub.

Pour les dépôts sous :

```text
https://github.com/Shoya-labs/...
```

la valeur est :

```text
Shoya-labs
```

Ce champ ne contient pas le nom du dépôt. Il contient uniquement le propriétaire des dépôts.

Exemples :

| URL du dépôt | `githubOwner` |
|---|---|
| `https://github.com/Shoya-labs/novapay-api` | `Shoya-labs` |
| `https://github.com/mon-organisation/wallet-api` | `mon-organisation` |

### `recipients`

Liste des personnes qui recevront le rapport.

Exemple :

```text
direction@shoya.mg, responsable@shoya.mg
```

Les adresses sont séparées par des virgules.

Pour le premier test, mettre uniquement votre adresse e-mail.

### `fromEmail`

Adresse qui apparaît comme expéditeur du rapport.

Exemple :

```text
portail@shoya.mg
```

Cette adresse doit être autorisée par le fournisseur SMTP.

Avec Gmail, utiliser généralement l'adresse Gmail configurée dans le credential SMTP.

### `cycleWeeks`

Nombre de semaines prévues pour un cycle.

Valeur actuelle :

```text
6
```

### `prThresholdDays`

Nombre de jours ouvrés avant qu'une Pull Request soit considérée comme trop ancienne.

Valeur actuelle :

```text
3
```

### `inactivityDays`

Nombre de jours ouvrés sans activité avant qu'une tâche soit signalée.

Valeur actuelle :

```text
3
```

### `docDelayHours`

Nombre d'heures autorisées pour documenter un endpoint après sa mise en production.

Valeur actuelle :

```text
48
```

### `aiEnabled`

Activer ou désactiver la rédaction avec Gemini.

La valeur du workflow est `true`. Pour tester le rapport sans Gemini :

```text
false
```

Après avoir créé le credential Gemini :

```text
true
```

Même avec `aiEnabled=false`, le workflow produit un rapport complet avec son texte automatique de secours.

---

## Étape 5 - Créer le credential du portail

Dans n8n :

1. ouvrir **Credentials**;
2. cliquer sur **Create credential**;
3. rechercher **Header Auth**;
4. remplir :

```text
Name:  x-api-key
Value: la valeur de N8N_REPORT_API_KEY
```

Sauvegarder.

Dans tous les nœuds commençant par **Portail -**, sélectionner ce credential :

- Portail - Tâches du cycle
- Portail - Endpoints
- Portail - Alertes ouvertes
- Portail - Dernier rapport
- Archiver dans le portail

La valeur doit être exactement celle configurée dans `api/.env`.

---

## Étape 6 - Créer le credential GitHub

Dans n8n :

1. ouvrir **Credentials**;
2. choisir **GitHub API**;
3. connecter un compte ou saisir un token.

Le token doit pouvoir lire les Pull Requests des dépôts.

Options possibles :

- GitHub Personal Access Token;
- GitHub App avec la permission Pull Requests en lecture.

Pour le premier test, utiliser un token appartenant à un compte ayant accès à `Shoya-labs`.

Sélectionner ce credential dans le nœud **GitHub - Pull Requests ouvertes**.

---

## Étape 7 - Créer le credential SMTP

Dans n8n :

1. ouvrir **Credentials**;
2. choisir **SMTP**;
3. saisir :
   - serveur SMTP;
   - port;
   - utilisateur;
   - mot de passe.

Exemple Gmail :

```text
Serveur : smtp.gmail.com
Port : 587
Utilisateur : votre adresse Gmail
Mot de passe : mot de passe d'application Gmail
```

Sélectionner ce credential dans :

- **Envoyer le rapport**
- **Alerte administrateur**

Changer l'adresse expéditeur dans le nœud **Alerte administrateur**.

---

## Étape 8 - Tester les routes API

Ouvrir un nouveau terminal PowerShell.

```powershell
$headers = @{ "x-api-key" = "COLLER_ICI_LA_CLE_N8N" }

Invoke-RestMethod `
  -Uri "http://localhost:3000/api/cycles/current/tasks" `
  -Headers $headers
```

Si cela fonctionne, vous voyez le cycle et les tâches.

Tester les autres routes :

```powershell
Invoke-RestMethod `
  -Uri "http://localhost:3000/api/dashboard/endpoints" `
  -Headers $headers

Invoke-RestMethod `
  -Uri "http://localhost:3000/api/alerts?status=open" `
  -Headers $headers

Invoke-RestMethod `
  -Uri "http://localhost:3000/api/reports/latest?type=weekly" `
  -Headers $headers
```

Si une route répond `401`, la clé n8n est absente ou différente.

Si une route répond `404`, un endpoint n'est pas disponible dans l'installation utilisée.

---

## Étape 9 - Préparer une donnée de test

Pour obtenir un rapport utile, vérifier que :

1. un cycle courant existe;
2. des tâches sont liées au cycle;
3. au moins une tâche est `DONE`;
4. au moins un endpoint existe;
5. au moins une Pull Request existe si vous voulez tester les risques GitHub.

Dans l'interface du portail :

1. créer ou vérifier un cycle;
2. créer ou vérifier les tâches;
3. affecter les tâches au cycle;
4. modifier les statuts;
5. publier ou mettre en production les endpoints.

---

## Étape 10 - Premier test n8n

Dans n8n :

1. vérifier que `aiEnabled=false`;
2. choisir une adresse e-mail de test dans `recipients`;
3. utiliser le credential SMTP;
4. cliquer sur **Test manually** ou **Exécuter le workflow**.

Vérifier chaque nœud :

| Nœud | Résultat attendu |
|---|---|
| Configuration | affiche vos paramètres |
| Portail - Tâches du cycle | affiche le cycle et les tâches |
| Portail - Endpoints | affiche le pourcentage documenté |
| Portail - Alertes ouvertes | affiche les alertes |
| GitHub - Pull Requests ouvertes | affiche `total_count` et les Pull Requests dans `items` |
| Calculs | affiche les statistiques |
| Mise en forme | affiche `subject`, `html` et `text` |
| Envoyer le rapport | aucun échec |
| Archiver dans le portail | réponse réussie |

Si un nœud échoue, cliquer dessus et lire le message rouge.

### Vérifier les Pull Requests GitHub

1. Ouvrir **Executions** dans n8n et sélectionner le test le plus récent.
2. Cliquer sur **GitHub - Pull Requests ouvertes**.
3. Dans **Output**, vérifier `total_count` et le tableau `items`.

Si `total_count` vaut `0` et `items` est vide, l'appel a réussi mais aucune Pull Request ouverte ne correspond à la recherche. Si le nœud est rouge, vérifier le token et son accès aux dépôts. Une Pull Request peut être présente dans `items` sans apparaître dans le texte envoyé : seules les Pull Requests plus anciennes que `prThresholdDays` sont signalées.

Ne pas activer le workflow tant que tous les nœuds passent.

---

## Étape 11 - Vérifier l'e-mail

Dans la boîte de test, rechercher :

```text
Rapport de pilotage –
```

Vérifier :

- que l'e-mail est reçu;
- que les sections sont lisibles;
- que les chiffres correspondent au portail;
- qu'aucun nom individuel n'est envoyé à l'IA;
- que l'adresse expéditeur est correcte.

---

## Étape 12 - Vérifier l'archivage

Exécuter dans PowerShell :

```powershell
$headers = @{ "x-api-key" = "COLLER_ICI_LA_CLE_N8N" }

Invoke-RestMethod `
  -Uri "http://localhost:3000/api/reports/latest?type=weekly" `
  -Headers $headers
```

La réponse doit contenir :

- `text`;
- `stats`;
- `cycleNumber`;
- `week`;
- `generatedAt`.

Si `stats` est `null`, aucun rapport n'a été créé.

---

## Étape 13 - Configurer le nœud Gemini natif

Dans n8n :

1. Ouvrir **Credentials**, créer un credential **Google Gemini (PaLM) API** et y saisir la clé créée dans Google AI Studio.
2. Ouvrir le nœud **Rédaction IA (Gemini)**.
3. Sélectionner le credential Google Gemini.
4. Dans **Model**, choisir un modèle proposé par la liste. Le modèle dépend des modèles disponibles pour votre clé.
5. Vérifier que `aiEnabled=true`, puis lancer un test manuel.

Le nœud utilise directement l'intégration Google Gemini de n8n. La clé reste dans le credential sécurisé, pas dans le JSON du workflow.

Si Gemini échoue, le workflow continue avec le texte automatique déjà calculé.

---

## Étape 14 - Activer les envois automatiques

Seulement après le test réussi :

1. vérifier les destinataires réels;
2. vérifier le credential SMTP;
3. vérifier la timezone;
4. définir ce workflow comme **Error workflow**;
5. activer le workflow.

Le rapport sera exécuté chaque vendredi à 16 h, avec la timezone `Indian/Antananarivo`.

---

## Test avec une clé incorrecte

Exécuter :

```powershell
$headers = @{ "x-api-key" = "MAUVAISE_CLE" }

Invoke-RestMethod `
  -Uri "http://localhost:3000/api/cycles/current/tasks" `
  -Headers $headers
```

Résultat attendu :

```text
401 Unauthorized
```

Cela confirme que les routes sont protégées.

---

## Test automatisé du code

Depuis le dossier `api` :

```powershell
cd c:\Users\USER\Desktop\Shoya-Portal-Dev\api
npm test
```

Résultat attendu :

```text
28 tests réussis
0 test échoué
```

---

## En cas de problème

### Impossible de contacter l'API

- vérifier que l'API tourne;
- vérifier le port;
- vérifier `portalUrl`;
- si n8n est distant, ne pas utiliser `localhost`.

### Le workflow reçoit `401`

- vérifier `N8N_REPORT_API_KEY`;
- vérifier le credential Header Auth;
- vérifier que le nom d'en-tête est `x-api-key`.

### Le nœud Gemini retourne une erreur `404`

- ouvrir **Rédaction IA (Gemini)** et choisir dans **Model** un modèle proposé par la liste;
- sélectionner le credential **Google Gemini (PaLM) API**;
- enregistrer le nœud et relancer l'exécution.

Le modèle prérempli dans le workflow est `Gemini 3.8 Flash`. Si ce modèle n'est pas proposé pour votre clé, choisissez-en un autre visible dans la liste.

### Les tâches sont toutes à zéro

- vérifier qu'elles sont affectées au cycle courant;
- vérifier que leurs statuts sont `TODO`, `IN_DEV`, `IN_TEST`, `MERGED` ou `DONE`.

### GitHub ne donne rien

- vérifier `githubOwner`;
- vérifier l'accès du token;
- vérifier que les dépôts sont publics ou accessibles au token;
- dans la sortie du nœud GitHub, comparer `total_count` et `items`; une sortie vide avec nœud vert signifie qu'aucune PR ne correspond à la recherche.

### Aucun e-mail n'arrive

- vérifier les spams;
- vérifier SMTP;
- vérifier `recipients`;
- vérifier `fromEmail`.

### L'archivage échoue

- vérifier la migration de la base;
- vérifier que `N8N_REPORT_API_KEY` est identique;
- vérifier les journaux du nœud Archiver.

---

## Liste finale avant activation

- [ ] API démarrée
- [ ] clé n8n configurée
- [ ] workflow importé
- [ ] `portalUrl` vérifié
- [ ] `githubOwner` vérifié
- [ ] `recipients` vérifié
- [ ] `fromEmail` vérifié
- [ ] credential portail créé
- [ ] credential GitHub créé
- [ ] credential SMTP créé
- [ ] test manuel réussi
- [ ] e-mail reçu
- [ ] rapport archivé
- [ ] Gemini testé après configuration du credential
- [ ] workflow activé
