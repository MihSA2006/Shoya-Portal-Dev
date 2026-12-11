# Dictionnaire des Données — Portail Dev Shoya (`Shoya-Portal-Dev`)

Ce document présente le **dictionnaire des données** du système d'information **Shoya-Portal-Dev**, basé sur le schéma relationnel MySQL (Prisma ORM). Il regroupe l'ensemble des **ables** et **énumérations** du système, classées par domaine fonctionnel.

---

## 1. Domaine Sécurité, Utilisateurs & RBAC

### 1.1. Table `Role`
**Description :** Stocke les rôles fonctionnels et dynamiques du système de contrôle d'accès basé sur les rôles (RBAC), tels que `ADMIN`, `LEAD`, `DEV`, `DOC` ou `READER`.

| Element | Définition | Type | Contraintes |
| :--- | :--- | :--- | :--- |
| `roleId` | Identifiant unique du rôle | `INT` | `PK`, `AUTO_INCREMENT`, `NOT NULL` |
| `code` | Code technique unique du rôle | `VARCHAR(191)` | `UNIQUE`, `NOT NULL` |
| `label` | Libellé d'affichage du rôle | `VARCHAR(100)` | `NOT NULL` |
| `description` | Description détaillée des responsabilités du rôle | `TEXT` | `NULL` |
| `color` | Couleur d'affichage du badge dans l'interface | `VARCHAR(191)` | `NULL`, `DEFAULT 'var(--accent)'` |
| `system` | Indique s'il s'agit d'un rôle système prédéfini | `BOOLEAN` | `NOT NULL`, `DEFAULT false` |
| `locked` | Empêche la suppression ou modification critique du rôle | `BOOLEAN` | `NOT NULL`, `DEFAULT false` |
| `createdAt` | Date et heure de création du rôle | `DATETIME` | `NOT NULL`, `DEFAULT CURRENT_TIMESTAMP` |
| `updatedAt` | Date et heure de dernière mise à jour | `DATETIME` | `NOT NULL`, `ON UPDATE CURRENT_TIMESTAMP` |

---

### 1.2. Table `Action`
**Description :** Référencie l'ensemble des permissions atomiques disponibles dans l'application (catalogue des actions protégées par `@RequirePermission`).

| Element | Définition | Type | Contraintes |
| :--- | :--- | :--- | :--- |
| `actionId` | Identifiant unique de l'action | `INT` | `PK`, `AUTO_INCREMENT`, `NOT NULL` |
| `code` | Code unique de la permission (ex. `endpoints.publish`) | `VARCHAR(191)` | `UNIQUE`, `NOT NULL` |
| `label` | Libellé descriptif de la permission | `VARCHAR(255)` | `NOT NULL` |

---

### 1.3. Table `RoleAction`
**Description :** Table d'association (relation N-N) reliant les rôles aux actions autorisées pour former la matrice dynamique des permissions RBAC.

| Element | Définition | Type | Contraintes |
| :--- | :--- | :--- | :--- |
| `roleId` | Identifiant du rôle concerné | `INT` | `PK`, `FK -> Role(roleId)`, `ON DELETE CASCADE`, `NOT NULL` |
| `actionId` | Identifiant de l'action autorisée | `INT` | `PK`, `FK -> Action(actionId)`, `ON DELETE CASCADE`, `NOT NULL` |

---

### 1.4. Table `User`
**Description :** Contient les comptes utilisateurs de la plateforme, leurs informations d'authentification (mot de passe haché, 2FA TOTP) et leur rattachement à un rôle.

