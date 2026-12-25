# Production Foundation — Phase 1 (synthetic staging)

This is the new Fastify/PostgreSQL implementation, separate from the tested SQLite demo and hosted PWA. It is **not** a production release. It refuses to boot unless synthetic-only mode is explicitly enabled.

## Scope implemented
- OIDC access token verification (configured issuer, audience, public JWKS and constrained algorithms), office membership lookup on every transaction.
- PostgreSQL normalized schema, indexed keyset pagination, tenant row-level security, parameterized SQL.
- Transactional idempotency for request creation, row locks + version preconditions for transitions, event + outbox writes within the same transaction.
- Request lifecycle for connected clients and independently reviewing verified counsel; office operators see only metadata.
- Bounded inputs, generic failures, no body/authorization logging, health endpoints, per-replica connection-pool cap and transaction timeouts.
- Domain tests and a staging-only k6 read-workload script.

## Repository paths
- `src/server.mjs`: staging Fastify bootstrap.
- `src/module/tenant/requests/`: route, domain and repository layers.
- `src/config/`, `src/middleware/`, `src/validators/`: shared staging infrastructure.
- `src/demo.mjs` and `src/module/demo/`: independent offline demo.
- `tests/demo/`, `tests/production/`: separate test suites.

## Local staging setup (requires external dependencies)
Run the commands in this directory (backend/).

1. Use a dedicated staging PostgreSQL instance and separate migration/application roles; apply migrations/0001_core.sql and migrations/0002_membership_boundary.sql in order with the migration role. Grant the non-owner application role only required table operations; do not grant superuser or BYPASSRLS. Configure TLS and ensure privileges are reviewed before staging.
2. Provision fictional office, OIDC identity and membership records through a controlled admin process. No public registration or actual legal records are included.
3. Install dependencies (Node 24+): npm ci. Lockfile is committed. Real PostgreSQL 16.16 and signed-local-JWT integration passed; an external OIDC provider remains unverified. See tests/integration/postgres.test.mjs for disposable role grants.
4. Copy .env.example into a private local .env, fill valid staging values, and run node --env-file=.env src/server.mjs.
5. npm run check and npm test validate source syntax and pure domain rules and mocked repository transactions only.

## Endpoint contract
Authorization: Bearer OIDC token; X-Office-Id: UUID; Idempotency-Key required for create.
- GET /health/live, /health/ready
- POST /v1/requests
- GET /v1/requests?limit=25&cursor=...
- GET /v1/requests/:id
- POST /v1/requests/:id/transitions (status, version, applicable review/accept/scope fields)

Create expects service (court_day, consultation, document_review), court, hearingDate (YYYY-MM-DD), summary, consent:true and syntheticOnly:true.
No payment, public advocate matching, binding legal engagement, real documents, messaging, or notifications are enabled in this foundation. Client/web cutover to /v1 is pending; existing demo uses its own /api paths. The outbox records events but no consumer is deployed yet.

Build the synthetic staging API image separately using `docker build -t vakeelnow-staging backend` from the repository root. Supply the staging-only environment securely at runtime; never bake credentials into the image. Readiness checks the required schema and restricted DB role, not only TCP connectivity. CI verifies container boot against disposable PostgreSQL.
