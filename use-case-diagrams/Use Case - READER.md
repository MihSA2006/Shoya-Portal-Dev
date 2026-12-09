flowchart LR
    READER(["👤 READER<br/>(Lecteur)"])

    subgraph SYSTEM ["Cas d'utilisation détaillés — Rôle READER"]
        direction TB

        subgraph AUTH_MOD ["Authentification & Profil"]
            UC_AUTH(["S'authentifier"])
            UC_2FA(["Vérifier le code 2FA"])
            UC_RBAC(["Contrôler les permissions RBAC"])
            UC_PROFILE(["Gérer son profil"])
            UC_PWD(["Modifier son mot de passe"])
            UC_SETUP_2FA(["Configurer la double authentification"])
        end

        subgraph DOC_MOD ["Consultation Documentation API"]
            UC_DOC(["Consulter la documentation API"])
            UC_PROJ(["Voir les projets et sections"])
            UC_EP(["Consulter les fiches Endpoints"])
            UC_SEARCH(["Rechercher dans la documentation"])
            UC_CHANGELOG(["Consulter le changelog"])
            UC_EXPORT_DOC(["Exporter la documentation"])
        end

        subgraph TRACK_MOD ["Suivi & Rapports"]
            UC_TRACK(["Consulter le suivi projet"])
            UC_DASH(["Voir le tableau de bord"])
            UC_TASK(["Consulter les tâches et cycles"])
            UC_GIT(["Voir l'intégration GitHub"])
            UC_REPORT(["Générer et télécharger un rapport"])
        end

        subgraph ABS_MOD ["Gestion des Absences Personnelles"]
            UC_ABS(["Gérer ses absences"])
            UC_ABS_VIEW(["Consulter le calendrier des absences"])
            UC_ABS_REQ(["Demander une absence"])
            UC_ABS_CANCEL(["Annuler une demande d'absence"])
        end
    end

    READER --- UC_AUTH
    READER --- UC_PROFILE
    READER --- UC_DOC
    READER --- UC_TRACK
    READER --- UC_ABS

    UC_2FA -.->|"<<extend>>"| UC_AUTH
    UC_AUTH -.->|"<<include>>"| UC_RBAC

    UC_PWD -.->|"<<extend>>"| UC_PROFILE
    UC_SETUP_2FA -.->|"<<extend>>"| UC_PROFILE

    UC_DOC -.->|"<<include>>"| UC_PROJ
    UC_DOC -.->|"<<include>>"| UC_EP
    UC_SEARCH -.->|"<<extend>>"| UC_DOC
    UC_CHANGELOG -.->|"<<extend>>"| UC_DOC
    UC_EXPORT_DOC -.->|"<<extend>>"| UC_DOC

    UC_DASH -.->|"<<extend>>"| UC_TRACK
    UC_TASK -.->|"<<extend>>"| UC_TRACK
    UC_GIT -.->|"<<extend>>"| UC_TRACK
    UC_REPORT -.->|"<<extend>>"| UC_TRACK

    UC_ABS -.->|"<<include>>"| UC_ABS_VIEW
    UC_ABS_REQ -.->|"<<extend>>"| UC_ABS
    UC_ABS_CANCEL -.->|"<<extend>>"| UC_ABS

    classDef actorStyle fill:#f8fafc,stroke:#334155,stroke-width:2px,color:#0f172a,font-weight:bold;
    classDef mainUcStyle fill:#e2e8f0,stroke:#1e293b,stroke-width:2px,color:#0f172a,font-weight:bold;
    classDef subUcStyle fill:#ffffff,stroke:#64748b,stroke-width:1.5px,color:#1e293b;

    class READER actorStyle;
    class UC_AUTH,UC_PROFILE,UC_DOC,UC_TRACK,UC_ABS mainUcStyle;
    class UC_2FA,UC_RBAC,UC_PWD,UC_SETUP_2FA,UC_PROJ,UC_EP,UC_SEARCH,UC_CHANGELOG,UC_EXPORT_DOC,UC_DASH,UC_TASK,UC_GIT,UC_REPORT,UC_ABS_VIEW,UC_ABS_REQ,UC_ABS_CANCEL subUcStyle;