| Element | Définition | Type | Contraintes |
| :--- | :--- | :--- | :--- |
| `userId` | Identifiant unique de l'utilisateur | `INT` | `PK`, `AUTO_INCREMENT`, `NOT NULL` |
| `email` | Adresse e-mail professionnelle servant d'identifiant | `VARCHAR(191)` | `UNIQUE`, `NOT NULL` |
| `name` | Nom complet de l'utilisateur | `VARCHAR(191)` | `NOT NULL` |
| `passwordHash` | Empreinte chiffrée (bcrypt) du mot de passe | `VARCHAR(191)` | `NOT NULL` |
| `roleId` | Identifiant du rôle attribué à l'utilisateur | `INT` | `FK -> Role(roleId)`, `ON DELETE SET NULL`, `NULL` |
| `githubLogin` | Identifiant GitHub de l'utilisateur (pour associer les webhooks) | `VARCHAR(191)` | `UNIQUE`, `NULL` |
| `active` | Statut d'activation du compte | `BOOLEAN` | `NOT NULL`, `DEFAULT true` |
| `twoFactorSecret` | Clé secrète TOTP pour la double authentification (2FA) | `VARCHAR(191)` | `NULL` |
| `twoFactorEnabled` | Indique si la double authentification (2FA) est activée | `BOOLEAN` | `NOT NULL`, `DEFAULT false` |
| `lastLoginAt` | Date et heure de la dernière connexion réussie | `DATETIME` | `NULL` |
| `createdAt` | Date et heure de création du compte | `DATETIME` | `NOT NULL`, `DEFAULT CURRENT_TIMESTAMP` |
| `updatedAt` | Date et heure de dernière modification | `DATETIME` | `NOT NULL`, `ON UPDATE CURRENT_TIMESTAMP` |

---

### 1.5. Table `ProjectAccess`
**Description :** Table d'association (N-N) permettant de restreindre la visibilité d'un utilisateur non administrateur à une liste spécifique de projets.

| Element | Définition | Type | Contraintes |
| :--- | :--- | :--- | :--- |
| `userId` | Identifiant de l'utilisateur | `INT` | `PK`, `FK -> User(userId)`, `ON DELETE CASCADE`, `NOT NULL` |
| `projectId` | Identifiant du projet autorisé | `INT` | `PK`, `FK -> Project(projectId)`, `ON DELETE CASCADE`, `NOT NULL` |

---

## 2. Domaine Projets & Documentation API

### 2.1. Table `Project`
**Description :** Représente un projet logiciel suivi dans le portail, incluant son préfixe de tâches, son dépôt GitHub, ses URLs d'environnement et son jeton d'intégration CI.

| Element | Définition | Type | Contraintes |
| :--- | :--- | :--- | :--- |
| `projectId` | Identifiant unique du projet | `INT` | `PK`, `AUTO_INCREMENT`, `NOT NULL` |
| `key` | Préfixe unique des codes de tâches (ex. `NOVA`) | `VARCHAR(191)` | `UNIQUE`, `NOT NULL` |
| `name` | Nom officiel du projet | `VARCHAR(191)` | `NOT NULL` |
| `description` | Description générale du projet | `TEXT` | `NULL` |
| `shortDescription` | Résumé court affiché sur les cartes de présentation | `TEXT` | `NULL` |
| `detailedDescription` | Présentation détaillée de l'architecture et du contexte | `TEXT` | `NULL` |
| `techStack` | Liste structurée des technologies utilisées | `JSON` | `NULL` |
| `githubRepo` | Nom complet du dépôt GitHub (ex. `Shoya-labs/novapay-api`) | `VARCHAR(191)` | `UNIQUE`, `NULL` |
| `baseUrls` | URLs de base par environnement (`local`, `staging`, `production`) | `JSON` | `NULL` |
| `apiToken` | Jeton d'authentification utilisé par la CI (OpenAPI, branch-check) | `VARCHAR(191)` | `UNIQUE`, `NOT NULL` |
| `order` | Position d'affichage du projet dans la liste | `INT` | `NOT NULL`, `DEFAULT 0` |
| `createdAt` | Date et heure de création du projet | `DATETIME` | `NOT NULL`, `DEFAULT CURRENT_TIMESTAMP` |
| `updatedAt` | Date et heure de dernière mise à jour | `DATETIME` | `NOT NULL`, `ON UPDATE CURRENT_TIMESTAMP` |

