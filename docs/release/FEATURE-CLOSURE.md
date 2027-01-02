# VakeelNow feature closure / launch scope — 31 December 2026

Scope: owner-only fictional demo, plus separate private synthetic staging. A working demonstration is not a real-user launch. The following matrix reconciles the existing README, API code, Flutter source, hosted demo and operational acceptance. It is not an independent legal or security opinion.

| Feature group | Demo | Private staging API | Real-user launch gate |
|---|---|---|---|
| Identity, roles, office isolation | Seeded simulated accounts | OIDC JWT + per-transaction membership, /v1/me | Live provider, web/mobile sign-in and account lifecycle |
| Matter submission, scope, confirmation, closure | Web and mobile demo | Versioned lifecycle, idempotency, outbox | Qualified legal workflow approval |
| Matter communications | Synthetic messages | Assigned-participant text messages, immutable rows, RLS, bounded pagination and rate budget | Client cutover, retention/deletion, abuse reporting, notification decisions |
| Documents | Synthetic text in demo | Curated approved excerpts and separate assigned-participant fictional text lifecycle | Secure upload/quarantine, lifecycle, access review, real-data approval |
| Counsel workboard | Demo workboard | Assigned-counsel task workflow with version checks | Client cutover and operational QA |
| AI assistant | Grounded fictional guidance | ACL-filtered local retrieval, opt-in semantic provider adapter | Live provider, egress review, evaluation, consent and independent review |
| Admin review and support | Demo workflows | Office-scoped ticket queue, immutable resolution and request audit metadata | Admin verification and account lifecycle, client cutover, retention and external delivery |
| Web/PWA | Responsive local and owner-only hosted demo | Separate private staging console connected to /v1 | Full mutation parity, live login, production domain/TLS and deployment |
| Android/iOS | Offline Flutter demo; Android debug; prior iOS simulator | Optional private staging read client with in-memory access token | Physical device tests, signed builds, store approval |
| In-app activity | Demo timeline | Role-filtered durable request/support activity, per-actor read receipts | Push/email delivery and preferences, receipt retention |
| Observability, backup, event delivery | Local developer utilities | Private Compose, Prometheus, broker adapter, encrypted restore | Deployed metrics, on-call, recurring backups, disaster recovery, HA and delivery consumers |
| Real advocate discovery/verification, payments, referrals, court integration | Not enabled | Not enabled | Product/legal scope decision before any real service implementation |
| 100,000 concurrent active sessions | Not established | Offline load manifest validated, progressive staging harness | Authorized distributed benchmark, failover and soak test |
| Privacy/legal/security approval | Drafts only | Synthetic-only gate | Independent sign-off and legal/privacy review; no real-data processing before approval |

## Latest verified baseline

