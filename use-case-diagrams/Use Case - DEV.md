flowchart LR
    DEV(["👤 DEV<br/>(Développeur)"])

    subgraph SYSTEM ["Cas d'utilisation détaillés — Rôle DEV"]
        direction TB

        subgraph HERIT ["Socle Hérité"]
            UC_BASE(["Consulter le portail, tâches et absences (READER)"])
        end

        subgraph EP_MOD ["Documenter les Endpoints"]
            UC_EP_MGT(["Documenter les Endpoints"])
            UC_EP_CREATE(["Créer une fiche Endpoint"])
            UC_EP_UPDATE(["Modifier une fiche Endpoint"])
            UC_PARAMS(["Définir les paramètres techniques"])
            UC_EXAMPLES(["Ajouter des exemples JSON"])
            UC_SUBMIT(["Soumettre la fiche pour relecture"])
        end

        subgraph GUIDE_MOD ["Gérer les guides et sections"]
            UC_GUIDE_MGT(["Gérer les guides et sections"])
            UC_SEC_CREATE(["Créer une section"])
            UC_GUIDE_CREATE(["Créer un guide"])
            UC_GUIDE_UPD(["Modifier un guide"])
            UC_GUIDE_DEL(["Supprimer un guide"])
        end

        subgraph GIT_MOD ["Suivre l'intégration GitHub & OpenAPI"]
            UC_GIT_MGT(["Suivre l'intégration technique"])
            UC_GIT_PR(["Consulter l'état des branches et PRs liées"])
            UC_DRIFT(["Vérifier les dérives OpenAPI (Drift)"])
        end
    end

    DEV --- UC_BASE
    DEV --- UC_EP_MGT
    DEV --- UC_GUIDE_MGT
    DEV --- UC_GIT_MGT

    UC_EP_CREATE -.->|"<<extend>>"| UC_EP_MGT
    UC_EP_UPDATE -.->|"<<extend>>"| UC_EP_MGT
    UC_PARAMS -.->|"<<extend>>"| UC_EP_MGT
    UC_EXAMPLES -.->|"<<extend>>"| UC_EP_MGT
    UC_SUBMIT -.->|"<<extend>>"| UC_EP_MGT

    UC_SEC_CREATE -.->|"<<extend>>"| UC_GUIDE_MGT
    UC_GUIDE_CREATE -.->|"<<extend>>"| UC_GUIDE_MGT
    UC_GUIDE_UPD -.->|"<<extend>>"| UC_GUIDE_MGT
    UC_GUIDE_DEL -.->|"<<extend>>"| UC_GUIDE_MGT

    UC_GIT_PR -.->|"<<extend>>"| UC_GIT_MGT
    UC_DRIFT -.->|"<<extend>>"| UC_GIT_MGT

    classDef actorStyle fill:#f8fafc,stroke:#334155,stroke-width:2px,color:#0f172a,font-weight:bold;
    classDef mainUcStyle fill:#e2e8f0,stroke:#1e293b,stroke-width:2px,color:#0f172a,font-weight:bold;
    classDef subUcStyle fill:#ffffff,stroke:#64748b,stroke-width:1.5px,color:#1e293b;

    class DEV actorStyle;
    class UC_BASE,UC_EP_MGT,UC_GUIDE_MGT,UC_GIT_MGT mainUcStyle;
    class UC_EP_CREATE,UC_EP_UPDATE,UC_PARAMS,UC_EXAMPLES,UC_SUBMIT,UC_SEC_CREATE,UC_GUIDE_CREATE,UC_GUIDE_UPD,UC_GUIDE_DEL,UC_GIT_PR,UC_DRIFT subUcStyle;