---

### 2.2. Table `Section`
**Description :** Regroupe logiquement les endpoints d'un projet par domaine fonctionnel ou module (ex. Authentification, Portefeuille).

| Element | Définition | Type | Contraintes |
| :--- | :--- | :--- | :--- |
| `sectionId` | Identifiant unique de la section | `INT` | `PK`, `AUTO_INCREMENT`, `NOT NULL` |
| `projectId` | Identifiant du projet parent | `INT` | `FK -> Project(projectId)`, `ON DELETE CASCADE`, `NOT NULL` |
| `name` | Nom de la section | `VARCHAR(191)` | `NOT NULL` |
| `order` | Ordre d'affichage de la section dans le projet | `INT` | `NOT NULL`, `DEFAULT 0` |

---

### 2.3. Table `Endpoint`
**Description :** Entité centrale de la documentation API décrivant une route HTTP, son cycle de vie technique, son état de relecture, sa complétude et sa synchronisation OpenAPI.

| Element | Définition | Type | Contraintes |
| :--- | :--- | :--- | :--- |
| `endpointId` | Identifiant unique de l'endpoint | `INT` | `PK`, `AUTO_INCREMENT`, `NOT NULL` |
| `sectionId` | Identifiant de la section de rattachement | `INT` | `FK -> Section(sectionId)`, `ON DELETE CASCADE`, `NOT NULL` |
| `method` | Méthode HTTP de la route | `ENUM(HttpMethod)` | `NOT NULL`, `UNIQUE(sectionId, method, path, version)` |
| `path` | Chemin de la route (ex. `/v1/wallet/withdraw`) | `VARCHAR(191)` | `NOT NULL`, `UNIQUE(sectionId, method, path, version)` |
| `version` | Version de l'API | `VARCHAR(191)` | `NOT NULL`, `DEFAULT 'v1'`, `UNIQUE(sectionId, method, path, version)` |
| `title` | Titre fonctionnel de la fiche endpoint | `VARCHAR(255)` | `NOT NULL` |
| `description` | Description détaillée du comportement de l'endpoint | `TEXT` | `NULL` |
| `authRequired` | Précisions sur le mécanisme d'authentification requis | `TEXT` | `NULL` |
| `notes` | Notes techniques complémentaires | `TEXT` | `NULL` |
| `status` | État dans le cycle de vie technique (calculé via GitHub/relecture) | `ENUM(EndpointStatus)` | `NOT NULL`, `DEFAULT 'PLANNED'` |
| `reviewState` | État dans le circuit éditorial de validation | `ENUM(ReviewState)` | `NOT NULL`, `DEFAULT 'DRAFT'` |
| `ownerId` | Identifiant de l'utilisateur responsable de la fiche | `INT` | `FK -> User(userId)`, `ON DELETE SET NULL`, `NULL` |
| `order` | Ordre d'affichage dans la section | `INT` | `NOT NULL`, `DEFAULT 0` |
| `completeness` | Score de complétude documentaire (de 0 à 100) | `INT` | `NOT NULL`, `DEFAULT 0` |
| `inOpenApi` | Indique si l'endpoint était présent dans le dernier import Swagger | `BOOLEAN` | `NOT NULL`, `DEFAULT false` |
| `openApiDrift` | Détails des écarts détectés lors du dernier import OpenAPI | `JSON` | `NULL` |
| `prodAt` | Date de première mise en production constatée | `DATETIME` | `NULL` |
| `documentedAt` | Date à laquelle l'endpoint a atteint le statut `DOCUMENTED` | `DATETIME` | `NULL` |
| `createdAt` | Date et heure de création de la fiche | `DATETIME` | `NOT NULL`, `DEFAULT CURRENT_TIMESTAMP` |
| `updatedAt` | Date et heure de dernière modification | `DATETIME` | `NOT NULL`, `ON UPDATE CURRENT_TIMESTAMP` |

