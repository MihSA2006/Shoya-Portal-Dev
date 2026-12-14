# Rapport hebdomadaire de pilotage avec n8n

Ce guide décrit l'installation, la configuration et les tests de bout en bout de la fonctionnalité « Rapport hebdomadaire de pilotage rédigé automatiquement ».

## 1. Fonctionnement

Chaque vendredi à 16 h, n8n :

1. lit le cycle courant et ses tâches;
2. lit les endpoints, les alertes et les rapports précédents;
3. interroge GitHub pour les Pull Requests ouvertes;
4. calcule les pourcentages, projections et risques;
5. rédige le rapport avec Gemini en option;
6. envoie le rapport HTML par SMTP;
7. archive le rapport dans le portail.

Les statistiques sont calculées dans le nœud n8n **Calculs**. L'IA ne reçoit que des données agrégées et ne reçoit aucun nom de personne.

## 2. Fichiers concernés

- workflow n8n : [rapport-hebdomadaire-pilotage.n8n.json](rapport-hebdomadaire-pilotage.n8n.json);
- routes cycles/tâches : [api/src/tasks/tasks.ts](api/src/tasks/tasks.ts);
- dashboard/endpoints/alertes : [api/src/dashboard/dashboard.ts](api/src/dashboard/dashboard.ts);
- archivage : [api/src/reports/reports.ts](api/src/reports/reports.ts);
- modèle base de données : [api/prisma/schema.prisma](api/prisma/schema.prisma);
- configuration backend : [api/.env.example](api/.env.example);
- tests API : [api/test/e2e.test.mjs](api/test/e2e.test.mjs).

## 3. Routes ajoutées

Toutes les routes d'intégration exigent un en-tête `x-api-key`.

| Méthode | Route | Réponse |
|---|---|---|
| GET | `/api/cycles/current/tasks` | cycle courant et tâches agrégées |
| GET | `/api/dashboard/endpoints` | pourcentage documenté et fiches en retard |
| GET | `/api/alerts?status=open` | alertes normalisées |
| GET | `/api/reports/latest?type=weekly` | dernier rapport |
| POST | `/api/reports` | création d'un rapport |

Exemple d'appel avec PowerShell :

```powershell
$headers = @{ "x-api-key" = "COLLER_ICI_LA_CLE_N8N" }
Invoke-RestMethod -Uri "http://localhost:3000/api/cycles/current/tasks" -Headers $headers
```

Ne jamais mettre la clé réelle dans ce guide, dans Git ou dans une capture d'écran.

## 4. Installer la base de données

Depuis `api/` :

```powershell
cd c:\Users\USER\Desktop\Shoya-Portal-Dev\api
npx prisma generate
npx prisma migrate deploy
npm install
npm run build
```

Sur une base locale nouvelle ou inexistante :

```powershell
npx prisma migrate dev
npx prisma db seed
```

La migration `20261211143800_add_weekly_reports` crée la table des rapports hebdomadaires.

## 5. Configurer l'environnement backend

Ajouter dans `api/.env` :

```ini
N8N_REPORT_API_KEY="CLE_HEX_ALEATOIRE_ET_LONGUE"
```

Générer une clé :

```powershell
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Redémarrer l'API après modification :

```powershell
cd c:\Users\USER\Desktop\Shoya-Portal-Dev\api
npm run start:dev
```

L'API doit être disponible à :

```text
http://localhost:3000/api/health
```

Pour n8n en Docker ou sur un autre serveur, remplacer `localhost` par l'URL publique HTTPS du portail.

## 6. Importer le workflow n8n

1. Ouvrir n8n.
2. Importer [rapport-hebdomadaire-pilotage.n8n.json](rapport-hebdomadaire-pilotage.n8n.json).
3. Ouvrir le nœud **Configuration**.
4. Modifier les valeurs.
5. Rester sur **workflow inactif** jusqu'au premier test réussi.

Configuration locale exemple :

| Champ | Valeur |
|---|---|
| `portalUrl` | `http://localhost:3000` |
| `githubOwner` | `Shoya-labs` |
| `recipients` | adresse de test |
| `fromEmail` | adresse vérifiée SMTP |
| `cycleWeeks` | `6` |
| `prThresholdDays` | `3` |
| `inactivityDays` | `3` |
| `docDelayHours` | `48` |
| `aiEnabled` | `true` pour utiliser Gemini; `false` pour tester sans IA |

## 7. Credential portail n8n

Dans n8n, créer **Header Auth** :

```text
Name:  x-api-key
Value: <N8N_REPORT_API_KEY>
```

Sélectionner ce credential dans les nœuds :

- Portail - Tâches du cycle
- Portail - Endpoints
- Portail - Alertes ouvertes
- Portail - Dernier rapport
- Archiver dans le portail

La clé doit être strictement identique à `N8N_REPORT_API_KEY` dans `api/.env`.

## 8. Credential GitHub

Créer un credential GitHub dans n8n ou utiliser un HTTP Header Auth.

Le token doit pouvoir lire les Pull Requests des dépôts de l'organisation.

Valeur minimale recommandée :

