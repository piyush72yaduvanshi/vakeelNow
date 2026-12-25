# VakeelNow — Engineering architecture and capacity target

## Target, not a measured result

100,000 simultaneously connected/active users is the product design requirement. Concurrent sessions and API requests per second are different measurements. First capacity model (assumptions to validate): if every connected user averages one request per 30 seconds, about 3,333 API requests/s; at one request per 10 seconds, about 10,000/s. A synchronized burst can be substantially higher. Do not equate 100,000 sessions with a benchmark passed.

Initial proposed objectives for legitimate traffic: read p95 <= 350 ms / p99 <= 1 s, writes p95 <= 750 ms, error rate < 1%, no lost or duplicated valid requests and zero cross-office access. Validate scenarios against production-like data, network, hardware, quotas and realistic service mix.

## Architecture trajectory

- Clients: native Flutter customer/advocate app, distinct responsive Next.js/web portals and admin operations; current demo/PWA stays usable during incremental migration.
- CDN + WAF/load balancer; regional horizontally scaled stateless Fastify API replicas; no process-local identity or rate limit state as the production security boundary.
- PostgreSQL managed primary with Multi-AZ failover, connection pooler and bounded replica pools; add read replicas only after measuring replica lag and read consistency requirements. The real workload determines instance counts and index tuning.
- Redis distributed rate limits, ephemeral cache and presence only; do not cache private case contents indiscriminately. Measure eviction, TTL and hot-key behavior. Durable PostgreSQL remains authoritative.
- Transactional outbox → BullMQ or durable queue workers with idempotent consumers, retries, dead-letter queues and reconciliation. Outbox schema exists; worker is pending.
- Object store encrypted with private bucket and short-lived scoped URLs; quarantine, malware scanning and retention before any actual document upload.
- Separate admin authorization, least privilege, immutable/audited privileged operations, identity expiry/revocation. Consent, retention, deletion and sensitive-data handling must be reviewed.
- Telemetry with structured logs, metrics, traces and redacted payloads; alert on latency, errors, pool saturation, queue age, memory and unexpected role access.
- CI, versioned migrations, environment separation, rollback and backups; restoration exercises are release gates.

## Load validation
1. Integration tests, RBAC matrices, retry/idempotency and transaction/concurrency tests using actual staging Postgres.
2. Seed realistic synthetic many-office dataset; confirm query plans, indexes, pool sizing.
3. Smoke → 1k → 10k → 50k → 100k simulated concurrent sessions; set separate arrival-rate/read-write scenario mix from measured traffic, scale distributed load generators rather than a single laptop.
4. Spike, eight-hour soak, degraded dependency, failover/recovery and privacy isolation tests. No unsolicited testing against public live demos.
5. Measure p50/p95/p99, throughput, dropped iterations, DB active connections/locks, queue lag, cache hit rate and correctness. Stop on threshold failure, tune and rerun.
6. Use actual evidence before describing the system as 100k-concurrent-ready.

## Release gates
The current implementation is a synthetic prototype + production foundation. Marketplace dispatch, public advocate profiles, legal fee/payment handling and real case data remain disabled until independent qualified Indian legal review and privacy/security validation. Native build, deployment, alerting, audit procedures, real OIDC and PostgreSQL integration are pending. No government approval or scale certification is claimed.

## Research references
- AWS Well-Architected, evaluating workload performance: https://docs.aws.amazon.com/wellarchitected/latest/framework/perf05-bp02.html
- Grafana k6 scenarios and distributed test considerations: https://grafana.com/docs/k6/latest/using-k6/scenarios/ and https://grafana.com/docs/k6/latest/testing-guides/running-large-tests/
- PostgreSQL row security and explicit locking: https://www.postgresql.org/docs/current/ddl-rowsecurity.html and https://www.postgresql.org/docs/current/explicit-locking.html
- OWASP ASVS: https://owasp.org/projects/asvs/
- WCAG visible focus: https://www.w3.org/WAI/WCAG22/Understanding/focus-visible
- GOV.UK check answers pattern: https://design-system.service.gov.uk/patterns/check-answers/

These references inform design and test choices; no compliance certification or performance result is implied.

## Distributed workload validation
A 100,000 active-session target is not equivalent to 100,000 simultaneous requests. A planning assumption of one interaction per 10 seconds yields about 10,000 RPS; confirm with measured client behaviour and separate burst profiles. The new backend/load/workspace-mixed.js implements a bounded, synthetic-only, per-runner read/assistant scenario with account separation and response checks. A platform owner must approve dedicated staging, separate synthetic subjects/tokens per shard, resources/budget, and monitoring. Use Grafana k6 distributed test orchestration (https://grafana.com/docs/k6/latest/testing-guides/running-distributed-tests/), begin with 100/1k/10k sessions then proceed only under healthy resource budgets. For example, twenty separately provisioned 5k-VU runners are a *test design*, not verified capacity. Collect aggregate latency distributions, success rate, dropped/failed iterations, CPU, memory, network, DB connection and lock usage, cache behaviour, request correctness and per-office isolation. Include realistic mixed writes, soak, failover, token refresh, and multiple tenants before acceptance. No public load test or spend has been performed.