---

### 2.4. Table `Parameter`
**Description :** Décrit les paramètres d'entrée et de sortie d'un endpoint avec support d'arborescence récursive (objets et tableaux imbriqués).

| Element | Définition | Type | Contraintes |
| :--- | :--- | :--- | :--- |
| `parameterId` | Identifiant unique du paramètre | `INT` | `PK`, `AUTO_INCREMENT`, `NOT NULL` |
| `endpointId` | Identifiant de l'endpoint associé | `INT` | `FK -> Endpoint(endpointId)`, `ON DELETE CASCADE`, `NOT NULL` |
| `location` | Emplacement du paramètre dans la requête ou réponse | `ENUM(ParamLocation)` | `NOT NULL` |
| `name` | Nom du champ ou paramètre | `VARCHAR(191)` | `NOT NULL` |
| `type` | Type de donnée (`string`, `number`, `integer`, `boolean`, `object`, `array`) | `VARCHAR(191)` | `NOT NULL` |
| `required` | Indique si le paramètre est obligatoire | `BOOLEAN` | `NOT NULL`, `DEFAULT false` |
| `defaultValue` | Valeur par défaut éventuelle | `VARCHAR(500)` | `NULL` |
| `constraints` | Contraintes de validation (min, max, regex, enum, etc.) | `VARCHAR(500)` | `NULL` |
| `description` | Explication fonctionnelle du paramètre | `TEXT` | `NULL` |
| `parentId` | Identifiant du paramètre parent (pour structures imbriquées) | `INT` | `FK -> Parameter(parameterId)`, `ON DELETE CASCADE`, `NULL` |
| `order` | Ordre d'affichage du paramètre | `INT` | `NOT NULL`, `DEFAULT 0` |

---

### 2.5. Table `Example`
**Description :** Stocke les exemples JSON de requêtes et de réponses (succès ou erreur) illustrant l'utilisation d'un endpoint.

| Element | Définition | Type | Contraintes |
| :--- | :--- | :--- | :--- |
| `exampleId` | Identifiant unique de l'exemple | `INT` | `PK`, `AUTO_INCREMENT`, `NOT NULL` |
| `endpointId` | Identifiant de l'endpoint illustré | `INT` | `FK -> Endpoint(endpointId)`, `ON DELETE CASCADE`, `NOT NULL` |
| `kind` | Catégorie de l'exemple (requête, succès, erreur) | `ENUM(ExampleKind)` | `NOT NULL` |
| `title` | Titre descriptif de l'exemple | `VARCHAR(255)` | `NULL` |
| `httpStatus` | Code statut HTTP associé (ex. 200, 400, 404) | `INT` | `NULL` |
| `body` | Contenu JSON validé de l'exemple | `TEXT` | `NOT NULL` |
| `order` | Ordre d'affichage de l'exemple | `INT` | `NOT NULL`, `DEFAULT 0` |

---

### 2.6. Table `ErrorCode`
**Description :** Répertorie les codes d'erreur métier ou HTTP propres à un projet ou spécifiques à un endpoint donné.

| Element | Définition | Type | Contraintes |
| :--- | :--- | :--- | :--- |
| `errorCodeId` | Identifiant unique du code d'erreur | `INT` | `PK`, `AUTO_INCREMENT`, `NOT NULL` |
| `projectId` | Identifiant du projet concerné | `INT` | `FK -> Project(projectId)`, `ON DELETE CASCADE`, `NOT NULL` |
| `endpointId` | Identifiant de l'endpoint spécifique (si applicable) | `INT` | `FK -> Endpoint(endpointId)`, `ON DELETE CASCADE`, `NULL` |
| `code` | Code d'erreur technique ou métier | `VARCHAR(191)` | `NOT NULL` |
| `message` | Message d'erreur retourné par l'API | `VARCHAR(500)` | `NOT NULL` |
| `explanation` | Explication détaillée et piste de résolution | `TEXT` | `NULL` |