- GitHub App avec permission `Pull requests: Read-only`;
- ou Personal Access Token avec accès aux dépôts concernés.

Le workflow interroge :

```text
https://api.github.com/search/issues
q=org:<githubOwner> is:pr is:open
```

La variable `githubOwner` doit correspondre à l'organisation réelle. Ne pas utiliser une clé personnelle en production durable.

Pour vérifier l'appel réel, ouvrir **Executions**, sélectionner une exécution et cliquer sur **GitHub - Pull Requests ouvertes**. Une réponse réussie contient `total_count` et `items`. Un `total_count` égal à `0` avec un tableau vide indique qu'aucune PR ouverte ne correspond à la recherche; une erreur du nœud indique plutôt un problème de token, de permissions ou de configuration. Le texte du rapport ne signale que les PR dépassant `prThresholdDays`.

## 9. Credential SMTP

Créer un credential n8n **SMTP** :

- hôte;
- port;
- utilisateur;
- mot de passe;
- TLS selon le fournisseur;
- adresse expéditeur vérifiée.

Pour Gmail, utiliser un mot de passe d'application.

Sélectionner ce credential dans :

- Envoyer le rapport
- Alerte administrateur

Remplacer également l'adresse de l'administrateur dans le nœud **Alerte administrateur**.

## 10. IA Gemini facultative

Le workflow appelle Gemini uniquement si `aiEnabled=true`.

Créer un credential n8n **Google Gemini (PaLM) API** avec la clé obtenue dans Google AI Studio, puis le sélectionner dans le nœud **Rédaction IA (Gemini)**. Choisir ensuite un modèle disponible dans la liste du nœud.

Le nœud natif **Google Gemini** utilise le credential sécurisé de n8n. Le prompt système et les chiffres agrégés du rapport lui sont transmis; la clé n'est pas dans le workflow exporté.

Si Gemini échoue ou si `aiEnabled=false`, le nœud **Mise en forme** utilise automatiquement le texte de secours.

## 11. Planification

Le workflow contient déjà un `Schedule Trigger` configuré pour :

```text
Vendredi
16:00
Intervalle : une semaine
Timezone : Indian/Antananarivo
```

Les données sont prises au moment de l'exécution. Aucun paramètre manuel n'est requis.

Dans les paramètres du workflow n8n :

1. choisir ce workflow comme **Error workflow**;
2. vérifier la timezone;
3. sauvegarder;
4. activer seulement après les tests ci-dessous.

## 12. Test manuel réel via PowerShell

### 12.1 Tester les routes sans le workflow

Depuis PowerShell :

```powershell
$headers = @{ "x-api-key" = "CLE_N8N_LOCALE" }

Invoke-RestMethod `
  -Uri "http://localhost:3000/api/cycles/current/tasks" `
  -Headers $headers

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

Résultat attendu :

- cycle avec `number`, `startDate`, `endDate`;
- tableau `tasks`;
- pourcentage `documentedPercent`;
- tableau `overdueEndpoints`;
- tableau `alerts`;
- un rapport ou `stats: null` au premier lancement.

Tester une clé invalide :

```powershell
$bad = @{ "x-api-key" = "mauvaise-cle" }
Invoke-RestMethod -Uri "http://localhost:3000/api/cycles/current/tasks" -Headers $bad
```

Résultat attendu : HTTP `401`.

### 12.2 Archiver un rapport test

```powershell
$headers = @{
  "x-api-key" = "CLE_N8N_LOCALE"
  "Content-Type" = "application/json"
}

$body = @{
  type = "weekly"
  cycleNumber = 14
  week = 4
  generatedAt = (Get-Date).ToUniversalTime().ToString("o")
  source = "modele"
  text = "Rapport de test n8n."
  stats = @{
    tasks = @{ total = 14; done = 9; donePercent = 64 }
    documentation = @{ documentedPercent = 78; overdueCount = 3 }
  }
} | ConvertTo-Json -Depth 6

Invoke-RestMethod `
  -Method Post `
  -Uri "http://localhost:3000/api/reports" `
  -Headers $headers `
  -Body $body
```

Puis relire :

```powershell
Invoke-RestMethod `
  -Uri "http://localhost:3000/api/reports/latest?type=weekly" `
  -Headers $headers
