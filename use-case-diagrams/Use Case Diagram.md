flowchart LR
    READER(["👤 READER<br/>(Lecteur)"])
    DOC(["👤 DOC<br/>(Rédacteur Doc)"])
    DEV(["👤 DEV<br/>(Développeur)"])
    LEAD(["👤 LEAD<br/>(Tech Lead)"])
    ADMIN(["👤 ADMIN<br/>(Administrateur)"])
    GITHUB(["⚙️ GitHub / CI<br/>(Système Externe)"])

    DOC -.->|hérite de| READER
    DEV -.->|hérite de| READER
    LEAD -.->|hérite de| DEV
    LEAD -.->|hérite de| DOC
    ADMIN -.->|hérite de| LEAD

    subgraph SYSTEM ["Système : Portail Dev Shoya (Shoya-Portal-Dev)"]
        direction TB

        subgraph MOD_BASE ["Socle Utilisateur & Consultation"]
            UC_AUTH(["S'authentifier (Login / 2FA)"])
            UC_RBAC(["Contrôler les permissions RBAC"])
            UC_DOC_VIEW(["Consulter tableau de bord et documentation API"])
            UC_TASK_VIEW(["Consulter projets, tâches et activité GitHub"])
            UC_ABS_REQ(["Gérer ses demandes d'absence"])
        end

        subgraph MOD_DOC ["Documentation API"]
            UC_DOC_EDIT(["Rédiger fiches Endpoint, guides et sections"])
            UC_DOC_PUB(["Valider, publier et restaurer versions d'Endpoints"])
        end

        subgraph MOD_LEAD ["Pilotage Projets, Tâches & Validation"]
            UC_TASKS(["Gérer tâches, cycles et import CSV"])
            UC_PROJ_CONF(["Configurer projets, sections et codes d'erreur"])
            UC_ABS_REV(["Valider absences et consulter l'audit"])
        end

        subgraph MOD_ADMIN ["Administration Système & RBAC"]
            UC_USERS(["Gérer utilisateurs et sécurité (Reset MDP / 2FA)"])
            UC_ROLES(["Gérer les rôles et matrice des permissions RBAC"])
            UC_PROJ_ADMIN(["Créer/supprimer projets et renouveler tokens CI"])
            UC_SYS_CONF(["Configurer réglages et exporter audits/absences"])
        end

        subgraph MOD_EXT ["Intégrations Automatisées"]
            UC_CI(["Synchroniser webhooks GitHub et imports OpenAPI"])
        end
    end

    READER --- UC_AUTH
    READER --- UC_DOC_VIEW
    READER --- UC_TASK_VIEW
    READER --- UC_ABS_REQ

    DOC --- UC_DOC_EDIT
    DOC --- UC_DOC_PUB

    DEV --- UC_DOC_EDIT

    LEAD --- UC_TASKS
    LEAD --- UC_PROJ_CONF
    LEAD --- UC_ABS_REV

    ADMIN --- UC_USERS
    ADMIN --- UC_ROLES
    ADMIN --- UC_PROJ_ADMIN
    ADMIN --- UC_SYS_CONF

    UC_CI --- GITHUB

    UC_AUTH -.->|"<<include>>"| UC_RBAC

    classDef actorStyle fill:#f8fafc,stroke:#334155,stroke-width:2px,color:#0f172a,font-weight:bold;
    classDef ucStyle fill:#ffffff,stroke:#475569,stroke-width:1.5px,color:#1e293b;
    classDef extStyle fill:#f1f5f9,stroke:#0f172a,stroke-width:2px,stroke-dasharray: 5 5,color:#0f172a,font-weight:bold;

    class READER,DOC,DEV,LEAD,ADMIN actorStyle;
    class GITHUB extStyle;
    class UC_AUTH,UC_RBAC,UC_DOC_VIEW,UC_TASK_VIEW,UC_ABS_REQ,UC_DOC_EDIT,UC_DOC_PUB,UC_TASKS,UC_PROJ_CONF,UC_ABS_REV,UC_USERS,UC_ROLES,UC_PROJ_ADMIN,UC_SYS_CONF,UC_CI ucStyle;