---

### 2.7. Table `Guide`
**Description :** Stocke les guides d'intégration et articles documentaires au format Markdown/texte long associés à un projet.

| Element | Définition | Type | Contraintes |
| :--- | :--- | :--- | :--- |
| `guideId` | Identifiant unique du guide | `INT` | `PK`, `AUTO_INCREMENT`, `NOT NULL` |
| `projectId` | Identifiant du projet parent | `INT` | `FK -> Project(projectId)`, `ON DELETE CASCADE`, `NOT NULL` |
| `title` | Titre du guide | `VARCHAR(191)` | `NOT NULL` |
| `content` | Contenu complet du guide | `LONGTEXT` | `NOT NULL` |
| `order` | Ordre d'affichage dans le menu documentation | `INT` | `NOT NULL`, `DEFAULT 0` |
| `createdAt` | Date et heure de création | `DATETIME` | `NOT NULL`, `DEFAULT CURRENT_TIMESTAMP` |
| `updatedAt` | Date et heure de dernière modification | `DATETIME` | `NOT NULL`, `ON UPDATE CURRENT_TIMESTAMP` |

---

### 2.8. Table `Comment`
**Description :** Enregistre les commentaires de relecture et retours collaboratifs laissés sur une fiche endpoint.

| Element | Définition | Type | Contraintes |
| :--- | :--- | :--- | :--- |
| `commentId` | Identifiant unique du commentaire | `INT` | `PK`, `AUTO_INCREMENT`, `NOT NULL` |
| `endpointId` | Identifiant de l'endpoint commenté | `INT` | `FK -> Endpoint(endpointId)`, `ON DELETE CASCADE`, `NOT NULL` |
| `authorId` | Identifiant de l'auteur du commentaire | `INT` | `FK -> User(userId)`, `ON DELETE CASCADE`, `NOT NULL` |
| `body` | Contenu textuel du commentaire | `TEXT` | `NOT NULL` |
| `resolved` | Indique si la remarque a été résolue | `BOOLEAN` | `NOT NULL`, `DEFAULT false` |
| `createdAt` | Date et heure de création du commentaire | `DATETIME` | `NOT NULL`, `DEFAULT CURRENT_TIMESTAMP` |

---

## 3. Domaine Suivi des Tâches, Cycles & Intégrations CI/CD

### 3.1. Table `Cycle`
**Description :** Représente un cycle de développement (sprint) borné dans le temps et doté d'un objectif.

| Element | Définition | Type | Contraintes |
| :--- | :--- | :--- | :--- |
| `cycleId` | Identifiant unique du cycle | `INT` | `PK`, `AUTO_INCREMENT`, `NOT NULL` |
| `number` | Numéro séquentiel unique du cycle | `INT` | `UNIQUE`, `NOT NULL` |
| `startDate` | Date de début du cycle | `DATETIME` | `NOT NULL` |
| `endDate` | Date de fin du cycle | `DATETIME` | `NOT NULL` |
| `goal` | Objectif principal du cycle | `TEXT` | `NULL` |

---

### 3.2. Table `Task`
**Description :** Modélise une tâche technique de développement liée à un projet, éventuellement à un cycle, une branche Git et une Pull Request.

