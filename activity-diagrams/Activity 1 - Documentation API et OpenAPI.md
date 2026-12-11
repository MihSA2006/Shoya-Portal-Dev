flowchart TD
    subgraph LANE_CI ["CI / GitHub Actions"]
        direction TB
        START(("●<br/>Début"))
        CI_TRIGGER("Envoyer la spécification OpenAPI<br/>POST /integrations/openapi + X-Project-Token")
    end

    subgraph LANE_SYS ["Système (Portail Dev Shoya)"]
        direction TB
        PARSE("Parser la spec OpenAPI")
        LOOP_OP{"Opération<br/>à traiter ?"}
        EXISTS{"Endpoint existant<br/>dans le portail ?"}
        CREATE_EP("Créer fiche Endpoint<br/>inOpenApi = true, unplanned = true<br/>statut IN_TEST ou IN_PROD")
        DIFF_EP("Calculer diffParams et mettre à jour<br/>paramètres et exemples")
        DRIFT{"Dérive détectée<br/>diff.hasChanges ?"}
        RESET_DRAFT("Réinitialiser reviewState = DRAFT<br/>et enregistrer openApiDrift")
        ADV_STATUS("Avancer statut IN_TEST / IN_PROD<br/>et recalculer complétude")
        MARK_REMOVED("Marquer endpoints absents<br/>inOpenApi = false, removedFromCode")
        LOG_IMP("Enregistrer OpenApiImport et Activity")
        CALC_SCORE("Recalculer score de complétude 0-100%")
        CHECK_DOC{"reviewState == PUBLISHED<br/>ET score == 100%<br/>ET prodAt défini ?"}
        SET_DOC("Passer Endpoint à DOCUMENTED<br/>et synchroniser tâches liées")
        KEEP_PROD("Conserver statut courant<br/>IN_PROD ou IN_TEST")
        END_NODE((("◉<br/>Fin")))
    end

    subgraph LANE_AUTHOR ["Rédacteur (DEV / DOC)"]
        direction TB
        EDIT_EP("Compléter la fiche Endpoint<br/>description >= 20 car., paramètres, exemples")
        SUBMIT_EP("Soumettre la fiche pour relecture<br/>reviewState = IN_REVIEW")
    end

    subgraph LANE_REVIEWER ["Validateur (DOC / LEAD)"]
        direction TB
        REVIEW_EP("Relire la fiche Endpoint et ses dérives")
        DECISION{"Fiche conforme<br/>et complète ?"}
        COMMENT_EP("Ajouter un commentaire de correction<br/>retour en DRAFT")
        PUBLISH_EP("Valider et publier la fiche<br/>reviewState = PUBLISHED")
        SNAPSHOT("Créer un snapshot immuable<br/>EndpointVersion")
    end

    START --> CI_TRIGGER
    CI_TRIGGER --> PARSE
    PARSE --> LOOP_OP
    LOOP_OP -->|"[Oui]"| EXISTS
    EXISTS -->|"[Non]"| CREATE_EP
    CREATE_EP --> CALC_SCORE
    EXISTS -->|"[Oui]"| DIFF_EP
    DIFF_EP --> DRIFT
    DRIFT -->|"[Oui, si PUBLISHED]"| RESET_DRAFT
    RESET_DRAFT --> ADV_STATUS
    DRIFT -->|"[Non]"| ADV_STATUS
    ADV_STATUS --> LOG_IMP
    LOOP_OP -->|"[Fin des opérations]"| MARK_REMOVED
    MARK_REMOVED --> LOG_IMP

    LOG_IMP --> EDIT_EP
    EDIT_EP --> CALC_SCORE
    CALC_SCORE --> SUBMIT_EP
    SUBMIT_EP --> REVIEW_EP
    REVIEW_EP --> DECISION
    DECISION -->|"[Non]"| COMMENT_EP
    COMMENT_EP --> EDIT_EP
    DECISION -->|"[Oui]"| PUBLISH_EP
    PUBLISH_EP --> SNAPSHOT
    SNAPSHOT --> CHECK_DOC
    CHECK_DOC -->|"[Oui]"| SET_DOC
    SET_DOC --> END_NODE
    CHECK_DOC -->|"[Non]"| KEEP_PROD
    KEEP_PROD --> END_NODE

    classDef startEnd fill:#0f172a,stroke:#0f172a,color:#ffffff,font-weight:bold;
    classDef actionStyle fill:#eef6ff,stroke:#2563eb,stroke-width:1.5px,color:#0f172a;
    classDef decisionStyle fill:#fef9c3,stroke:#ca8a04,stroke-width:1.5px,color:#0f172a;

    class START,END_NODE startEnd;
    class CI_TRIGGER,PARSE,CREATE_EP,DIFF_EP,RESET_DRAFT,ADV_STATUS,MARK_REMOVED,LOG_IMP,CALC_SCORE,SET_DOC,KEEP_PROD,EDIT_EP,SUBMIT_EP,REVIEW_EP,COMMENT_EP,PUBLISH_EP,SNAPSHOT actionStyle;
    class LOOP_OP,EXISTS,DRIFT,CHECK_DOC,DECISION decisionStyle;

    style LANE_CI fill:#f8fafc,stroke:#64748b,stroke-width:1.5px
    style LANE_SYS fill:#f8fafc,stroke:#64748b,stroke-width:1.5px
    style LANE_AUTHOR fill:#f8fafc,stroke:#64748b,stroke-width:1.5px
    style LANE_REVIEWER fill:#f8fafc,stroke:#64748b,stroke-width:1.5px
