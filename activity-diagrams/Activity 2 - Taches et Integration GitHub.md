flowchart TD
    subgraph LANE_LEAD ["Tech Lead (LEAD)"]
        direction TB
        START(("●<br/>Début"))
        CREATE_TASK("Créer une tâche ex. NOVA-12<br/>statut = TODO, lier Cycle, Endpoints et TaskSubtask")
        ASSIGN_TASK("Assigner la tâche à un développeur")
    end

    subgraph LANE_DEV ["Développeur (DEV) & GitHub"]
        direction TB
        CREATE_BRANCH("Créer une branche Git nommée<br/>avec le code tâche ex. NOVA-12-retrait")
        PUSH_COMMITS("Pousser des commits sur la branche")
        OPEN_PR("Ouvrir une Pull Request non-draft<br/>sur GitHub")
        PR_OUTCOME{"Issue de la<br/>Pull Request ?"}
        DEPLOY_PROD("Déployer en environnement production<br/>deployment_status = success")
    end

    subgraph LANE_SYS ["Système (Portail Dev Shoya — Webhooks & Lifecycle)"]
        direction TB
        BRANCH_CHK("Contrôle CI GET /branch-check<br/>vérifier existence tâche et projet")
        WH_VERIFY("Vérifier signature HMAC SHA-256<br/>et dédupliquer deliveryId GithubEvent")
        SET_IN_DEV("Passer Task à IN_DEV<br/>et Endpoints liés à IN_DEV")
        AUTO_SUB("Cocher critères d'acceptation<br/>TaskSubtask : done=true, autoChecked=true")
        SET_IN_TEST("Passer Task à IN_TEST avec prNumber et prUrl<br/>et Endpoints liés à IN_TEST")
        REVERT_DEV("Repasser Task de IN_TEST à IN_DEV")
        SET_MERGED("Passer Task à MERGED")
        HAS_EP{"Tâche liée à<br/>des Endpoints ?"}
        ADV_PROD("Passer Endpoints liés à IN_PROD<br/>markProduction")
        CHECK_DOC{"Tous les Endpoints liés<br/>sont DOCUMENTED ?"}
        SET_DONE("Passer Task à DONE<br/>règle : pas documenté = pas terminé")
        WAIT_DOC("Maintenir Task à MERGED<br/>en attente de documentation complète")
        END_NODE((("◉<br/>Fin")))
    end

    START --> CREATE_TASK
    CREATE_TASK --> ASSIGN_TASK
    ASSIGN_TASK --> CREATE_BRANCH
    CREATE_BRANCH --> BRANCH_CHK
    BRANCH_CHK --> WH_VERIFY
    WH_VERIFY --> SET_IN_DEV
    SET_IN_DEV --> PUSH_COMMITS
    PUSH_COMMITS --> OPEN_PR
    OPEN_PR --> AUTO_SUB
    AUTO_SUB --> SET_IN_TEST
    SET_IN_TEST --> PR_OUTCOME

    PR_OUTCOME -->|"[Fermée sans fusion]"| REVERT_DEV
    REVERT_DEV --> PUSH_COMMITS
    PR_OUTCOME -->|"[Fusionnée]"| SET_MERGED
    SET_MERGED --> HAS_EP

    HAS_EP -->|"[Non]"| SET_DONE
    SET_DONE --> END_NODE
    HAS_EP -->|"[Oui]"| DEPLOY_PROD
    DEPLOY_PROD --> ADV_PROD
    ADV_PROD --> CHECK_DOC
    CHECK_DOC -->|"[Oui]"| SET_DONE
    CHECK_DOC -->|"[Non]"| WAIT_DOC
    WAIT_DOC --> END_NODE

    classDef startEnd fill:#0f172a,stroke:#0f172a,color:#ffffff,font-weight:bold;
    classDef actionStyle fill:#eef6ff,stroke:#2563eb,stroke-width:1.5px,color:#0f172a;
    classDef decisionStyle fill:#fef9c3,stroke:#ca8a04,stroke-width:1.5px,color:#0f172a;

    class START,END_NODE startEnd;
    class CREATE_TASK,ASSIGN_TASK,CREATE_BRANCH,PUSH_COMMITS,OPEN_PR,DEPLOY_PROD,BRANCH_CHK,WH_VERIFY,SET_IN_DEV,AUTO_SUB,SET_IN_TEST,REVERT_DEV,SET_MERGED,ADV_PROD,SET_DONE,WAIT_DOC actionStyle;
    class PR_OUTCOME,HAS_EP,CHECK_DOC decisionStyle;

    style LANE_LEAD fill:#f8fafc,stroke:#64748b,stroke-width:1.5px
    style LANE_DEV fill:#f8fafc,stroke:#64748b,stroke-width:1.5px
    style LANE_SYS fill:#f8fafc,stroke:#64748b,stroke-width:1.5px
