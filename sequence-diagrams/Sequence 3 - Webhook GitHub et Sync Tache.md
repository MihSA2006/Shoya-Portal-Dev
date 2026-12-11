sequenceDiagram
    autonumber
    actor GH as GitHub (Webhook)
    participant IntCtrl as IntegrationsController
    participant DB as PrismaService (MySQL)
    participant LifeSvc as LifecycleService
    participant Audit as ActivityService

    GH->>+IntCtrl: POST /integrations/github/webhook (event, deliveryId, X-Hub-Signature-256)
    IntCtrl->>IntCtrl: Vérifier signature HMAC SHA-256 (timingSafeEqual)

    alt Signature invalide
        IntCtrl-->>GH: 401 Unauthorized
    else Signature valide
        IntCtrl->>+DB: githubEvent.findUnique(deliveryId)
        DB-->>-IntCtrl: event existant ou null

        alt Doublon (deliveryId déjà traité)
            IntCtrl-->>GH: 200 OK { duplicate: true }
        else Nouvel événement
            IntCtrl->>+DB: project.findFirst(githubRepo) & task.findUnique(taskCodeFromBranch)
            DB-->>-IntCtrl: project & task
            IntCtrl->>DB: githubEvent.create(type, branch, prNumber, taskId, payload)

            alt Événement create (branche) ou push (commits)
                IntCtrl->>DB: task.update(status = IN_DEV, branch, lastActivity)
                loop Pour chaque Endpoint lié à la tâche
                    IntCtrl->>+LifeSvc: advance(endpointId, IN_DEV)
                    LifeSvc-->>-IntCtrl: ok
                end
                IntCtrl->>Audit: log("github.branch" / "github.push")
            else Événement pull_request (opened / ready_for_review)
                IntCtrl->>DB: taskSubtask.updateMany(done = true, autoChecked = true)
                IntCtrl->>DB: task.update(status = IN_TEST, prNumber, prUrl)
                loop Pour chaque Endpoint lié à la tâche
                    IntCtrl->>+LifeSvc: advance(endpointId, IN_TEST)
                    LifeSvc-->>-IntCtrl: ok
                end
                IntCtrl->>Audit: log("github.pr_opened")
            else Événement pull_request (closed & merged)
                IntCtrl->>DB: task.update(status = MERGED, prNumber, prUrl)
                opt Tâche sans Endpoint lié
                    IntCtrl->>+LifeSvc: syncTask(task.id)
                    LifeSvc->>DB: task.update(status = DONE)
                    LifeSvc-->>-IntCtrl: ok
                end
                IntCtrl->>Audit: log("github.pr_merged")
            else Événement deployment_status (success en production)
                IntCtrl->>+DB: task.findMany(status = MERGED)
                DB-->>-IntCtrl: tasks[]
                loop Pour chaque tâche MERGED et ses Endpoints
                    IntCtrl->>+LifeSvc: advance(endpointId, IN_PROD) & refresh(endpointId)
                    LifeSvc->>LifeSvc: syncTask(task.id)
                    alt Tous les Endpoints liés sont DOCUMENTED
                        LifeSvc->>DB: task.update(status = DONE)
                    else Documentation incomplète
                        Note over LifeSvc,DB: Règle : pas documenté = pas terminé (reste MERGED)
                    end
                    LifeSvc-->>-IntCtrl: ok
                end
                IntCtrl->>Audit: log("github.deployed")
            end

            IntCtrl-->>-GH: 200 OK { ok: true }
        end
    end
