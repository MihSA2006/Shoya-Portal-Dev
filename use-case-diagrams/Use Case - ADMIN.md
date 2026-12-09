flowchart LR
    ADMIN(["👤 ADMIN<br/>(Administrateur)"])

    subgraph SYSTEM ["Cas d'utilisation détaillés — Rôle ADMIN"]
        direction TB

        subgraph HERIT ["Droits Hérités"]
            UC_BASE(["Exercer les droits LEAD (Pilotage, Documentation, Validation)"])
        end

        subgraph USERS_MOD ["Gérer les utilisateurs"]
            UC_USR_MGT(["Gérer les utilisateurs"])
            UC_USR_CREATE(["Créer un utilisateur"])
            UC_USR_UPD(["Modifier un utilisateur"])
            UC_USR_PWD(["Réinitialiser le mot de passe"])
            UC_USR_2FA(["Réinitialiser la double authentification (2FA)"])
        end

        subgraph RBAC_MOD ["Gérer les rôles et permissions (RBAC)"]
            UC_RBAC_MGT(["Gérer les rôles et permissions"])
            UC_ROLE_CREATE(["Créer un rôle"])
            UC_ROLE_UPD(["Modifier un rôle"])
            UC_ROLE_DEL(["Supprimer un rôle"])
            UC_ROLE_PERM(["Attribuer les permissions (Matrice RBAC)"])
        end

        subgraph PROJ_MOD ["Administrer les projets"]
            UC_PROJ_MGT(["Administrer les projets"])
            UC_PROJ_CREATE(["Créer un projet"])
            UC_PROJ_DEL(["Supprimer un projet"])
            UC_TOKEN(["Renouveler le jeton d'accès CI"])
        end

        subgraph SYS_MOD ["Gérer les réglages et exports"]
            UC_SYS_MGT(["Gérer les réglages et exports"])
            UC_SETTINGS(["Modifier les réglages du portail"])
            UC_AUDIT_EXP(["Exporter le journal d'audit"])
            UC_ABS_EXP(["Exporter l'historique des absences"])
        end
    end

    ADMIN --- UC_BASE
    ADMIN --- UC_USR_MGT
    ADMIN --- UC_RBAC_MGT
    ADMIN --- UC_PROJ_MGT
    ADMIN --- UC_SYS_MGT

    UC_USR_CREATE -.->|"<<extend>>"| UC_USR_MGT
    UC_USR_UPD -.->|"<<extend>>"| UC_USR_MGT
    UC_USR_PWD -.->|"<<extend>>"| UC_USR_MGT
    UC_USR_2FA -.->|"<<extend>>"| UC_USR_MGT

    UC_ROLE_CREATE -.->|"<<extend>>"| UC_RBAC_MGT
    UC_ROLE_UPD -.->|"<<extend>>"| UC_RBAC_MGT
    UC_ROLE_DEL -.->|"<<extend>>"| UC_RBAC_MGT
    UC_ROLE_PERM -.->|"<<extend>>"| UC_RBAC_MGT

    UC_PROJ_CREATE -.->|"<<extend>>"| UC_PROJ_MGT
    UC_PROJ_DEL -.->|"<<extend>>"| UC_PROJ_MGT
    UC_TOKEN -.->|"<<extend>>"| UC_PROJ_MGT

    UC_SETTINGS -.->|"<<extend>>"| UC_SYS_MGT
    UC_AUDIT_EXP -.->|"<<extend>>"| UC_SYS_MGT
    UC_ABS_EXP -.->|"<<extend>>"| UC_SYS_MGT

    classDef actorStyle fill:#f8fafc,stroke:#334155,stroke-width:2px,color:#0f172a,font-weight:bold;
    classDef mainUcStyle fill:#e2e8f0,stroke:#1e293b,stroke-width:2px,color:#0f172a,font-weight:bold;
    classDef subUcStyle fill:#ffffff,stroke:#64748b,stroke-width:1.5px,color:#1e293b;

    class ADMIN actorStyle;
    class UC_BASE,UC_USR_MGT,UC_RBAC_MGT,UC_PROJ_MGT,UC_SYS_MGT mainUcStyle;
    class UC_USR_CREATE,UC_USR_UPD,UC_USR_PWD,UC_USR_2FA,UC_ROLE_CREATE,UC_ROLE_UPD,UC_ROLE_DEL,UC_ROLE_PERM,UC_PROJ_CREATE,UC_PROJ_DEL,UC_TOKEN,UC_SETTINGS,UC_AUDIT_EXP,UC_ABS_EXP subUcStyle;