| Element | Définition | Type | Contraintes |
| :--- | :--- | :--- | :--- |
| `taskId` | Identifiant unique de la tâche | `INT` | `PK`, `AUTO_INCREMENT`, `NOT NULL` |
| `code` | Code unique de suivi de la tâche (ex. `NOVA-12`) | `VARCHAR(191)` | `UNIQUE`, `NOT NULL` |
| `projectId` | Identifiant du projet auquel appartient la tâche | `INT` | `FK -> Project(projectId)`, `ON DELETE CASCADE`, `NOT NULL` |
| `cycleId` | Identifiant du cycle de planification | `INT` | `FK -> Cycle(cycleId)`, `ON DELETE SET NULL`, `NULL` |
| `title` | Intitulé de la tâche | `VARCHAR(255)` | `NOT NULL` |
| `description` | Description détaillée des travaux attendus | `TEXT` | `NULL` |
| `assigneeId` | Identifiant du développeur assigné | `INT` | `FK -> User(userId)`, `ON DELETE SET NULL`, `NULL` |
| `status` | État d'avancement de la tâche | `ENUM(TaskStatus)` | `NOT NULL`, `DEFAULT 'TODO'` |
| `branch` | Nom de la branche Git associée | `VARCHAR(191)` | `NULL` |
| `prNumber` | Numéro de la Pull Request GitHub associée | `INT` | `NULL` |
| `prUrl` | Lien URL vers la Pull Request GitHub | `VARCHAR(500)` | `NULL` |
| `lastActivity` | Date et heure de la dernière activité détectée sur la tâche | `DATETIME` | `NULL` |
| `createdAt` | Date et heure de création de la tâche | `DATETIME` | `NOT NULL`, `DEFAULT CURRENT_TIMESTAMP` |
| `updatedAt` | Date et heure de dernière mise à jour | `DATETIME` | `NOT NULL`, `ON UPDATE CURRENT_TIMESTAMP` |

---

### 3.3. Table `TaskSubtask`
**Description :** Représente les critères d'acceptation (sous-tâches) d'une tâche, pouvant être cochés manuellement ou automatiquement via GitHub.

| Element | Définition | Type | Contraintes |
| :--- | :--- | :--- | :--- |
| `taskSubtaskId` | Identifiant unique alphanumérique (CUID) du critère | `VARCHAR(191)` | `PK`, `NOT NULL` |
| `taskId` | Identifiant de la tâche parente | `INT` | `FK -> Task(taskId)`, `ON DELETE CASCADE`, `INDEX(taskId, order)`, `NOT NULL` |
| `text` | Libellé du critère d'acceptation | `VARCHAR(255)` | `NOT NULL` |
| `description` | Précisions complémentaires sur le critère | `TEXT` | `NULL` |
| `done` | Indique si le critère est validé | `BOOLEAN` | `NOT NULL`, `DEFAULT false` |
| `autoChecked` | Indique si la validation a été déclenchée automatiquement | `BOOLEAN` | `NOT NULL`, `DEFAULT false` |
| `order` | Position d'affichage dans la liste des critères | `INT` | `NOT NULL`, `DEFAULT 0` |
| `createdAt` | Date et heure de création | `DATETIME` | `NOT NULL`, `DEFAULT CURRENT_TIMESTAMP` |
| `updatedAt` | Date et heure de dernière mise à jour | `DATETIME` | `NOT NULL`, `ON UPDATE CURRENT_TIMESTAMP` |

---

### 3.4. Table `TaskEndpoint`
**Description :** Table d'association (N-N) reliant les tâches de développement aux fiches endpoints concernées afin d'appliquer la règle « pas documenté = pas terminé ».

| Element | Définition | Type | Contraintes |
| :--- | :--- | :--- | :--- |
| `taskId` | Identifiant de la tâche | `INT` | `PK`, `FK -> Task(taskId)`, `ON DELETE CASCADE`, `NOT NULL` |
| `endpointId` | Identifiant de l'endpoint lié | `INT` | `PK`, `FK -> Endpoint(endpointId)`, `ON DELETE CASCADE`, `NOT NULL` |

---

### 3.5. Table `GithubEvent`
**Description :** Journalise les événements reçus via les webhooks GitHub (`create`, `push`, `pull_request`, `deployment_status`) tout en assurant la déduplication.

