# Portail Dev Shoya

Portail interne de Shoya Labs : documentation des API, suivi d'avancement calculé depuis GitHub, et gestion des absences.

Le projet comprend trois composants distincts exécutables manuellement sans Docker :
- **Backend API (`api/`)** : NestJS 10 + Prisma 7 + MySQL 8 (Port `3000`)
- **Frontend v1 (`web/`)** : React 18 + Vite + TypeScript (Port `5173`), connecté à l'API backend
- **Frontend v2 (`web_v2/`)** : React 19 + Tailwind CSS + Vite (Port `5174`), refonte UI **100% statique** avec données fictives (mock data), sans aucun appel API

Pour tester le portail avec le dépôt NestJS de test relié à GitHub, suivre le [guide de test de bout en bout de l'application NestJS](./GUIDE_TEST_E2E_APP_NESTJS.md).

---

## 1. Prérequis système

- **Node.js** : version 20 ou supérieure (recommandé Node.js 22+)
- **MySQL** : serveur MySQL 8 (ou MariaDB 10.6+) en cours d'exécution locale

---

## 2. Configuration de la base de données MySQL existante

Le projet utilise l'instance MySQL existante sur votre machine.

- **Hôte** : `localhost`
- **Port** : `3306`
- **Base de données** : `shoya-portal-dev`
- **Utilisateur** : `root`
- **Mot de passe** : `rootpassword`
- **Chaîne de connexion** :
  ```
  mysql://root:rootpassword@localhost:3306/shoya-portal-dev?allowPublicKeyRetrieval=true&useSSL=false
  ```

---

## 3. Configuration des fichiers d'environnement (.env)

### A. Backend (`api/.env`)
Le fichier `api/.env` configure l'accès à la base de données, la sécurité JWT, le port du serveur et les options d'intégration :

```ini
# --- Base de données MySQL (instance locale) ---
DATABASE_URL=mysql://root:rootpassword@localhost:3306/shoya-portal-dev?allowPublicKeyRetrieval=true&useSSL=false

# --- Sécurité ---
JWT_SECRET=7f8b9c0d1e2f3a4b5c6d7e8f9a0b1c2d3e4f5a6b7c8d9e0f1a2b3c4d5e6f7a8b9c0d1e2f3a4b5c6d7e8f9a0b1c2d3e4f
JWT_EXPIRES_IN=12h
REQUIRE_2FA=true
TOTP_ISSUER=Portail Dev Shoya

# --- Serveur API ---
PORT=3000
APP_URL=http://localhost:5173
CORS_ORIGINS=http://localhost:5173

# --- Compte Administrateur Initial ---
ADMIN_EMAIL=admin@shoya.local
ADMIN_NAME=Administrateur
ADMIN_PASSWORD=AdminPassword123!

# --- Webhook GitHub ---
GITHUB_WEBHOOK_SECRET=shoya_github_webhook_secret_local_dev

# --- SMTP (optionnel) ---
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=misandratra.harena3@gmail.com
SMTP_PASSWORD=eqnp lafw selv eahj
SMTP_FROM=Portail Dev Shoya <no-reply@shoya.local>
```

### B. Frontend v1 (`web/`)
Le proxy Vite (`web/vite.config.ts`) est configuré pour rediriger automatiquement `/api` vers l'API backend sur `http://localhost:3000`.

### C. Frontend v2 (`web_v2/`)
Entièrement autonome et statique. Ne nécessite aucun fichier `.env` ni connexion backend.

---

## 4. Installation des dépendances

Vous pouvez tout installer d'un coup depuis la racine du projet ou dossier par dossier.

### Option 1 : Depuis la racine
```bash
npm run install:all
```
*(ou individuellement : `npm run install:api`, `npm run install:web`, `npm run install:web_v2`)*

### Option 2 : Dans chaque dossier
```bash
# Backend
cd api && npm install

# Frontend v1
cd ../web && npm install

# Frontend v2
cd ../web_v2 && npm install
```

---

## 5. Initialisation des tables & données (Backend)

Si la base de données MySQL `shoya-portal-dev` est vide :

```bash
cd api
# Appliquer les tables selon le schéma Prisma
npx prisma db push

# Créer uniquement le compte administrateur initial
npm run seed
```

---

## 6. Commandes d'exécution, arrêt et redémarrage

### A. Backend NestJS (`api/`)
- **Port utilisé** : `3000`
- **Dépendance** : Nécessite que le serveur MySQL local soit démarré sur le port 3306.
- **Démarrage (mode développement)** :
  ```bash
  # Depuis la racine :
  npm run dev:api
  # Ou depuis api/ :
  cd api && npm run start:dev
  ```
- **Démarrage (mode production compilé)** :
  ```bash
  npm run build:api
  npm start
  ```
- **Arrêt** : `Ctrl + C` dans le terminal d'exécution.
- **Redémarrage** : Relancer la commande de démarrage ou modifier un fichier en mode dev (`ts-node` recharge automatiquement).

### B. Frontend v1 React (`web/`)
- **Port utilisé** : `5173`
- **Dépendance** : Requiert le backend `api` sur le port 3000 pour les requêtes dynamiques.
- **Démarrage (mode développement)** :
  ```bash
  # Depuis la racine :
  npm run dev:web
  # Ou depuis web/ :
  cd web && npm run dev
  ```
- **Arrêt** : `Ctrl + C` dans le terminal.
- **Redémarrage** : Relancer `npm run dev:web`.

### C. Frontend v2 Refonte UI (`web_v2/`)
- **Port utilisé** : `5173` (ou `5174` si le port 5173 est déjà occupé par `web/`)
- **Dépendance** : **Aucune**. 100% statique et indépendant.
- **Démarrage (mode développement)** :
  ```bash
  # Depuis la racine :
  npm run dev:web_v2
  # Ou depuis web_v2/ :
  cd web_v2 && npm run dev
  ```
- **Arrêt** : `Ctrl + C` dans le terminal.
- **Redémarrage** : Relancer `npm run dev:web_v2`.

---

## 7. Tests automatisés

Pour lancer la suite de tests de bout en bout de l'API (18 tests E2E sur SQLite temporaire) :

```bash
cd api
npm test
```

---

## 8. Arborescence du projet

```
Shoya-Portal-Dev/
├── api/                      # Backend NestJS (Prisma 7, MySQL 8)
│   ├── prisma/
│   │   ├── schema.prisma     # Schéma de la base de données
│   │   └── seed.ts           # Script d'amorçage
│   ├── src/                  # Modules métier NestJS
│   ├── test/                 # Tests automatisés E2E
│   └── .env                  # Variables d'environnement du backend
├── web/                      # Frontend v1 fonctionnel connecté à l'API (React 18 + TS)
├── web_v2/                   # Frontend v2 statique avec données fictives (React 19)
├── ci/                       # Intégrations CI et OpenAPI
├── .gitignore                # Exclusion des secrets, builds et dépendances
├── package.json              # Scripts d'orchestration racine sans Docker
└── README.md                 # Documentation du projet
```
