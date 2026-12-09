flowchart LR
    DOC(["👤 DOC<br/>(Rédacteur Documentation)"])

    subgraph SYSTEM ["Cas d'utilisation détaillés — Rôle DOC"]
        direction TB

        subgraph HERIT ["Socle Hérité"]
            UC_BASE(["Consulter le portail et gérer ses absences (READER)"])
        end

        subgraph EP_MOD ["Gérer les fiches Endpoint"]
            UC_EP_MGT(["Gérer les fiches Endpoint"])
            UC_EP_CREATE(["Créer une fiche Endpoint"])
            UC_EP_UPDATE(["Modifier une fiche Endpoint"])
            UC_PARAMS(["Configurer les paramètres (Header, Query, Body, Response)"])
            UC_EXAMPLES(["Ajouter des exemples JSON (Requête / Réponse)"])
            UC_SUBMIT(["Soumettre une fiche pour relecture"])
        end

        subgraph PUB_MOD ["Publier et versionner les Endpoints"]
            UC_PUB_MGT(["Publier et versionner les Endpoints"])
            UC_PUBLISH(["Valider et publier une fiche Endpoint"])
            UC_SNAPSHOT(["Créer un snapshot de version"])
            UC_RESTORE(["Restaurer une version précédente"])
            UC_COMMENT(["Résoudre les commentaires de relecture"])
        end

        subgraph GUIDE_MOD ["Gérer les guides et sections"]
            UC_GUIDE_MGT(["Gérer les guides et sections"])
            UC_SEC_CREATE(["Créer une section"])
            UC_GUIDE_CREATE(["Créer un guide"])
            UC_GUIDE_UPD(["Modifier un guide"])
            UC_GUIDE_DEL(["Supprimer un guide"])
        end
    end

    DOC --- UC_BASE
    DOC --- UC_EP_MGT
    DOC --- UC_PUB_MGT
    DOC --- UC_GUIDE_MGT

    UC_EP_CREATE -.->|"<<extend>>"| UC_EP_MGT
    UC_EP_UPDATE -.->|"<<extend>>"| UC_EP_MGT
    UC_PARAMS -.->|"<<extend>>"| UC_EP_MGT
    UC_EXAMPLES -.->|"<<extend>>"| UC_EP_MGT
    UC_SUBMIT -.->|"<<extend>>"| UC_EP_MGT

    UC_PUBLISH -.->|"<<extend>>"| UC_PUB_MGT
    UC_PUBLISH -.->|"<<include>>"| UC_SNAPSHOT
    UC_RESTORE -.->|"<<extend>>"| UC_PUB_MGT
    UC_COMMENT -.->|"<<extend>>"| UC_PUB_MGT

    UC_SEC_CREATE -.->|"<<extend>>"| UC_GUIDE_MGT
    UC_GUIDE_CREATE -.->|"<<extend>>"| UC_GUIDE_MGT
    UC_GUIDE_UPD -.->|"<<extend>>"| UC_GUIDE_MGT
    UC_GUIDE_DEL -.->|"<<extend>>"| UC_GUIDE_MGT

    classDef actorStyle fill:#f8fafc,stroke:#334155,stroke-width:2px,color:#0f172a,font-weight:bold;
    classDef mainUcStyle fill:#e2e8f0,stroke:#1e293b,stroke-width:2px,color:#0f172a,font-weight:bold;
    classDef subUcStyle fill:#ffffff,stroke:#64748b,stroke-width:1.5px,color:#1e293b;

    class DOC actorStyle;
    class UC_BASE,UC_EP_MGT,UC_PUB_MGT,UC_GUIDE_MGT mainUcStyle;
    class UC_EP_CREATE,UC_EP_UPDATE,UC_PARAMS,UC_EXAMPLES,UC_SUBMIT,UC_PUBLISH,UC_SNAPSHOT,UC_RESTORE,UC_COMMENT,UC_SEC_CREATE,UC_GUIDE_CREATE,UC_GUIDE_UPD,UC_GUIDE_DEL subUcStyle;
