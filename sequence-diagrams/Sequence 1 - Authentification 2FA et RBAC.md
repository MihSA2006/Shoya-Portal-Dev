sequenceDiagram
    autonumber
    actor User as Utilisateur
    participant Web as Frontend React (web_v2)
    participant AuthCtrl as AuthController
    participant AuthSvc as AuthService
    participant Guards as AuthGuard & PermissionGuard
    participant DB as PrismaService (MySQL)
    participant Audit as ActivityService

    User->>Web: Saisit email et mot de passe
    Web->>+AuthCtrl: POST /auth/login (email, password)
    AuthCtrl->>AuthCtrl: checkRate(email)
    AuthCtrl->>+DB: user.findUnique(email)
    DB-->>-AuthCtrl: user
    AuthCtrl->>AuthCtrl: bcrypt.compare(password, passwordHash)

    alt Identifiants invalides ou compte inactif
        opt Utilisateur existant
            AuthCtrl->>Audit: log("audit.login_failed", ip)
        end
        AuthCtrl-->>Web: 401 Unauthorized
    else Identifiants valides
        opt Double authentification activée (twoFactorEnabled == true)
            AuthCtrl-->>Web: 200 OK { stage: "2fa", tempToken }
            Web-->>User: Demande le code TOTP (2FA)
            User->>Web: Saisit le code 2FA
            Web->>AuthCtrl: POST /auth/login/2fa (tempToken, code)
            AuthCtrl->>AuthCtrl: jwt.verifyAsync(tempToken) & authenticator.check(code)
            opt Code 2FA incorrect
                AuthCtrl->>Audit: log("audit.2fa_failed", ip)
                AuthCtrl-->>Web: 401 Unauthorized
            end
        end

        AuthCtrl->>+AuthSvc: session(user.id, ip)
        AuthSvc->>+DB: user.update(lastLoginAt) & roleAction.findMany(roleId)
        DB-->>-AuthSvc: permissions[]
        AuthSvc->>Audit: log("audit.login", success, ip)
        AuthSvc->>AuthSvc: jwt.signAsync({ sub, email, role, permissions })
        AuthSvc-->>-AuthCtrl: { token, user }
        AuthCtrl-->>-Web: 200 OK { stage: "done", token, user }
    end

    Note over Web,DB: Appel ultérieur d'une route protégée (@RequirePermission)
    Web->>+Guards: Requête HTTP + Header Authorization: Bearer JWT
    Guards->>Guards: AuthGuard : jwt.verifyAsync(token) & vérif stage != "2fa"
    Guards->>+DB: user.findUnique(payload.sub, include role)
    DB-->>-Guards: user
    Guards->>Guards: AuthGuard : vérif user.active, REQUIRE_2FA et @Roles
    Guards->>Guards: PermissionGuard : vérif requiredPermission dans JWT.permissions

    alt Permission absente ou 2FA non configuré
        Guards-->>Web: 403 Forbidden
    else Accès autorisé
        Guards-->>-Web: 200 OK (Requête transmise au contrôleur)
    end
