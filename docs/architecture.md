# IdentityHub backend

`Api/Application` contains controllers, request and response records, services, and the HTTP mapping for typed results. `Api/Domain` contains Identity extensions, security records, and EF constraints. `Api/Persistence` contains the scoped SQL Server context, typed queries, migrations, and seed orchestration. `Api/Infrastructure` contains authentication mechanisms, local mail, and the HTTP pipeline. Both test projects exercise the same API assembly.

Account security writes acquire a transaction-owned shared security lock followed by an exclusive account lock. ACL and seed writes acquire the exclusive security lock directly and recheck actor permissions inside it. Tracked reads happen after locking. Identity and EF writes share the scoped context and commit together with audit. The backend sets or clears successful authentication cookies only after the transaction completes.

SQL Server is required. The process liveness endpoint leaves the database untouched, and readiness verifies connection with a five-second timeout. Migrations run explicitly before startup. Development binds to HTTPS on port 5080 and exposes Scalar and the protected local mail sink. Authentication secrets are supplied through User Secrets or environment variables.

## System boundaries

- The browser sends relative `/api` requests over the Vite HTTPS proxy in development. The proxy preserves origin and host and verifies the upstream certificate. See the [frontend contract](frontend-contract.md).
- Identity owns credential hashes, confirmation/reset tokens and MFA recovery codes. The application owns session families, MFA challenges, the role/permission matrix, and append-only audit writes. See the [data model](data-model.md).
- A refresh operation does not return its successor cookie until the previous token, successor row and audit write have committed. SQL Server rollback leaves the old token eligible if rotation did not commit.
- ACL writes recheck actor authorization inside the same exclusive security transaction as the write. The global lock keeps cross-account rules consistent at the cost of serializing ACL edits. A concurrency conflict is visible to the caller; the client does not blindly retry writes.

The [README diagrams](../README.md#architecture) show the request path, core relationships and two-session demo.

