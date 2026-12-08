# Backend verification — 2026-12-08

## Environment and commands

.NET SDK 10.0.302 and SQL Server LocalDB 17.0.4025.3. The migration verification used a dedicated database named `IdentityHub_Verify_20261208`. Each integration test migrated its own database named `IdentityHub_Test_<guid>`. No database drops were issued.

| Command / check | Result |
|---|---|
| `dotnet tool restore` | PASS — local EF tool 10.0.15 restored. |
| `dotnet restore IdentityHub.slnx --locked-mode` | PASS — all three projects, no package upgrades. |
| `dotnet build IdentityHub.slnx --no-restore` | PASS — 0 warnings, 0 errors. |
| `dotnet ef migrations has-pending-model-changes --project Api --no-build` | PASS — no drift. |
| `dotnet ef migrations script --project Api --no-build` | PASS — verified unique email index, check constraints, rowversion and FKs in generated SQL. |
| `dotnet ef database update --project Api --no-build` | PASS — initial migration applied to empty LocalDB. `sqlcmd` confirmed migration `20261208140920_InitialIdentityHub` and four check constraints. |
| `dotnet test IdentityHub.slnx --no-build` | PASS — 2 unit + 8 integration; 0 failures and 0 skips. |
| Loopback HTTPS curl smoke | PASS — 200 on `/health/live`, `/health/ready`, `/openapi/v1.json`, `/scalar/v1`, `/api/auth/csrf`; 401 without bearer on `/api/me`. |

For the test command, set `$env:IDENTITYHUB_TEST_SQLSERVER = 'Server=(localdb)\MSSQLLocalDB;Integrated Security=true;TrustServerCertificate=true'` in the same PowerShell session. Set `ConnectionStrings__IdentityHub` separately for migrations and runtime. Use a SQL Server instance isolated from real data, with permission to create test databases. The sandbox could not initialize LocalDB (SQL network interfaces error 50); the final LocalDB run used host access. An initial integration run found a duplicate ProblemDetails extension failure; it was fixed and all tests rerun. The curl smoke used `curl.exe -ksS -o NUL -w '%{http_code}'` against the local development listener; it did not validate certificate trust.

## Acceptance evidence

| ID | Evidence |
|---|---|
| ID-01 | Parallel registration with equivalent normalized emails: one 201, one 409, one persisted account. |
| ID-02 | Invalid/expired access is 401; members and admins without a live permission get 403. |
| ID-03 | Wrong MFA proof and replayed challenge fail. Known TOTP vector, time window and step replay are also covered by unit tests. |
| ID-04 | Missing CSRF and hostile origin fail. Concurrent refresh of one cookie yields one rotation and one 401; both tokens then fail. A rejected audit insert rolls back rotation without issuing another cookie. |
| ID-05 | Reset invalidates two distinct refresh sessions and the reset token; the new password works. |
| ID-06 | A demoted admin's old JWT loses protected access; refresh is revoked. Last active admin, essential Admin permissions and stale version writes are protected. |
| ID-07 | API end-to-end PASS: register, reject unverified login, verify via dev mail, sign in, enroll MFA, complete challenge, enforce session ownership, revoke and query audit. Security center, permission matrix and audit UI screenshots NOT RUN (backend-only phase). |

No production delivery, frontend or deployment was exercised.

## Frontend verification — 2026-12-08

Node 24.18.0, npm 11.16.0 and Chromium 159.0.8154.6 (Playwright Chromium 1255). The tests used the unchanged API on trusted localhost HTTPS, real SQL Server LocalDB and isolated `IdentityHub_UiTest_<guid>` databases. The built client was served through Vite HTTPS preview with upstream TLS verification enabled. Nothing was deployed.

| Command / check | Result |
|---|---|
| `npm.cmd ci --offline` | PASS — pinned lockfile installed; npm reported zero vulnerabilities in that install. |
| `npm.cmd run lint`; `npm.cmd run typecheck` | PASS. |
| `npm.cmd run test` | PASS — 7 tests across 3 files: validation, localized form errors, secret clearing, safe return paths and UTC date filters. |
| `npm.cmd run build` | PASS — route/QR lazy chunks and React runtime chunk; largest JavaScript chunk 218.21 kB minified. |
| `powershell.exe -NoProfile -File Client/scripts/run-local-e2e.ps1 -UsePreview -ScreenshotsDirectory docs/assets/screenshots` | PASS — isolated migration, trusted HTTPS and both test groups against the production build. |
| `npm run test:e2e -- account.spec.ts admin.spec.ts` | PASS — 2 Chromium tests. |
| `npm run test:e2e -- boundaries.spec.ts` | PASS — 1 Chromium test. |
| Responsive/keyboard | PASS — no horizontal page overflow at 360, 390, 768 and 1440 px; Enter/Escape opened and closed the mobile menu and returned focus. No uncaught page errors on the account journey. |
| Firefox, Safari, production deployment/mail | NOT RUN. |

- ID-01 and ID-04–05: normalized-email race returned 201/409; reused refresh revoked its successor; password reset revoked both live refresh families and the new password worked.
- ID-02–03: invalid bearer returned 401 and insufficient permission returned 403; wrong and replayed MFA proofs failed. Expired bearer coverage remains in the verified backend suite.
- ID-06: the browser confirmed last-admin protection, required permission locks, live permission edits and stale-version rejection. Successful demotion and immediate denial with the demoted actor's existing bearer remain covered by the verified backend suite.
- ID-07: public registration, local operator verification, login, real QR/TOTP setup, recovery challenge, two independent sessions, remote/current revocation and logout. The admin browser also verified filtered audit data and recovery after going offline.

Real screenshots with synthetic fixture data only: [security center desktop](assets/screenshots/security-center-desktop.png), [security center mobile](assets/screenshots/security-center-mobile.png), [permission matrix](assets/screenshots/permission-matrix-desktop.png) and [audit](assets/screenshots/audit-desktop.png). Verification resend is not implemented because the API has no route; the browser test confirms the invalid-token guidance and absence of a resend button.

## README verification — 2026-12-08

| Check | Result |
| --- | --- |
| `dotnet ef database update --project Api --no-build` | PASS — isolated LocalDB capture database only; no database dropped. |
| Playwright on the existing API and Vite HTTPS preview | PASS — captured the empty login form and real HTTP 400 verification state. Registration of a synthetic fixture returned 201 before the failed verification. The browser confirmed the resend limitation and the absence of a resend button. |
| `Get-FileHash` on the four existing PNGs | PASS — SHA-256 hashes unchanged. The two new desktop PNGs were visually inspected with no passwords, tokens or account IDs visible. |
| Local rendered Markdown and diagrams | PASS — Marked 18.4.1 in GFM mode with Chromium; 48 relative links/anchors and image references; Mermaid 12.4.1 rendered the flowchart, ERD and sequence diagram. Temporary npm bundles left the project manifests and lockfiles unchanged. |
| Banner and screenshot checks | PASS — both 1200 × 320 SVGs parsed and displayed, with no scripts or external assets. The animated banner has a 3.6 s pulse and reduced-motion styling; the fallback is static. Six PNGs loaded at the expected dimensions. Documentation credential-pattern review found no private-key or bearer-token literals. |
| Full application suites | NOT RUN in the documentation phase; the recorded backend and frontend results above remain the evidence. |
| Hosted GitHub preview | NOT RUN — no publish or push; the compatibility check ran locally. |