GitHub run [52576004628](https://github.com/piyush72yaduvanshi/vakeelNow/actions/runs/52576004628) on main 11d362d: checks, browser, Android debug, Docker and PostgreSQL integration succeeded. The PostgreSQL job includes pgvector, broker, encrypted restore and private Prometheus verification. iOS job was cancelled; prior simulator artifact is not a signed release. This is the baseline before migration 0007; new changes require new CI evidence.

## Release policy

Do not expose seeded login credentials, the private preview or a synthetic staging API as a real legal-service platform. Do not import actual case data, configure payments, or represent this as legal advice, certified verification or a launch-ready marketplace. A release candidate needs a versioned agreed feature inventory and evidence for every required gate. Treat skipped, cancelled and blocked as non-passing. The owner must arrange authorized infrastructure, approved accounts and independent reviews outside the source code; secrets belong in a secret manager, not the repository.

## Migration 0007 local evidence

40/40 existing source/demo/hosted/domain/provider mock regressions passed; expanded disposable PostgreSQL 16.16 integration suite passed. It exercises concurrent duplicate sends, differing-content conflicts, assigned-participant history, pagination, closed-matter retry/new-send behavior, other-office and same-office nonparticipant denial, pending counsel denial, and a direct RLS sender-spoof attempt. Local run did not include pgvector or RabbitMQ; new commit CI must verify those and the migration's restore behavior. Fastify emitted a deprecation warning for an existing logging option; plan the replacement before a major-version upgrade.

## Migration 0008 local evidence

Private fictional support/operations endpoints added. The expanded disposable PostgreSQL integration passed with eight concurrent ticket creates and eight concurrent resolution attempts, exact retry and conflicting-payload behavior, requester and tenant isolation, direct RLS spoof denial, immutable ticket permissions, and operator-only request audit metadata with column-level identity protection. No live provider, hosting, signed releases, distributed load or independent legal/security clearance established. The existing separate demo clients are unchanged.

## Migration 0009 and partial staging client integration

Prior main 6b09409 / CI 52889999546 completed successfully. This cycle adds participant-filtered activity and document metadata listing. New private web console and opt-in Flutter staging client use the same /v1 identity/capabilities and role-scoped data, not demo credentials. Existing demo UI is unchanged. Live OIDC sign-in/refresh, complete mutation parity, account lifecycle, real file upload/retention, external notifications, hosted production, distributed 100k tests, signed distribution and independent approval remain open. Real records remain prohibited.

Local verification: 42 regression/API mock tests, 1 actual disposable PostgreSQL integration suite and 2 Chromium browser tests (desktop/mobile with intercepted staging API) passed. Browser testing found and corrected the unbound-fetch invocation. The new browser UI tests exercise mocked authenticated responses, not a live vendor. Flutter, private ingress, pgvector and broker runtime for this commit must be verified in CI; prior successful CI does not prove these new changes.

## Migration 0010 — fictional account access and workflow controls

Added self-service membership suspension, blocked on open matters or unfinished counsel tasks, immutable audit and scoped database function grant. No account data is erased and real IdP sessions are not revoked. Web and optional Flutter staging screens add matter/task/support mutation controls; native code must pass fresh Flutter CI. Remaining: real signup and IdP lifecycle, deletion/retention, secure file workflow, actual email/SMS/push delivery, production deployment, authorized distributed benchmark, signed store releases and independent security/legal review. The staging app remains fictional-only. Prior CI 52892078907 failed the Nginx /staging/ landing smoke on an alias of a file with a directory URI; internal rewrite implemented, full Compose smoke pending fresh CI.

Local evidence for migration 0010: 42 existing automated regressions, 1 real disposable PostgreSQL suite, 4 Chromium browser staging tests (desktop/mobile with mocked /v1) passed. The account suite also checks unfinished advocate tasks and cross-office suspension denial. Browser mutations verify correct versioned scope/task payloads and explicit suspend consent. No new physical mobile test, live provider call, external notification or Compose runtime claim.

## 2 Jan 2027 — migration 0011 document lifecycle and notification state

Baseline main d900b43, CI 52898610083: all six jobs passed, including private ingress, Android debug, iOS simulator, browser, checks, pgvector/broker/restore. New implementation: bounded fictional plain-text matter document create/list/read/author-withdraw, distinct from approved RAG corpus; per-event per-actor durable read receipts with RLS. Web and optional Flutter clients expose document/receipt flows. Local 42/42 regression/API checks, 1 actual disposable PostgreSQL suite and 6 desktop/mobile Chromium browser tests with intercepted /v1 passed. Fresh CI required for Flutter/native, new backup/restore and container verification.

Remaining: real binary upload/quarantine, data retention and approved permanent deletion, external notification delivery, live OIDC/AI integration, actual production deployment, authorized distributed 100k benchmark and soak, signed device releases, independent legal/security review. No real personal or legal data should be used.

## 2 Jan 2027 — migration 0012 quarantined file intake

Previous main 698d028 / CI 53247573370 passed. This cycle adds bounded PDF/PNG fictional sample quarantine, strict canonical encoding/signature checks, metadata-only read, author withdrawal and 24-hour synthetic expiry via a separately restricted one-shot job; web file chooser and Flutter metadata/withdraw actions. Local 43 regression/API tests, 1 actual disposable PostgreSQL suite (including script invocation and simultaneous expirations), 6 mocked Chromium workflows passed. New native/ingress/backup CI pending.

No malware verdict, file serving, real legal-file handling, backup erasure, automatic deployed expiry scheduling, external email/SMS/push delivery, live provider verification, distributed 100k/soak, signed mobile release or independent audit/legal clearance. Operator-approved infrastructure, vendor accounts and signing/independent review are external prerequisites. Do not publish the private synthetic staging stack as a real service.

## 2 Jan 2027 — migration 0013 synthetic data lifecycle and delivery readiness

Added bounded logical deletion of content-free fictional document/upload rows after a seven-day grace period via the existing isolated retention role; no active objects, account records, backups or real-data removal. Added transactional metadata-only email/SMS/push-labeled synthetic delivery jobs for new internal receipts; restricted dispatcher, local HTTP acknowledgment sink, retry, dead-letter behavior and no real destinations. The local actual PostgreSQL integration verifies concurrent purge, grace-period protection, permission separation, real loopback transport, repeat acknowledgment, retry ceiling and script invocation; 44 regression/API tests also passed. This cycle does not modify native UI. Previous CI 53249664059: checks, browser, Docker, pgvector/private ingress and Android passed; iOS was still in progress at verification. New CI required for migration/backup/runtime.

Actual malware scanning and approved release, full account deletion and physical/backup erasure, real SMTP/carrier/device-push delivery with consent and provider verification remain incomplete. These are intentionally not represented as verified commercial launch features.

## 2 Jan 2027 — migration 0014 scan, review, deletion and sandbox provider probes

Baseline main 6d6f84f, CI 53250448332 succeeded. Implemented a bounded ClamAV INSTREAM adapter, isolated claim/finish functions, reviewer-only approval, optional participant-only attachment endpoint (explicit grant required), fail-closed retry and withdrawal/expiry checks. Added isolated inactive fictional account erasure that refuses retained shared records, local encrypted-bundle retention dry run/explicit expiry, and one-shot Resend/Twilio/FCM sandbox verification probes. No UI/native changes. Actual ClamAV engine/signatures, real external delivery, full shared-account erasure and remote/physical backup erasure remain unverified; no live credentials or existing backups touched. Production release and independent reviews are not cleared.

Local verification: 47 regression/API tests and 1 actual disposable PostgreSQL integration suite passed. Tests cover fake clamd protocol framing, strict clean/blocked/error handling, independent approval, default-disabled download, tenant/role denial, withdrawal denial, retry, isolated erasure and shared-record rollback, backup dry-run/unlink of temporary fixtures, and mocked provider requests. Fresh remote CI still required.
