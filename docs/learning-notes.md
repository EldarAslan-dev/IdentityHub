# IdentityHub learning notes

Use this as a rehearsal aid. Explain the behavior from the code and the tests, not as a memorized definition.

## One invariant to defend

A refresh token may be consumed at most once. The database stores only its hash. Under a transaction-owned account lock, the service checks whether the row is active, consumes it, inserts a successor in the same family, and records audit. It sets the cookie only after commit. Replay of a consumed token in an active family revokes that family. The SQL Server tests cover both concurrent rotation and rollback when an audit write is rejected.

## One tradeoff

The app uses shared/exclusive SQL application locks, not independent workers or eventually consistent permission caches. This preserves the account and last-admin invariants with a single database, but ACL writes can delay account security writes. A legitimate second refresh that races with the first may be treated as reuse. The client serializes refresh; the server still chooses revocation when it cannot distinguish a retry from reuse.

## One failed scenario and what it taught

The first backend integration run found intended failures such as 401 and 409 becoming 500s because Problem Details extensions were added twice. The fix constructs the expected error response once; the real SQL Server suite then passed. The lesson: a correct service result is not enough until the HTTP boundary has asserted the exact status and response shape. See the [verification evidence](verification.md).

## One improvement

Add a rate-limited, non-enumerating verification resend flow with a production delivery adapter and a durable queue or outbox. Keep delivery outside the security transaction, bound retries and expirations, and test that public responses do not reveal whether an account exists. The current MVP has no resend endpoint and uses only a development-only in-process mail sink.

## Interview questions

1. **What stops two refresh requests from issuing two usable successors?** The SQL transaction holds an exclusive account lock while reading and updating the token row. The second request sees a consumed row and revokes the family rather than issuing another successor.
2. **Why does revoking a session not immediately invalidate every access token?** Revocation blocks that family's refresh. An existing signed JWT may remain valid until its short expiry plus skew. Admin access still depends on live role and permission checks, so demotion is enforced immediately for those routes.
3. **Why use both a rowversion and a transaction for admin changes?** Rowversion detects that the editor submitted stale data; the exclusive security lock and in-transaction policy recheck protect cross-account rules, including the last active admin and affected session revocation.
4. **Why check the origin and an antiforgery token when the refresh cookie is HttpOnly?** HttpOnly blocks script reads of the cookie, but a browser can still send it automatically. Exact HTTPS origin and antiforgery validation prove the request follows the intended browser flow.
5. **What proves the design rather than just the happy path?** The xUnit suite runs against actual SQL Server and checks the registration race, refresh replay/rollback, reset revocation and demotion. Playwright verifies the user-visible flows across real HTTPS, including invalid verification, MFA and session revocation. Neither suite establishes production throughput or cross-browser coverage.

Rehearsal: narrate the [90-second demo](../README.md#90-second-demo), then explain the lock order, commit-before-cookie rule, and the test that would fail if audit and rotation diverged.

