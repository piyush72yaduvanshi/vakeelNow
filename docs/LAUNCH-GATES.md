# Launch readiness tracker
Target: 100,000 concurrent active sessions, not a benchmark claim. Use synthetic-only environments until explicit owner and qualified legal/security sign-off.

| Release gate | Current evidence | Status |
|---|---|---|
| Local demo regression | 22 tests, plus source syntax checks | PASS |
| Real PostgreSQL integration | PG 16.16 test with local signed JWT and real database, restricted role, RLS, idempotency, concurrent state transitions | PASS (single local instance) |
| Container runtime | Compose build, healthy startup, nonroot, persistence after restart | PASS in CI runs 51765509458 and 51792333728, including staging image readiness |
| Android offline preview | Flutter analyze/test and debug APK artifact from run 51765509458 | PASS (debug build; physical-device installation not tested) |
| iOS simulator | macOS runner unsigned simulator compile; retry job 160115632281 succeeded and produced simulator artifact 17851331579 | PASS (simulator compilation only; signed iPhone distribution pending) |
| Responsive browser workflow | Desktop/mobile Playwright tests passed locally (2/2) | PASS locally and in CI run 51765509458 |
| Production signup/auth provider integration | Local signed JWT validation only, no actual external identity provider | Pending |
| Scale 100k concurrent + realistic RPS | Local synthetic read smoke: 100 concurrent clients, 800 total reads, 0 errors; no distributed test evidence | Blocked on approved production-like staging infrastructure |
| Legal/privacy | Draft notice and research in docs/legal/ | Human clearance pending |
| Secure real data and store release | Sensitive data controls, legal signoff, store compliance, third-party security review | Blocked |