| Element | Définition | Type | Contraintes |
| :--- | :--- | :--- | :--- |
| `githubEventId` | Identifiant unique de l'événement enregistré | `INT` | `PK`, `AUTO_INCREMENT`, `NOT NULL` |
| `deliveryId` | Identifiant unique de livraison fourni par GitHub | `VARCHAR(191)` | `UNIQUE`, `NULL` |
| `type` | Type d'événement GitHub (avec action éventuelle) | `VARCHAR(191)` | `NOT NULL` |
| `repo` | Nom complet du dépôt GitHub émetteur | `VARCHAR(191)` | `NOT NULL` |
| `branch` | Nom de la branche concernée | `VARCHAR(191)` | `NULL` |
| `prNumber` | Numéro de Pull Request concernée | `INT` | `NULL` |
| `actor` | Login GitHub de l'auteur de l'événement | `VARCHAR(191)` | `NULL` |
| `taskId` | Identifiant de la tâche correspondante identifiée | `INT` | `FK -> Task(taskId)`, `ON DELETE SET NULL`, `NULL` |
| `payload` | Extrait structuré des données du webhook | `JSON` | `NULL` |
| `createdAt` | Date et heure de réception de l'événement | `DATETIME` | `NOT NULL`, `DEFAULT CURRENT_TIMESTAMP` |

---

### 3.6. Table `OpenApiImport`
**Description :** Conserve l'historique et les rapports différentiels des imports de spécifications OpenAPI/Swagger envoyés par la CI.

| Element | Définition | Type | Contraintes |
| :--- | :--- | :--- | :--- |
| `openApiImportId` | Identifiant unique de l'import | `INT` | `PK`, `AUTO_INCREMENT`, `NOT NULL` |
| `projectId` | Identifiant du projet cible | `INT` | `FK -> Project(projectId)`, `ON DELETE CASCADE`, `NOT NULL` |
| `commit` | Identifiant (hash) du commit associé à l'import | `VARCHAR(191)` | `NULL` |
| `added` | Nombre de nouveaux endpoints détectés | `INT` | `NOT NULL`, `DEFAULT 0` |
| `changed` | Nombre d'endpoints modifiés détectés | `INT` | `NOT NULL`, `DEFAULT 0` |
| `removed` | Nombre d'endpoints absents de la spécification | `INT` | `NOT NULL`, `DEFAULT 0` |
| `report` | Rapport JSON détaillé des différences détectées | `JSON` | `NULL` |
| `createdAt` | Date et heure de l'import | `DATETIME` | `NOT NULL`, `DEFAULT CURRENT_TIMESTAMP` |

---

## 4. Domaine Absences, Audit & Paramétrage

### 4.1. Table `Absence`
**Description :** Gère les demandes d'absence des collaborateurs (congés, maladies, permissions), leur pièce justificative et leur circuit de validation.

| Element | Définition | Type | Contraintes |
| :--- | :--- | :--- | :--- |
| `absenceId` | Identifiant unique de la demande d'absence | `INT` | `PK`, `AUTO_INCREMENT`, `NOT NULL` |
| `userId` | Identifiant du demandeur | `INT` | `FK -> User(userId)`, `ON DELETE CASCADE`, `NOT NULL` |
| `type` | Catégorie d'absence | `ENUM(AbsenceType)` | `NOT NULL` |
| `startDate` | Jour de début de l'absence (inclus) | `DATETIME` | `NOT NULL` |
| `endDate` | Jour de fin de l'absence (inclus) | `DATETIME` | `NOT NULL` |
| `fullDay` | Indique si l'absence couvre des journées complètes | `BOOLEAN` | `NOT NULL`, `DEFAULT true` |
| `halfDay` | Indique si l'absence porte sur une demi-journée | `BOOLEAN` | `NOT NULL`, `DEFAULT false` |
| `startTime` | Heure de début (en cas de permission horaire) | `VARCHAR(10)` | `NULL` |
| `endTime` | Heure de fin (en cas de permission horaire) | `VARCHAR(10)` | `NULL` |
| `reason` | Motif détaillé de l'absence | `VARCHAR(500)` | `NULL` |
| `attachment` | Chemin ou nom du fichier justificatif joint | `VARCHAR(255)` | `NULL` |
| `validatorId` | Identifiant textuel du validateur désigné | `VARCHAR(100)` | `NULL` |
| `status` | Statut courant de la demande | `ENUM(AbsenceStatus)` | `NOT NULL`, `DEFAULT 'PENDING'` |
| `reviewerId` | Identifiant de l'utilisateur ayant traité la demande | `INT` | `FK -> User(userId)`, `ON DELETE SET NULL`, `NULL` |
| `reviewNote` | Commentaire ou motif laissé lors de la validation/refus | `VARCHAR(500)` | `NULL` |
| `reviewedAt` | Date et heure de la décision de validation/refus | `DATETIME` | `NULL` |
| `createdAt` | Date et heure de soumission de la demande | `DATETIME` | `NOT NULL`, `DEFAULT CURRENT_TIMESTAMP` |
| `updatedAt` | Date et heure de dernière mise à jour | `DATETIME` | `NOT NULL`, `DEFAULT CURRENT_TIMESTAMP`, `ON UPDATE CURRENT_TIMESTAMP` |

