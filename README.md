![IdentityHub banner with a navy background, a blue shield and the tagline “Accounts, MFA, sessions and permissions in one security center”](docs/assets/banner.svg)  
[Static banner](docs/assets/banner-static.svg)

# IdentityHub — Identity & Access Management

When accounts, sessions, and permissions are managed in separate tools, teams can lose track of who has access and which sessions should be revoked. IdentityHub combines account verification, sign-in, TOTP, session revocation, role permissions, and audit history in one security center.

This is a local portfolio and learning project with an Azerbaijani UI. Use synthetic data, not real accounts or credentials.

## Contents

- [Features and roles](#features-and-roles)
- [Screenshots](#screenshots)
- [Architecture](#architecture)
- [Stack and repository](#stack-and-repository)
- [Run locally](#run-locally)
- [API overview](#api-overview)
- [Security decisions](#security-decisions)
- [Verification](#verification)
- [90-second demo](#90-second-demo)
- [Learning notes](#learning-notes)

## Features and roles

| Role | What they can do |
| --- | --- |
| Anonymous | Register a Member account, verify email, sign in, and request or complete password reset. A sign-in for an MFA-enabled account must complete a challenge before a session is issued. |
| Member | Review their own security settings and active sessions, revoke a session, and manage TOTP and one-time recovery codes. |
| Admin | Use the same account features. Administrative routes also require a current permission: `users.read`, `users.manage`, `roles.manage`, or `audit.read`. Admin provisioning is seed-only; public registration never assigns Admin. |

## Screenshots

These are actual localhost captures with synthetic accounts. Passwords, email-link tokens, QR secrets, and recovery codes are not shown.

| Login | Verification failure |
| --- | --- |
| [![Azerbaijani sign-in page with empty email and password fields](docs/assets/screenshots/login-desktop.png)](docs/assets/screenshots/login-desktop.png) | [![Azerbaijani verification page showing the invalid-token error, with sensitive fields blank](docs/assets/screenshots/verification-error-desktop.png)](docs/assets/screenshots/verification-error-desktop.png) |
| Sign in or follow the password-recovery link. | A real HTTP 400 displays the verification error and explains that resend is unavailable. |

| Security center | Permission matrix |
| --- | --- |
| [![Desktop security center with two active sessions](docs/assets/screenshots/security-center-desktop.png)](docs/assets/screenshots/security-center-desktop.png) | [![Admin permission matrix after saving a Member permission](docs/assets/screenshots/permission-matrix-desktop.png)](docs/assets/screenshots/permission-matrix-desktop.png) |
| View the current session and revoke another browser's session. | Compare Admin and Member permissions and save a versioned change. |

| Audit trail | Mobile security center |
| --- | --- |
| [![Audit entry for an administrator's permission change](docs/assets/screenshots/audit-desktop.png)](docs/assets/screenshots/audit-desktop.png) | [![Mobile security center with account safety cards and device sessions](docs/assets/screenshots/security-center-mobile.png)](docs/assets/screenshots/security-center-mobile.png) |
| Filter the audit journal to see when a permission change was recorded. | Review MFA and session status on a 390 px-wide screen. |

## Architecture

```mermaid
flowchart LR
    Browser["React browser client"] --> Proxy["Vite HTTPS proxy in development"]
    Proxy --> Api["ASP.NET Core API controllers"]
    Api --> Policy["JWT and current database authorization"]
    Api --> Services["Application services"]
    Services --> Identity["ASP.NET Core Identity"]
    Services --> Lock["Security transaction and SQL application locks"]
    Identity --> Persistence["EF Core and repositories"]
    Policy --> Persistence
    Lock --> Persistence
    Persistence --> Database[("SQL Server")]
    Services --> Mail["Development-only local mail sink"]
```

The API and database are authoritative for identity, session ownership, role permissions, and audit history. The UI hides actions a user cannot take, but every protected request is checked by the API. See the [backend architecture](docs/architecture.md) and [data model](docs/data-model.md).

### Database relationships

Selected tables and keys from the initial migration; this omits unrelated framework-owned Identity tables.

```mermaid
erDiagram
    AspNetUsers ||--o{ AspNetUserRoles : has
    AspNetRoles ||--o{ AspNetUserRoles : assigns
    AspNetRoles ||--o{ RolePermissions : has
    Permissions ||--o{ RolePermissions : grants
    AspNetUsers ||..o{ RefreshSessions : owns
    AspNetUsers ||..o{ MfaChallenges : receives
    AspNetUsers o|..o{ AuditEvents : acts_in
    RefreshSessions o|..o{ RefreshSessions : is_successor_of
    AspNetUserRoles {
        guid UserId PK, FK
        guid RoleId PK, FK
    }
    RolePermissions {
        guid RoleId PK, FK
        guid PermissionId PK, FK
    }
    RefreshSessions {
        guid Id PK
        guid UserId FK
        guid FamilyId
        binary TokenHash UK
        guid ReplacedById FK
    }
    MfaChallenges {
        guid Id PK
        guid UserId FK
        binary TokenHash UK
    }
    AuditEvents {
        guid Id PK
        guid ActorId FK
        guid TargetId
    }
```

`AuditEvents.TargetId` is an optional subject reference, not an FK. The optional session self-FK stores a successor; one-time rotation is enforced by the locked service transaction.

### Two sessions, one revocation, and an audit entry

```mermaid
sequenceDiagram
    participant A as Member browser A
    participant B as Member browser B
    participant Admin as Admin browser
    participant API as IdentityHub API
    participant SQL as SQL Server
    A->>API: Sign in with CSRF header
    API->>SQL: Commit refresh family A
    API-->>A: Access grant and refresh cookie
    B->>API: Sign in with CSRF header
    API->>SQL: Commit refresh family B
    API-->>B: Access grant and refresh cookie
    A->>API: GET /api/sessions
    API-->>A: Owned sessions, with the current one marked
    A->>API: DELETE /api/sessions/{browserBSessionId}
    API->>SQL: Revoke family B and append audit event
    API-->>A: 204 after commit
    B->>API: POST /api/auth/refresh
    API-->>B: 401 for revoked family
    Admin->>API: PUT /api/admin/roles/{id}/permissions with rowversion
    API->>SQL: Recheck permission, save ACL, revoke affected families, write audit
    API-->>Admin: Updated role and version
    Admin->>API: GET /api/admin/audit?action=admin.role.permissions
    API-->>Admin: Filtered audit entries
```

## Stack and repository

- **Backend:** .NET 10, ASP.NET Core controllers and Identity, EF Core with SQL Server, JWT, TOTP, OpenAPI and Scalar.
- **Frontend:** React, strict TypeScript, Vite, Tailwind CSS, React Router, TanStack Query, Axios, React Hook Form, Zod, Lucide and Motion. QR codes are generated locally.
- **Tests:** xUnit and WebApplicationFactory on SQL Server; Vitest, Testing Library, and Playwright. [API package manifest](Api/Api.csproj) · [Client package manifest](Client/package.json).

```text
IdentityHub.slnx             API and .NET tests
Api/
  Application/               Controllers, DTOs, typed results and services
  Domain/                    Identity extensions and security entities
  Infrastructure/            Authentication, local mail and HTTP pipeline
  Persistence/               SQL repositories, migrations, locks and seed
Client/
  src/app/                   Routing and providers
  src/features/              Auth, sessions, permissions and audit
  src/pages/                 Public, account and admin screens
  tests/e2e/                 Real API browser journeys
  scripts/                   Isolated Windows E2E launcher
Tests/
  UnitTests/                 Token and TOTP rules
  IntegrationTests/          HTTP and SQL Server invariants
docs/                        Contracts, diagrams, evidence and assets
```

## Run locally

**Requirements:** .NET 10 SDK (verified with 10.0.302), SQL Server LocalDB or a SQL Server instance you control, Node 24.15+ in the Node 24 line (verified with 24.18.0), and npm. Docker is not required for LocalDB. Chromium is needed for Playwright.

Run these commands from the repository root in **Windows CMD**. Use a dedicated local database and the Windows account that owns the LocalDB instance.

### Terminal 1 — API and SQL Server

```cmd
dotnet tool restore
dotnet restore IdentityHub.slnx --locked-mode
dotnet dev-certs https --trust
dotnet user-secrets set --project Api "ConnectionStrings:IdentityHub" "Server=(localdb)\MSSQLLocalDB;Database=IdentityHub_Dev;Integrated Security=true;TrustServerCertificate=true" > nul
powershell.exe -NoProfile -Command "$bytes=New-Object byte[] 32; $rng=[Security.Cryptography.RandomNumberGenerator]::Create(); try { $rng.GetBytes($bytes); dotnet user-secrets set --project Api 'Jwt:SigningKey' ([Convert]::ToBase64String($bytes)) | Out-Null } finally { $rng.Dispose() }"
set "BrowserOrigins__0=https://localhost:5173"
dotnet ef database update --project Api
```

For the demo, run the following **before starting the API**. Replace each password placeholder with a different private development password of 12–128 characters. Keep the values in the local User Secrets store, not in tracked files. On repeated startup the seeder does not reset or promote an existing account.

```cmd
dotnet user-secrets set --project Api "Seed:Enabled" "true" > nul
dotnet user-secrets set --project Api "Seed:Admin:Email" "demo-admin@example.test" > nul
dotnet user-secrets set --project Api "Seed:Admin:Password" "<private-admin-password>" > nul
dotnet user-secrets set --project Api "Seed:MemberOne:Email" "demo-member-one@example.test" > nul
dotnet user-secrets set --project Api "Seed:MemberOne:Password" "<private-member-one-password>" > nul
dotnet user-secrets set --project Api "Seed:MemberTwo:Email" "demo-member-two@example.test" > nul
dotnet user-secrets set --project Api "Seed:MemberTwo:Password" "<private-member-two-password>" > nul
```

Start the API in Terminal 1:

```cmd
dotnet run --project Api --launch-profile https
```

### Terminal 2 — HTTPS client

Choose a private PEM export passphrase. These process-local variables are not exposed as `VITE_*` values. Vite verifies the backend certificate; do not disable TLS verification.

```cmd
cd Client
npm ci
if not exist "%LOCALAPPDATA%\IdentityHub" mkdir "%LOCALAPPDATA%\IdentityHub"
set "DEV_HTTPS_CERT=%LOCALAPPDATA%\IdentityHub\localhost.pem"
set "DEV_HTTPS_KEY=%LOCALAPPDATA%\IdentityHub\localhost.key"
set "DEV_HTTPS_PASSPHRASE=<private-export-passphrase>"
dotnet dev-certs https --export-path "%DEV_HTTPS_CERT%" --format PEM --password "%DEV_HTTPS_PASSPHRASE%"
set "DEV_API_TARGET=https://localhost:5080"
npm run dev
```

- **Client:** `https://localhost:5173`
- **API:** `https://localhost:5080`; development Scalar: `/scalar/v1`; OpenAPI JSON: `/openapi/v1.json`
- **Health:** `/health/live` for process liveness, `/health/ready` for database readiness

See the [API contract](docs/api-contract.md), [frontend contract](docs/frontend-contract.md), and [HTTP examples](docs/api.http) for settings and request examples.

## API overview

All routes below are prefixed with `/api`. For cookie-based calls, obtain the CSRF token first and preserve the same HTTPS origin. Protected routes use the in-memory access token.

| Method and path | Access | Purpose |
| --- | --- | --- |
| POST `/auth/register`, `/auth/verify-email` | Public | Register with name/email/password; verify with user ID and token. |
| POST `/auth/forgot-password`, `/auth/reset-password` | Public | Request a reset by email; apply the reset and revoke existing families. |
| GET `/auth/csrf` | Same-origin | Get the request token for cookie mutations. |
| POST `/auth/login`, `/auth/mfa/challenge` | Same-origin + CSRF | Present credentials or MFA proof; receive an access grant and refresh cookie on success. |
| POST `/auth/refresh`, `/auth/logout` | Same-origin + CSRF | Rotate the refresh cookie or revoke its current family and clear it. |
| POST `/auth/mfa/setup`, `/auth/mfa/confirm`, `/auth/mfa/disable` | Member/Admin | Enroll, confirm, or disable TOTP. |
| GET `/me`, `/sessions`; DELETE `/sessions/{id}` | Member/Admin; session owner for DELETE | Read the current profile and owned sessions; revoke an owned family. |
| GET `/admin/users`; PUT `/admin/users/{id}/roles` | Admin + `users.read` / `users.manage` respectively | Page accounts; submit roles with the current rowversion. |
| GET `/admin/roles`; GET/PUT `/admin/roles/{id}/permissions` | Admin + `roles.manage` | Inspect, compare, and update the role permission matrix. |
| GET `/admin/audit` | Admin + `audit.read` | Filter and page audit events; dates use a half-open interval. |
| GET `/dev/mail` | Development, loopback HTTPS, Admin + `users.manage` | Privately retrieve synthetic verification and reset messages. |

Failures use Problem Details: **401** invalid credentials/token; **403** denied capability or cookie request; **404** unknown or unowned session; **409** duplicate email, stale version, or protected admin invariant; **429** lockout/throttle. See the [API contract](docs/api-contract.md) for validation, availability, and other responses.

## Security decisions

**Invariant: an active refresh token can be consumed only once.** Concurrent refreshes could otherwise create two live successors for the same browser session. The service takes a transaction-owned account lock, checks the stored SHA-256 hash, consumes the previous row, inserts the successor, and commits its audit event before returning a cookie. Reuse of a consumed token in a still-active family revokes that family and returns 401. A rejected audit insert rolls back the rotation without issuing a successor cookie.

- **Cookie and bearer boundaries:** Refresh uses an HttpOnly, Secure, SameSite=Lax cookie, exact HTTPS origin and antiforgery checks. Access JWTs are kept in browser memory, nominally last five minutes, and may survive session revocation until expiry (plus up to 30 seconds of skew). Admin policies still check current database role and permissions on protected calls. Families expire after seven days even if rotated repeatedly.
- **Concurrency and roles:** Security writes take a shared application lock and then an exclusive account lock; ACL writes take the exclusive application lock. SQL rowversions reject stale edits. The last active verified admin cannot be demoted, and the Admin role must retain user and role management permissions. The tradeoff is that ACL writes serialize and a racing refresh can force reauthentication.
- **Credentials and MFA:** ASP.NET Core Identity owns password hashes and token providers. TOTP is time-limited; an accepted step cannot be reused. Enabling/disabling MFA, password reset, and role or permission changes invalidate affected refresh families.
- **MVP boundaries:** No external SSO, Google OAuth, or enterprise SAML. Email delivery is a development-only local sink; no production transport or verification resend endpoint is implemented. Password reset can be restarted. There is no live deployment or benchmark claim.

## Verification

| Area | Recorded result |
| --- | --- |
| Backend restore, build, fresh SQL Server migration and model drift check | PASS |
| xUnit | 2 unit + 8 SQL Server integration tests passed |
| Frontend locked install, lint, typecheck and build | PASS |
| Vitest / Testing Library | 7 tests passed |
| Playwright, compiled frontend over HTTPS against the real API | 3 Chromium tests passed; layout checks at 360, 390, 768 and 1440 px |
| Firefox, Safari, production delivery and deployment | NOT RUN |

Acceptance [ID-01–ID-07](docs/verification.md#acceptance-evidence) covers the duplicate registration race, invalid/expired access and live permission denial, MFA rejection and replay, refresh reuse, reset across sessions, last-admin protection/demotion, and the full account journey. The [frontend evidence](docs/verification.md#frontend-verification--2026-12-08) distinguishes browser checks from backend-only assertions.

To reproduce against isolated data from the repository root:

```cmd
set "IDENTITYHUB_TEST_SQLSERVER=Server=(localdb)\MSSQLLocalDB;Integrated Security=true;TrustServerCertificate=true"
dotnet build IdentityHub.slnx --no-restore
dotnet test IdentityHub.slnx --no-build
cd Client
npm run lint
npm run typecheck
npm run test
npm run build
cd ..
powershell.exe -NoProfile -File Client/scripts/run-local-e2e.ps1 -UsePreview
```

The E2E launcher needs ports 5080/5173 free and an installed Playwright Chromium (`npx playwright install chromium` from `Client` if needed). It creates isolated test databases and does not drop them. See [exact commands and recorded evidence](docs/verification.md).

## 90-second demo

1. **0–20 s:** Before recording, seed the private synthetic Admin and Member accounts. Sign in as the same Member in two independent browser contexts and as Admin in a third. Open the account security center in browser A and show both active sessions.
2. **20–45 s:** Revoke browser B's session from browser A. Reload browser B to force refresh and show that sign-in is required. Explain why an already issued bearer can still last until expiry.
3. **45–70 s:** Switch to Admin, enable or disable `users.read` for Member in the permission matrix, and save. Explain that this permission alone never grants access to Admin routes.
4. **70–90 s:** Open the audit journal and filter by `admin.role.permissions`. Point to the recorded outcome and trace ID. Mention the real concurrent-refresh test: the losing request gets 401 and the family cannot refresh again.

For a signup demonstration outside the recording, an authorized local operator can obtain the verification token via the protected development mail sink; see [HTTP examples](docs/api.http). Do not show mail contents, passwords, auth headers, QR secrets, or recovery codes on screen.

## Learning notes

The important lesson is that a valid JWT, a live refresh family, and permission to perform an action are three different checks. The [learning notes](docs/learning-notes.md) explain the invariant, the tradeoff, a failed verification scenario, and five interview questions.

