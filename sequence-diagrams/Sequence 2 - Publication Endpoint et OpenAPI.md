sequenceDiagram
    autonumber
    actor Author as Rédacteur / Validateur (DEV / DOC)
    actor CI as Pipeline CI (GitHub Actions)
    participant EpCtrl as EndpointsController
    participant IntCtrl as IntegrationsController
    participant LifeSvc as LifecycleService
    participant DB as PrismaService (MySQL)
    participant Audit as ActivityService

    alt Voie 1 : Soumission et Publication manuelle (Frontend React)
        Author->>+EpCtrl: POST /endpoints/:id/submit
        EpCtrl->>+DB: endpoint.update(reviewState = IN_REVIEW)
        DB-->>-EpCtrl: endpoint
        EpCtrl->>Audit: log("endpoint.submitted")
        EpCtrl-->>-Author: 200 OK (IN_REVIEW)

        Author->>+EpCtrl: POST /endpoints/:id/publish (summary)
        EpCtrl->>+DB: endpoint.findUnique(id) & endpointVersion.create(snapshot)
        DB-->>-EpCtrl: version
        EpCtrl->>DB: endpoint.update(reviewState = PUBLISHED)
        EpCtrl->>+LifeSvc: refresh(endpointId)
        LifeSvc->>+DB: endpoint.findUnique(params, examples)
        DB-->>-LifeSvc: endpoint complet
        LifeSvc->>LifeSvc: completeness(e) -> score (0..100%)
        opt reviewState == PUBLISHED && score == 100 && prodAt != null
            LifeSvc->>DB: endpoint.update(status = DOCUMENTED, documentedAt)
            LifeSvc->>LifeSvc: syncTask(taskId)
        end
        LifeSvc-->>-EpCtrl: endpoint mis à jour
        EpCtrl->>Audit: log("endpoint.published")
        EpCtrl-->>-Author: 200 OK (Fiche publiée)
    else Voie 2 : Import automatisé OpenAPI depuis la CI
        CI->>+IntCtrl: POST /integrations/openapi (doc, X-Project-Token)
        IntCtrl->>+DB: project.findUnique(apiToken)
        DB-->>-IntCtrl: project
        IntCtrl->>IntCtrl: parseOpenApi(doc)

        loop Pour chaque opération OpenAPI
            alt Nouvel endpoint non planifié
                IntCtrl->>DB: endpoint.create(inOpenApi=true, openApiDrift.unplanned=true)
            else Endpoint existant
                IntCtrl->>IntCtrl: diffParams(existing.params, op.params)
                IntCtrl->>DB: writeParams & writeExamples
                opt diff.hasChanges && reviewState == PUBLISHED
                    IntCtrl->>DB: endpoint.update(reviewState = DRAFT, openApiDrift)
                end
            end
            IntCtrl->>+LifeSvc: advance(id, IN_PROD / IN_TEST) & refresh(id)
            LifeSvc-->>-IntCtrl: endpoint mis à jour
        end

        IntCtrl->>DB: openApiImport.create(added, changed, removed)
        IntCtrl->>Audit: log("openapi.imported")
        IntCtrl-->>-CI: 200 OK { ok: true, report }
    end
