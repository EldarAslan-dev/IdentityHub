# IdentityHub API contract

Development base URL: `https://localhost:5080`. JSON uses camelCase, GUID strings, UTC ISO 8601 timestamps, and base64 SQL Server rowversions. Use `Authorization: Bearer <accessToken>` on protected routes. Keep access tokens in memory and let the browser handle refresh cookies.

## Auth and sessions

All routes below have the `/api` prefix. Example secrets, codes and tokens are placeholders.

| Method and route | Access | Request and success |
|---|---|---|
| POST /auth/register | Public | `{"fullName":"Demo Member","email":"member@example.test","password":"<password>"}` → 201 `{"id":"<guid>","email":"member@example.test","verificationRequired":true}`. Location is the authenticated account's `/api/me`. Duplicate normalized email: 409. |
| GET /auth/csrf | Same origin, anonymous | 200 `{"requestToken":"<csrf>"}`, sets the antiforgery cookie. |
| POST /auth/verify-email | Public | `{"userId":"<guid>","token":"<mail-token>"}` → 204. Invalid/expired: 400. |
| POST /auth/login | Same origin + CSRF | `{"email":"member@example.test","password":"<password>"}` → 200 access grant + refresh cookie, or `{"mfaRequired":true,"challengeToken":"<opaque>"}` with no new cookie. Invalid credentials/unavailable account: 401; lockout: 429. |
| POST /auth/forgot-password | Public | `{"email":"member@example.test"}` → 202 regardless of account existence for valid requests. |
| POST /auth/reset-password | Public | `{"userId":"<guid>","token":"<mail-token>","newPassword":"<password>"}` → 204. Invalid/expired or password rejected: 400. Revokes all account refresh families and challenges. |
| POST /auth/refresh | Same origin + CSRF + refresh cookie | `{}` → 200 access grant and rotated refresh cookie. Invalid, expired, revoked or reused: 401. Reuse revokes the family. |
| POST /auth/logout | Same origin + CSRF | No body → 204 even if cookie is absent; revokes any presented current family and clears cookie. |
| POST /auth/mfa/setup | Member or Admin | `{"password":"<current-password>"}` → 200 `{"secret":"<base32>","otpauthUri":"otpauth://totp/..."}`. Password is rechecked in this request. |
| POST /auth/mfa/confirm | Member or Admin | `{"code":"123456"}` → 200 `{"recoveryCodes":["<code>"]}`. Returns recovery codes only on successful enrollment. |
| POST /auth/mfa/challenge | Same origin + CSRF | `{"challengeToken":"<opaque>","code":"123456","isRecoveryCode":false}` → 200 access grant + refresh cookie. For a recovery code set `isRecoveryCode:true`. Invalid/replayed: 401, locked: 429. |
| POST /auth/mfa/disable | Member or Admin | `{"password":"<current-password>","code":"123456"}` → 204. Enable/disable revokes existing refresh families; sign in again. |
| GET /me | Member or Admin | 200 `{"id":"<guid>","email":"member@example.test","fullName":"Demo Member","roles":["Member"],"permissions":[],"mfaEnabled":false}`. |
| GET /sessions | Member or Admin | 200 `[{"id":"<guid>","createdAt":"2026-12-08T10:00:00Z","expiresAt":"2026-12-15T10:00:00Z","deviceLabel":"Browser","isCurrent":true}]`. Returns up to 100 active sessions, current family first. |
| DELETE /sessions/{id} | Owner | 204, revokes the entire family; repeat for known owned session is safe. Unknown or other owner's ID: 404. |

Access grant: `{"accessToken":"<jwt>","expiresAt":"2026-12-08T10:05:00Z","user":{...profile}}`. The `__Secure-IdentityHub.Refresh` cookie is Secure, HttpOnly, SameSite=Lax, path `/api/auth`. Its family expires after seven days absolute. For cookie mutation requests send `X-CSRF-TOKEN` and the cookies from the same browser client; the browser sends `Origin` (same as the configured HTTPS request origin). Omit the bearer on CSRF acquisition and cookie authentication routes. Use a same-origin HTTPS reverse proxy that preserves the external host; cross-origin refresh is intentionally unsupported. Serialize refresh calls; concurrent reuse may require signing in again. An already issued JWT can survive a session revocation for up to its remaining five-minute lifetime plus skew; privileged policies always check current database roles and permissions.