Next: inspect CI jobs and correct failures; acquire signed artifacts only for testing. Validate real provider integration, multi-tenant realistic load and distributed rate limiting; complete event delivery workers, client cutover, log retention/incident drills and backups. Review OWASP ASVS 5.0 (https://asvs.owasp.org/) and Grafana distributed load testing (https://grafana.com/docs/k6/latest/testing-guides/running-distributed-tests/) for verification. No public production load testing or legal claim.

## Local capacity smoke evidence (25 Dec 2026)
Fastify + PostgreSQL 16.16, loopback single host, one synthetic account and one request, pool max 8, five sequential reads per concurrent client. Timing is not representative of production traffic.

| Concurrent HTTP clients | Requests | Errors | Approx. RPS | p95 ms | p99 ms |
|---:|---:|---:|---:|---:|---:|
|10|50|0|319|82|83|
|50|250|0|670|126|147|
|100|500|0|972|156|198|

This is a short correctness/performance smoke, not a soak, multi-office dataset, network or 100k concurrency test. Reproduce using RUN_LOCAL_CAPACITY_SMOKE=true in the isolated PG integration suite. Local tests total: 22 original source/HTTP/Worker/domain/mock + 1 real PostgreSQL integration + 2 actual Chromium browser workflows = 25 passed.

## CI evidence
[Verification run 51765509458](https://github.com/piyush72yaduvanshi/vakeelNow/actions/runs/51765509458) for commit `00cbcc0`: Docker, regression, PostgreSQL, desktop/mobile browser, and Android APK jobs passed. iOS simulator retry passed (job 160115632281, artifact 17851331579). APK artifact is a debug, fictional-data offline preview, not a signed store release.

The desktop and mobile navigation adjustments and staging readiness checks were retested locally: 25/25 tests passed. A short 100-client loopback run produced 500 reads at about 801 RPS, p95 190ms, p99 257ms, no errors. Combined three stages: 800 reads, no errors. These observations are not a production-scale benchmark.

## Workspace cycle verification
25 original regression/demo/unit/mock/Worker tests, 1 real PostgreSQL integration (including task create/replay, stale update, DB audit and assistant ACL), and 4 actual Chromium desktop/mobile tests = 30 passing. Additional native/hosted feature parity, distributed rate limiting, vector/LLM integration, 100k staging workload, signed distribution and legal approval remain open. 100-client loopback request-read smoke (500 reads): ~888 RPS, p95 143ms, p99 179ms, zero errors; 800 total reads over 10/50/100 stages. Not a production benchmark.

## Security-first cycle (26 Dec 2026)
P0: PostgreSQL document ACL and forced RLS, shared per-actor assistant/document rate budgets verified across two pools, resource queue rejection verified. Local full-text retrieval verified. Optional pgvector rank feature implemented, actual extension CI pending. Flutter workboard/assistant sources and offline test added; native compilation for these changes pending CI. Real semantic model/generation, web hosted integration, independent security review, signed distribution, distributed 100k validation and legal signoff remain open. See SECURITY-FIRST-RAG.md.

## 26 Dec operational and hosted cycle
Previous commit 2abb35e: pgvector integration, Docker, browser and Android build passed CI 51885216178. The existing owner-only hosted Site was successfully updated with fictional workboard/assistant and tested (6 Worker integration tests). New opt-in external semantic provider/structured LLM excerpt selection, internal metrics, nginx sample and disposable backup/restore CI added. Provider calls not executed; new vector migration and CI checks await remote verification. Local final verification 38 passing tests; one earlier intermittent task replay failure passed on rerun, not resolved conclusively. 100 clients 500 reads at ~822 RPS, p95 159 ms, p99 190 ms, zero errors. Distributed 100k, independent audit/legal clearance, production monitoring/backup setup and deployment remain pending. See OPERATIONS-AND-SEMANTIC-RELEASE.md.


## 29 Dec reliability cycle
Previous main 86bd553, CI run 51886139528: Android debug APK, unsigned iOS simulator build, pgvector integration and database backup/restore, private ingress syntax, Docker and browser jobs passed. The regression job failed because it did not install backend dependencies (Fastify). The workflow now installs the pinned backend dependencies before running checks. Latest changes require a new CI run.
- Task mutation locking now serializes the same UUID across replicas; normalize staging UUIDs and compare calendar dates independently of DateStyle. The expanded real PostgreSQL test sends 96 same-task create/replay requests across two independent API pools, checks replay conflicts, nullable dates, uppercase UUIDs and exactly one creation per task; concurrent transition version checks still apply. This is targeted hardening, not proof no contention is possible.
- Internal transactional outbox delivery migration, separate restricted worker and durable receipts implemented. Real DB test checks multiple batches/consumers, injected receipt failure rollback, retry and exactly four receipts, plus API/worker privilege boundaries. External broker and notification delivery intentionally not enabled.
- External identity foundation now enforces RFC 9068-style access tokens, allowed client IDs, bounded token age and rejects ID tokens. Mock remote JWKS and actual PostgreSQL membership test pass; external IdP and client sign-in unverified.
- Explicit opt-in fixed synthetic semantic provider smoke entrypoint added. Real provider calls remain unexecuted. Metrics report aggregate 429/503 counters and alert examples, not deployed monitoring.
- Staging remains synthetic-only. No public load, 100k capacity verification, signed releases, independent security audit or legal clearance.

## 29 Dec staging operations cycle
See STAGING-OPERATIONS.md. Private Compose stack, secret files, Prometheus DNS scrape/rules, encrypted backup and guarded restore, optional RabbitMQ publisher, live OIDC smoke and global synthetic load manifest preflight are implemented. Actual hosted staging, live IdP/AI calls, external broker deployment, production monitoring/backup, signed releases, actual 100k distributed load and independent review remain pending. New container/broker/backup CI runtime verification pending.

## 29 Dec acceptance verification follow-up
CI 52531611735: regression, Docker, browser, Android debug and iOS simulator passed; PostgreSQL/pgvector, RabbitMQ broker and encrypted backup/restore steps passed; final Prometheus host-loopback query failed because monitoring is on an internal-only bridge. New change removes the misleading host port and probes inside the container. Actual runtime pass must be confirmed in the new CI. Added local HTTPS JWKS smoke, 100k offline manifest test, file-based AI smoke secret support, acceptance evidence and privacy inventory drafts. No actual live vendor call, distributed network benchmark, release signing, external security opinion or legal clearance. See release/ACCEPTANCE-EVIDENCE.md and legal/DATA-INVENTORY-DRAFT.md.

## 31 Dec feature closure
Baseline CI 52576004628: checks, Android debug, browser, Docker runtime and PostgreSQL integration passed (including private Prometheus, pgvector, broker and restore); iOS simulator job cancelled. See release/FEATURE-CLOSURE.md for remaining functional and operational gaps. Migration 0007 adds assigned-participant synthetic communications and a role-aware identity endpoint; client cutover remains pending. New integration and backup assertions require new CI evidence.

## 31 Dec support and audit cycle

Migration 0008 implements immutable synthetic support tickets/resolutions, role-scoped queue and operator-only request audit metadata, with RLS, actor rate budget, restricted grants and integration tests. Real PostgreSQL integration passed locally; new CI required for pgvector, backup/restore, native builds and runtime. No real legal data or public release.

## 31 Dec staging client and activity cycle
Migration 0009 adds authorized activity and document listing. Private web console and optional Flutter staging client implemented separately from demo clients; short-lived operator-supplied synthetic token, no live OIDC login. Local regression/API mocks 42/42, actual PostgreSQL integration 1/1, desktop/mobile browser tests against mocked staging responses 2/2. New native/ingress/pgvector/broker CI required. Account lifecycle, full mutation parity, real upload and retention, external delivery, live provider verification, deployment/100k soak, signed releases and independent review remain pending.

## 31 Dec access and workflow cycle
Prior run 52892078907: checks, browser, Docker, Android and iOS jobs passed. PostgreSQL integration, backup and container readiness passed inside the failing PostgreSQL job, but private staging landing HTTP 500 failed the job. Internal rewrite fix and migration 0010 self-suspension added; new disposable PostgreSQL integration passed with concurrent suspension, blocked open matter, role denial, revoked access, tenant isolation and audit privilege checks. New CI required.

## 2 Jan 2027 document and activity cycle
Baseline CI 52898610083 passed all six jobs. Migration 0011 adds fictional plain-text matter document lifecycle and per-actor activity read state; 49 local suite/test results passed (42 regression, 1 actual PG integration, 6 mocked browser workflows). Fresh CI pending. Withdrawal clears active content, not backups or permanent legal deletion; no real uploads, external notification delivery, provider or launch certification.

## 2 Jan 2027 quarantined uploads cycle
Previous CI 53247573370 succeeded. Migration 0012 implements fictional 64 KiB PDF/PNG sample quarantine and isolated bounded expiry; 50 local suite/test results passed (43 regression, 1 actual PG integration, 6 browser with mock APIs). Fresh CI required. No scanner/release, real file processing or permanent erasure; external launch gates unchanged.

## 2 Jan 2027 retention and delivery readiness
Migration 0013 implements bounded fictional metadata row purge and separate synthetic notification jobs/dispatcher with loopback-only acknowledgments, retry and dead state. 44 regression/API tests and 1 actual PG integration suite passed. No external email/SMS/push delivery, real account deletion, physical/backup erasure or scanner verdict. New CI pending.

## 2 Jan 2027 scan, privacy and provider sandbox cycle
Migration 0014 adds fail-closed ClamAV protocol integration and separately approved optional fictional download, restricted eligible local account erasure, local encrypted bundle expiry and independent sandbox provider probes. Default release remains disabled; no live scanner, vendor deliveries, real identity/backup erasure or production clearance. New CI required.