```

Le champ `text` doit être `Rapport de test n8n.`.

## 13. Test automatisé du backend

Depuis `api/` :

```powershell
npm test
```

La suite utilise SQLite jetable et lance :

- 28 tests E2E;
- les tests de la clé n8n;
- les agrégats de cycle;
- les endpoints et alertes;
- la création et lecture des rapports.

Résultat attendu :

```text
28 pass
0 fail
```

## 14. Test complet dans n8n

### 14.1 Premier test sans IA ni envoi réel

1. Vérifier que `aiEnabled=false`.
2. Désactiver temporairement ou remplacer l'adresse SMTP de test.
3. Exécuter **Test manuel**.
4. Vérifier chaque nœud dans l'ordre.

Points de contrôle :

| Nœud | Résultat attendu |
|---|---|
| Configuration | valeurs locales présentes |
| Portail - Tâches du cycle | `cycle` et `tasks` présents |
| Portail - Endpoints | pourcentage et liste en retard |
| Portail - Alertes ouvertes | tableau d'alertes |
| Portail - Dernier rapport | rapport précédent ou erreur 404 tolérée |
| GitHub - Pull Requests ouvertes | `total_count` et tableau `items` |
| Calculs | `stats`, `fallbackText`, `subject` |
| Mise en forme | HTML et archive |

### 14.2 Activer l'IA

1. Créer le credential **Google Gemini (PaLM) API** avec la clé Gemini et le sélectionner dans le nœud.
2. Choisir un modèle proposé par la liste du nœud.
3. Mettre `aiEnabled=true`.
4. Exécuter **Test manuel**.
5. Vérifier que le nœud **Rédaction IA (Gemini)** a réussi et contient `content.parts[0].text`.
6. Vérifier que la réponse commence par une ligne de titre.
7. Vérifier les sections Avancement, Documentation, Points d'attention.
8. Vérifier qu'aucun nom de personne n'apparaît.

### 14.3 Test SMTP réel

1. Configurer une boîte de test.
2. Mettre cette adresse dans `recipients`.
3. Exécuter **Test manuel**.
4. Vérifier l'objet :
   `Rapport de pilotage – Cycle <N>, semaine <S>/<T>`.
5. Vérifier l'affichage HTML sur téléphone et ordinateur.
6. Vérifier le lien ou les coordonnées utilisés dans l'en-tête.

### 14.4 Test d'archivage réel

Après l'envoi SMTP :

1. exécuter le nœud **Archiver dans le portail**;
2. appeler `/api/reports/latest?type=weekly`;
3. vérifier `text`, `stats`, `cycleNumber`, `week` et `generatedAt`;
4. vérifier que le prochain rapport possède des valeurs `deltaDoneTasks` et `deltaDocumentedPercent`.

## 15. Test des erreurs

### API indisponible

1. arrêter temporairement l'API;
2. exécuter le workflow;
3. vérifier que le workflow déclenche l'Error Trigger;
4. vérifier la réception de l'e-mail administrateur.

### GitHub indisponible

1. remplacer temporairement le credential GitHub par un credential invalide;
2. exécuter le workflow;
3. vérifier les retries;
4. vérifier l'e-mail administrateur.

### SMTP indisponible

1. utiliser un mot de passe invalide;
2. exécuter le workflow;
3. vérifier que l'Error Trigger reçoit l'échec.

### IA indisponible

1. utiliser une clé Gemini invalide avec `aiEnabled=true`;
2. exécuter le workflow;
3. vérifier que le nœud **Mise en forme** utilise le texte de secours;
4. vérifier que l'envoi continue.

### Le nœud Gemini retourne une erreur `404`

1. ouvrir **Rédaction IA (Gemini)** et choisir un modèle proposé par la liste;
2. confirmer que le credential **Google Gemini (PaLM) API** est sélectionné;
3. enregistrer et relancer l'exécution.

Le modèle prérempli est `Gemini 3.8 Flash`. Si la liste ne le propose pas pour votre clé, choisir un modèle disponible dans la liste.

## 16. Exemple de rapport attendu

```text
Cycle 14, semaine 4 sur 6 : risque modéré de retard

Avancement
- 9 tâches sur 14 terminées (64 %).
- Au rythme actuel, 12 tâches seront finies à la fin du cycle,
  soit 2 de moins que prévu (estimation).

Documentation
- 78 % des endpoints en production ont une fiche complète.
- 3 fiches dépassent le délai de 48 h.

Points d'attention
- NOVA-21 : Pull Request ouverte depuis 4 jours ouvrés.
- CORE-14 : aucune activité GitHub depuis 3 jours ouvrés.

À décider
- Faut-il reporter une tâche au cycle suivant pour sécuriser la livraison ?
```

## 17. Checklist de mise en production

- [ ] Base MySQL migrée.
- [ ] `N8N_REPORT_API_KEY` configurée sur l'API.
- [ ] API accessible en HTTPS.
- [ ] Credential n8n configuré avec `x-api-key`.
- [ ] Cycle courant créé.
- [ ] Tâches affectées au cycle.
- [ ] `githubRepo` configuré sur les projets.
- [ ] GitHub App ou PAT configuré.
- [ ] SMTP configuré avec adresse vérifiée.
- [ ] Gemini configuré avec un modèle réel si l'IA est activée.
- [ ] Workflow testé manuellement.
- [ ] Rapport test archivé.
- [ ] E-mails reçus sur les boîtes réelles.
- [ ] Error workflow configuré.
- [ ] Workflow activé.

## 18. Sécurité

- ne jamais exporter les credentials n8n dans Git;
- faire tourner la clé n8n si elle est suspectée;
- utiliser HTTPS en production;
- limiter les clés GitHub aux dépôts nécessaires;
- ne pas envoyer de noms ou d'e-mails à Gemini;
- ne pas mettre les mots de passe SMTP dans le workflow;
- conserver les rapports comme données internes;
- tester les 404 de rapport au premier cycle comme cas normal.