TOTP uses six digits, 30-second steps and an adjacent-step tolerance; an accepted step cannot be reused for an account. Challenges expire after three minutes, with at most five failures. Passwords are 12–128 characters; five failed sign-in factors trigger a 15-minute lockout. Email confirmation and reset tokens expire after 30 minutes. Auth routes are also IP limited.

## Administration

Admin role **and** the listed current permission are required; granting a permission to Member does not grant access to Admin routes.

| Method and route | Permission | Request and success |
|---|---|---|
| GET /admin/users?search=&page=&pageSize= | users.read | 200 page of `{id,email,fullName,isActive,emailConfirmed,createdAt,roles,version}`. |
| PUT /admin/users/{id}/roles | users.manage | `{"roles":["Member"],"version":"<base64>"}` → 200 updated user. Admin provisioning is seed-only; this route can demote an existing admin, not create one. |
| GET /admin/roles | roles.manage | 200 array of `{id,name,permissionCodes,version}`. |
| GET /admin/roles/{id}/permissions | roles.manage | 200 `{"id":"<guid>","name":"Member","permissionCodes":[],"version":"<base64>"}`. |
| PUT /admin/roles/{id}/permissions | roles.manage | `{"permissionCodes":["users.read"],"version":"<base64>"}` → 200 updated role. |
| GET /admin/audit?from=&to=&action=&page=&pageSize= | audit.read | 200 page of `{id,actorId,targetId,action,outcome,createdAt,correlationId}`. Outcome is `succeeded` or `failed`. UTC interval is `[from,to)`, default last 30 days, maximum 366 days. |

Pagination: `{"items":[],"page":1,"pageSize":20,"totalCount":0}`; max page size 100. Role/permission mutations invalidate affected refresh families and outstanding MFA challenges. Stale write versions and demotion of the last active verified admin yield 409. The Admin role must retain `users.manage` and `roles.manage`. Unknown IDs: 404.

Expected failure responses use `application/problem+json`, e.g. `{"status":409,"title":"Conflict","detail":"The account version has changed.","instance":"/api/admin/users/<guid>/roles","traceId":"<trace>","code":"conflict"}`. Validation responses include `errors`. Missing/invalid bearer: 401; forbidden policy or cookie request guard: 403; lockout/throttle: 429; unavailable security lock/delivery: 503. Unexpected errors return a generic 500.

## Setup and operations

- SQL Server connection: User Secrets `ConnectionStrings:IdentityHub` or `ConnectionStrings__IdentityHub`. Signing key: `Jwt:SigningKey` or `Jwt__SigningKey`, base64 of at least 32 random bytes. Set HTTPS browser origin with `BrowserOrigins__0` when not using the development default. Use a trusted development certificate (`dotnet dev-certs https --trust`).
- Run `dotnet tool restore`, `dotnet ef database update --project Api`, then `dotnet run --project Api --launch-profile https`. The launch profile uses a loopback HTTPS listener. Liveness: `/health/live`; readiness: `/health/ready`; development Scalar: `/scalar/v1`.
- Startup creates Member and Admin roles and the initial permission matrix without overwriting permission changes. To seed development demo accounts, set `Seed:Enabled=true` and `Seed:{Admin,MemberOne,MemberTwo}:{Email,Password}` via User Secrets or environment variables. Sign in normally as the two members to create real sessions. Existing accounts are not elevated or reset by seeding.
- `GET /api/dev/mail` is development-only, HTTPS loopback-only, and requires an Admin bearer with `users.manage`. It returns bounded, short-lived verification/reset messages; don't share or screenshot this response. The local sink has no production transport: production registration returns 503 rather than claiming verification was sent.
- Dependencies remain pinned in the existing project and lock files; EF CLI, EF Core and Microsoft ASP.NET packages are 10.0.15, Scalar is 2.20.0. Tests use xUnit 2.9.3 and ASP.NET Core MVC Testing 10.0.15.

