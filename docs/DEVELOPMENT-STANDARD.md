# VakeelNow development standard

The folder and naming convention is adapted from the user's original ProjectHub-main.zip. The code is VakeelNow's own implementation; no ProjectHub business logic has been copied.

```text
backend/
  migrations/                PostgreSQL schema (staging)
  vector_migrations/         Optional pgvector staging extension
  load/                      Authorized synthetic staging load test
  src/
    config/                  Environment and database connection setup
    middleware/              OIDC and demo request security
    module/
      demo/
        auth/                Session/login/logout and me routes
        requests/            Request, transitions, messages and documents
        support/             Support routes
        admin/               Operations and verification routes
      operations/outbox/     Restricted internal event delivery
      tenant/requests/       Staging routes, domain rules, repository
      tenant/tasks/          Assigned-counsel task workflow
      tenant/assistant/      Approved role-filtered guidance
      tenant/documents/      Explicit document grants and retrieval
      demo/workspace/        Local SQLite task and assistant routes
    utils/                   Validation and HTTP primitives
    validators/              Staging JSON schemas
    demo.mjs                 Local SQLite bootstrap
    server.mjs               Staging Fastify bootstrap
    worker.mjs               Separate synthetic internal event worker
    broker-worker.mjs        Opt-in restricted synthetic broker dispatcher
  tests/demo/
  tests/production/
frontend/
  public/                    Shared, local and hosted static assets
  src/
    api/                     API adapters (platform-specific under platform/)
    components/              Reusable UI
    pages/                   Customer, tenant, admin and shared pages
    routes/                  Workspace navigation and matter actions
    utils/                   Display helpers
    platform/local/          Local session, landing, shell and events
    platform/hosted/         Hosted identity, landing, shell and events
  scripts/                   Deterministic frontend build
  tests/                     UI handler tests
mobile/
  lib/
    api/                     HTTP client
    components/              Shared widget pieces
    config/                  Theme
    pages/                   Auth, customer and workspace features
    main.dart                Flutter application entry
demo/hosted/                 Isolated Worker/D1 adapter and tests
ops/                         Private staging, monitoring and backup tooling
docs/                        Architecture, API, verification and standards
scripts/                     Shared engineering checks
.github/workflows/           CI
```

## Contribution rules

- Every new backend feature belongs in its domain module, with route registration, schema validation, domain/service logic and repository responsibilities separated as complexity grows. Keep authorization server-side; tenant data access remains scoped.
- Preserve the demo API and the separate staging API until an explicit client cutover. Never mix synthetic demo credentials or data into real services. No direct public demo login deployment.
- Reuse shared frontend pages and components; use platform adapters for identity and deployment differences. Do not edit generated dist assets. Current frontend is an ES-compatible classic script bundle built deterministically, not a Next.js migration.
- Flutter currently uses Dart parts organized by feature; generated Android/iOS scaffolds are not committed until native build and review. Keep secrets off-device and out of version control.
- Add regression tests when logic changes. Run `npm run check:all` and `npm run test:all` before commit. Test real staging dependencies separately; mocks do not count as database or OIDC integration.
- Review migration permissions, tenant isolation, idempotency, transaction boundaries, logs and retention before adding new data flows. Record build status and known gaps. Use small, descriptive commits and pull requests for later changes.
- Do not claim 100,000 concurrent users verified until distributed staging load and correctness results demonstrate it. See PRODUCTION-ARCHITECTURE.md.
