classDiagram
    direction TB

    namespace Securite_RBAC {
        class Role {
            -id : Int
            -code : String
            -label : String
            -description : String
            -color : String
            -system : Boolean
            -locked : Boolean
            -createdAt : DateTime
            -updatedAt : DateTime
            +createRole() Role
            +updateRole() Role
            +updateRolePermissions(actionCodes : List~String~) void
            +saveMatrix() void
        }

        class Action {
            -id : Int
            -code : String
            -label : String
        }

        class RoleAction {
            -roleId : Int
            -actionId : Int
        }

        class User {
            -id : Int
            -email : String
            -name : String
            -passwordHash : String
            -roleId : Int
            -githubLogin : String
            -active : Boolean
            -twoFactorSecret : String
            -twoFactorEnabled : Boolean
            -lastLoginAt : DateTime
            -createdAt : DateTime
            -updatedAt : DateTime
            +login(email : String, password : String) Session
            +login2fa(tempToken : String, code : String) Session
            +enable2fa(code : String) void
            +changePassword(current : String, next : String) void
        }

        class ProjectAccess {
            -userId : Int
            -projectId : Int
        }
    }

    namespace Documentation_API {
        class Project {
            -id : Int
            -key : String
            -name : String
            -description : String
            -shortDescription : String
            -detailedDescription : String
            -techStack : Json
            -githubRepo : String
            -baseUrls : Json
            -apiToken : String
            -order : Int
            -createdAt : DateTime
            -updatedAt : DateTime
            +create() Project
            +update() Project
            +rotateToken() String
            +testGithub() Boolean
        }

        class Section {
            -id : Int
            -projectId : Int
            -name : String
            -order : Int
            +reorder() void
        }

        class Endpoint {
            -id : Int
            -sectionId : Int
            -method : HttpMethod
            -path : String
            -version : String
            -title : String
            -description : String
            -authRequired : String
            -notes : String
            -status : EndpointStatus
            -reviewState : ReviewState
            -ownerId : Int
            -order : Int
            -completeness : Int
            -inOpenApi : Boolean
            -openApiDrift : Json
            -prodAt : DateTime
            -documentedAt : DateTime
            -createdAt : DateTime
            -updatedAt : DateTime
            +submit() Endpoint
            +publish(summary : String) EndpointVersion
            +restore(versionNumber : Int) Endpoint
            +setParams(params : List~Parameter~) void
            +setExamples(examples : List~Example~) void
        }

        class Parameter {
            -id : Int
            -endpointId : Int
            -location : ParamLocation
            -name : String
            -type : String
            -required : Boolean
            -defaultValue : String
            -constraints : String
            -description : String
            -parentId : Int
            -order : Int
        }

        class Example {
            -id : Int
            -endpointId : Int
            -kind : ExampleKind
            -title : String
            -httpStatus : Int
            -body : String
            -order : Int
        }

        class ErrorCode {
            -id : Int
            -projectId : Int
            -endpointId : Int
            -code : String
            -message : String
            -explanation : String
        }

        class Guide {
            -id : Int
            -projectId : Int
            -title : String
            -content : String
            -order : Int
            -createdAt : DateTime
            -updatedAt : DateTime
        }

        class EndpointVersion {
            -id : Int
            -endpointId : Int
            -number : Int
            -snapshot : Json
            -summary : String
            -authorId : Int
            -createdAt : DateTime
        }

        class Comment {
            -id : Int
            -endpointId : Int
            -authorId : Int
            -body : String
            -resolved : Boolean
            -createdAt : DateTime
            +resolve(resolved : Boolean) Comment
        }

        class HttpMethod {
            <<enumeration>>
            GET
            POST
            PUT
            PATCH
            DELETE
        }

        class EndpointStatus {
            <<enumeration>>
            PLANNED
            IN_DEV
            IN_TEST
            IN_PROD
            DOCUMENTED
            DEPRECATED
        }

        class ReviewState {
            <<enumeration>>
            DRAFT
            IN_REVIEW
            PUBLISHED
        }

        class ParamLocation {
            <<enumeration>>
            HEADER
            PATH
            QUERY
            BODY
            RESPONSE
        }

        class ExampleKind {
            <<enumeration>>
            REQUEST
            RESPONSE_SUCCESS
            RESPONSE_ERROR
        }
    }

    namespace Gestion_Taches {
        class Cycle {
            -id : Int
            -number : Int
            -startDate : DateTime
            -endDate : DateTime
            -goal : String
            +current() Cycle
            +createCycle() Cycle
        }

        class Task {
            -id : Int
            -code : String
            -projectId : Int
            -cycleId : Int
            -title : String
            -description : String
            -assigneeId : Int
            -status : TaskStatus
            -branch : String
            -prNumber : Int
            -prUrl : String
            -lastActivity : DateTime
            -createdAt : DateTime
            -updatedAt : DateTime
            +create() Task
            +update() Task
            +updateSubtasks() void
            +importCsv() List~Task~
        }

        class TaskSubtask {
            -id : String
            -taskId : Int
            -text : String
            -description : String
            -done : Boolean
            -autoChecked : Boolean
            -order : Int
            -createdAt : DateTime
            -updatedAt : DateTime
        }

        class TaskEndpoint {
            -taskId : Int
            -endpointId : Int
        }

        class TaskStatus {
            <<enumeration>>
            TODO
            IN_DEV
            IN_TEST
            MERGED
            DONE
        }
    }

    namespace Integrations_Audit {
        class GithubEvent {
            -id : Int
            -deliveryId : String
            -type : String
            -repo : String
            -branch : String
            -prNumber : Int
            -actor : String
            -taskId : Int
            -payload : Json
            -createdAt : DateTime
        }

        class OpenApiImport {
            -id : Int
            -projectId : Int
            -commit : String
            -added : Int
            -changed : Int
            -removed : Int
            -report : Json
            -createdAt : DateTime
        }

        class Activity {
            -id : Int
            -type : String
            -message : String
            -actorId : Int
            -projectId : Int
            -data : Json
            -ip : String
            -result : String
            -createdAt : DateTime
        }

        class Setting {
            -key : String
            -value : String
        }
    }

    namespace Gestion_Absences {
        class Absence {
            -id : Int
            -userId : Int
            -type : AbsenceType
            -startDate : DateTime
            -endDate : DateTime
            -fullDay : Boolean
            -halfDay : Boolean
            -startTime : String
            -endTime : String
            -reason : String
            -attachment : String
            -validatorId : String
            -status : AbsenceStatus
            -reviewerId : Int
            -reviewNote : String
            -reviewedAt : DateTime
            -createdAt : DateTime
            -updatedAt : DateTime
            +create() Absence
            +review(decision : String, note : String) Absence
            +cancel() Absence
            +export(year : Int) File
        }

        class AbsenceType {
            <<enumeration>>
            CONGE
            MALADIE
            PERMISSION
            AUTRE
        }

        class AbsenceStatus {
            <<enumeration>>
            PENDING
            APPROVED
            REJECTED
            CANCELLED
        }
    }

    Role "0..1" <-- "0..*" User : possede
    Role "1" *-- "0..*" RoleAction : associe
    Action "1" *-- "0..*" RoleAction : autorise
    User "1" *-- "0..*" ProjectAccess : restreint_a
    Project "1" *-- "0..*" ProjectAccess : accorde_acces

    Project "1" *-- "0..*" Section : regroupe
    Project "1" *-- "0..*" Guide : documente
    Project "1" *-- "0..*" ErrorCode : definit
    Project "1" *-- "0..*" OpenApiImport : importe
    Section "1" *-- "0..*" Endpoint : contient
    Endpoint "1" *-- "0..*" Parameter : declare
    Parameter "0..1" o-- "0..*" Parameter : imbrique
    Endpoint "1" *-- "0..*" Example : illustre
    Endpoint "0..1" *-- "0..*" ErrorCode : leve
    Endpoint "1" *-- "0..*" EndpointVersion : versionne
    Endpoint "1" *-- "0..*" Comment : recoit
    User "0..1" <-- "0..*" Endpoint : proprietaire
    User "0..1" <-- "0..*" EndpointVersion : auteur
    User "1" <-- "0..*" Comment : redige

    Project "1" *-- "0..*" Task : planifie
    Cycle "0..1" o-- "0..*" Task : regroupe
    User "0..1" <-- "0..*" Task : assigne_a
    Task "1" *-- "0..*" TaskSubtask : decompose
    Task "1" *-- "0..*" TaskEndpoint : lie
    Endpoint "1" *-- "0..*" TaskEndpoint : lie_a
    Task "0..1" <-- "0..*" GithubEvent : trace

    User "0..1" <-- "0..*" Activity : declenche
    User "1" *-- "0..*" Absence : demande
    User "0..1" <-- "0..*" Absence : valide

    Endpoint ..> HttpMethod : utilise
    Endpoint ..> EndpointStatus : suit
    Endpoint ..> ReviewState : suit
    Parameter ..> ParamLocation : localise_dans
    Example ..> ExampleKind : categorise_par
    Task ..> TaskStatus : suit
    Absence ..> AbsenceType : typee_par
    Absence ..> AbsenceStatus : suit