---

### 4.2. Table `Activity`
**Description :** Alimente à la fois le fil d'activité temps réel du portail et le journal d'audit de sécurité (connexions, actions critiques, IP, résultat).

| Element | Définition | Type | Contraintes |
| :--- | :--- | :--- | :--- |
| `activityId` | Identifiant unique de l'entrée d'activité/audit | `INT` | `PK`, `AUTO_INCREMENT`, `NOT NULL` |
| `type` | Type d'événement (ex. `endpoint.published`, `audit.login`) | `VARCHAR(191)` | `INDEX`, `NOT NULL` |
| `message` | Message descriptif de l'action effectuée | `TEXT` | `NOT NULL` |
| `actorId` | Identifiant de l'utilisateur à l'origine de l'action | `INT` | `FK -> User(userId)`, `ON DELETE SET NULL`, `NULL` |
| `projectId` | Identifiant du projet concerné (le cas échéant) | `INT` | `NULL` |
| `data` | Métadonnées contextuelles complémentaires | `JSON` | `NULL` |
| `ip` | Adresse IPv4 ou IPv6 du client émetteur | `VARCHAR(45)` | `NULL` |
| `result` | Résultat de l'action d'audit (`success`, `warning`, `failed`) | `VARCHAR(20)` | `NULL` |
| `createdAt` | Date et heure d'enregistrement de l'événement | `DATETIME` | `INDEX`, `NOT NULL`, `DEFAULT CURRENT_TIMESTAMP` |

---

## 5. Énumérations du Modèle de Données

| Énumération | Valeurs autorisées | Rôle |
| :--- | :--- | :--- |
| `HttpMethod` | `GET`, `POST`, `PUT`, `PATCH`, `DELETE` | Méthode HTTP d'un endpoint |
| `EndpointStatus` | `PLANNED`, `IN_DEV`, `IN_TEST`, `IN_PROD`, `DOCUMENTED`, `DEPRECATED` | Cycle de vie technique d'un endpoint |
| `ReviewState` | `DRAFT`, `IN_REVIEW`, `PUBLISHED` | Circuit éditorial de relecture d'une fiche |
| `ParamLocation` | `HEADER`, `PATH`, `QUERY`, `BODY`, `RESPONSE` | Emplacement d'un paramètre d'endpoint |
| `ExampleKind` | `REQUEST`, `RESPONSE_SUCCESS`, `RESPONSE_ERROR` | Nature d'un exemple JSON |
| `TaskStatus` | `TODO`, `IN_DEV`, `IN_TEST`, `MERGED`, `DONE` | État d'avancement d'une tâche |
| `AbsenceType` | `CONGE`, `MALADIE`, `PERMISSION`, `AUTRE` | Catégorie d'une demande d'absence |
| `AbsenceStatus` | `PENDING`, `APPROVED`, `REJECTED`, `CANCELLED` | Statut de validation d'une absence |
