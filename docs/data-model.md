# Data model

| Relationship | Cardinality and constraints |
|---|---|
| Identity users to roles | Many-to-many through Identity user roles. One normalized email per user enforced by SQL Server. Identity owns password hashes, stamps, authenticator keys and recovery codes. User and role writes expose base64-encoded SQL Server rowversions. |
| Roles to permissions | Many-to-many through the composite role-permission key. Role and permission FKs restrict deletion. Permission codes and normalized role names are unique. |
| Users to refresh sessions | One-to-many, deletion restricted. The unique 32-byte hash resolves a token. The user/revocation index serves owned and active session filtering. The family/time/ID index serves rotation history and revocation. A restrictive self-reference records the successor. Expiry follows creation. |
| Users to MFA challenges | One-to-many, deletion restricted. Unique 32-byte hashes identify challenges. An account/consumption index serves challenge invalidation. Attempts are constrained to 0–5. Remaining lifetime is checked during consumption. |
| Users to audit events | An optional restrictive actor relationship. Target IDs refer to the subject of the audited action, which may be a role or user. Audit events are append-only through the application. |

The user timestamp/ID index serves paged user queries. The audit timestamp/ID and action/timestamp/ID indexes serve stable reverse chronological queries and action filtering. Date filters use half-open UTC intervals. Changes across credentials, audit and sessions are transactional. The initial migration contains the complete schema and applies to an empty SQL Server database.

## Foreign key details

- `AspNetUserRoles` identifies one membership by `(UserId, RoleId)`. Both framework-owned membership FKs cascade; each Identity user or role may have zero or more memberships.
- `RolePermissions` identifies one grant by `(RoleId, PermissionId)`. Each link references exactly one role and one permission; both custom FKs restrict deletion.
- Each `RefreshSessions` or `MfaChallenges` row references exactly one user. A session can reference zero or one successor through `ReplacedById`. That FK does not enforce a unique incoming link; the locked rotation service supplies the single-successor rule. `FamilyId` groups session rows, not a separate parent table.
- `AuditEvents.ActorId` is a nullable restrictive FK to the user table. `TargetId` is a nullable subject identifier with no FK; it can refer to a user or a role.

See the [ER diagram](../README.md#database-relationships) and [initial migration](../Api/Persistence/Migrations/20261208140920_InitialIdentityHub.cs).

