flowchart LR
    LEAD(["👤 LEAD<br/>(Tech Lead)"])

    subgraph SYSTEM ["Cas d'utilisation détaillés — Rôle LEAD"]
        direction TB

        subgraph HERIT ["Droits Hérités"]
            UC_BASE(["Exercer les droits DEV et DOC (Documentation & Consultation)"])
        end

        subgraph TASK_MOD ["Gérer les tâches"]
            UC_TASK_MGT(["Gérer les tâches"])
            UC_TASK_CREATE(["Créer une tâche"])
            UC_TASK_UPD(["Modifier une tâche (statut, assignation)"])
            UC_TASK_SUB(["Gérer les critères d'acceptation (sous-tâches)"])
            UC_TASK_DEL(["Supprimer une tâche"])
            UC_TASK_CSV(["Importer des tâches via CSV"])
        end

        subgraph CYCLE_MOD ["Gérer les cycles"]
            UC_CYCLE_MGT(["Gérer les cycles (Sprints)"])
            UC_CYCLE_CREATE(["Créer un cycle"])
            UC_CYCLE_UPD(["Modifier un cycle"])
        end

        subgraph PROJ_MOD ["Configurer projets et arborescence"]
            UC_PROJ_MGT(["Configurer les projets"])
            UC_PROJ_UPD(["Modifier les informations d'un projet"])
            UC_REORDER(["Réorganiser sections et endpoints"])
            UC_SEC_UPD(["Modifier et supprimer une section"])
            UC_ERR_MGT(["Ajouter et supprimer des codes d'erreur"])
            UC_EP_DEL(["Supprimer une fiche Endpoint"])
        end

        subgraph VAL_MOD ["Validation & Audit"]
            UC_VAL_MGT(["Superviser l'équipe et l'audit"])
            UC_ABS_REV(["Valider ou refuser une demande d'absence"])
            UC_AUDIT_VIEW(["Consulter le journal d'audit"])
        end
    end

    LEAD --- UC_BASE
    LEAD --- UC_TASK_MGT
    LEAD --- UC_CYCLE_MGT
    LEAD --- UC_PROJ_MGT
    LEAD --- UC_VAL_MGT

    UC_TASK_CREATE -.->|"<<extend>>"| UC_TASK_MGT
    UC_TASK_UPD -.->|"<<extend>>"| UC_TASK_MGT
    UC_TASK_SUB -.->|"<<extend>>"| UC_TASK_MGT
    UC_TASK_DEL -.->|"<<extend>>"| UC_TASK_MGT
    UC_TASK_CSV -.->|"<<extend>>"| UC_TASK_MGT

    UC_CYCLE_CREATE -.->|"<<extend>>"| UC_CYCLE_MGT
    UC_CYCLE_UPD -.->|"<<extend>>"| UC_CYCLE_MGT

    UC_PROJ_UPD -.->|"<<extend>>"| UC_PROJ_MGT
    UC_REORDER -.->|"<<extend>>"| UC_PROJ_MGT
    UC_SEC_UPD -.->|"<<extend>>"| UC_PROJ_MGT
    UC_ERR_MGT -.->|"<<extend>>"| UC_PROJ_MGT
    UC_EP_DEL -.->|"<<extend>>"| UC_PROJ_MGT

    UC_ABS_REV -.->|"<<extend>>"| UC_VAL_MGT
    UC_AUDIT_VIEW -.->|"<<extend>>"| UC_VAL_MGT

    classDef actorStyle fill:#f8fafc,stroke:#334155,stroke-width:2px,color:#0f172a,font-weight:bold;
    classDef mainUcStyle fill:#e2e8f0,stroke:#1e293b,stroke-width:2px,color:#0f172a,font-weight:bold;
    classDef subUcStyle fill:#ffffff,stroke:#64748b,stroke-width:1.5px,color:#1e293b;

    class LEAD actorStyle;
    class UC_BASE,UC_TASK_MGT,UC_CYCLE_MGT,UC_PROJ_MGT,UC_VAL_MGT mainUcStyle;
    class UC_TASK_CREATE,UC_TASK_UPD,UC_TASK_SUB,UC_TASK_DEL,UC_TASK_CSV,UC_CYCLE_CREATE,UC_CYCLE_UPD,UC_PROJ_UPD,UC_REORDER,UC_SEC_UPD,UC_ERR_MGT,UC_EP_DEL,UC_ABS_REV,UC_AUDIT_VIEW subUcStyle;
