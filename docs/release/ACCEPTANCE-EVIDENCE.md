# Acceptance evidence and reviewer handoff — 29 Dec 2026

Status: private synthetic staging only. This is an engineering self-assessment and release gate; not a certificate, independent audit, legal opinion or public deployment authorization.

| Gate | Evidence that must be recorded | Current state |
|---|---|---|
| Private runtime | Successful full CI stack with API, worker, ingress, authenticated monitoring, encrypted backup restore and broker | CI 52531611735 passed broker/PG/backup/Android/iOS/browser/Docker; monitoring host-port query failed. Fix queries within the private container; new CI verification required. |
| Identity | Approved test issuer/client, real issued fictional access token, verified JWKS and end-to-end membership access/denial | Real loopback HTTPS test and prior local JWT/DB tests; external IdP not configured. |
| AI | Approved synthetic-only vendor and spend, fixed embeddings and selection smoke results, retrieval/ACL eval and provider retention assessment | Source and mocked integration. No actual vendor calls or legal data. |
| Capacity | Authorized dedicated staging, agreed workload and SLOs, synchronized distinct accounts, report with achieved concurrent users, throughput, p95/p99, error and authorization results, resource metrics, failover/soak | Offline 100k manifest test, earlier small local load smoke; no distributed measurement. |
| Mobile | Owner-approved signing identities, immutable build revision and SHA-256, store-format artifacts, signature/provisioning checks and physical-device QA | Debug APK and unsigned iOS simulator successful in CI 52531611735. Store signing unavailable. |
| Independent security | Independent qualified review with scope, date, revision, findings, remediation and retest | Not obtained. Self-tests are not independent. |
| Legal/privacy | Qualified Indian counsel and responsible entity approve business model, current law, privacy notice, agreements, consent/rights, safeguarding, processors and operations | Draft and official-source review; no sign-off. |

Local production dependency advisory scan (npm audit --omit=dev --audit-level=high, 29 Dec): 0 reported vulnerabilities across 67 dependencies. This is a point-in-time advisory scan only, not an audit of source, native libraries, container images or deployment. New CI checks backend advisories, Android debug APK signature and both preview checksums.

## Independent review handoff scope

Reviewers should have an isolated synthetic staging target, exact commit and time-bounded test authorization. Review tenant and document boundaries (RLS and grant revocation), JWT issuer/audience/client/type/expiration and key rotation, auth session/lifecycle, invitation and privilege assignment, IDOR and replay, input validation, secret handling, dependency/image provenance, rate limiting and resource starvation, event retry/idempotency and delivery ordering, injection and output grounding, incident response, storage/backup and restoration, mobile local data and release signing. Include threat model, test conditions, severity, reproduction, evidence with synthetic IDs only, remediation owner and independent retest. Do not include actual confidential cases, credentials or customer data in reviewer materials.

Residual risks: the demo and staging APIs remain separate; user-facing production sign-in/cutover not accepted; parser/model behavior only bounded synthetic evaluation; monitoring and backups single-host references; no distributed fault-tolerance or release certification. Keep SYNTHETIC_ONLY enforcement and public matching/payments disabled.

## Mobile artifact acceptance

Prior CI artifacts are demo builds, not store releases. Android requires owner-controlled release signing and approved app ID/config; verify the APK with Android SDK `apksigner verify --verbose --print-certs`, compare the certificate SHA-256 to an independently provided expected release certificate, and verify AAB submission/signing separately. iOS requires an authorized Apple distribution certificate, matching bundle ID, provisioning/entitlements, and an approved archive/export; verify on macOS and perform device testing before distribution. A simulator archive is not a signed physical-device IPA. Never store signing secrets, certificates with private keys, provisioning material or passwords in public GitHub or chat. Do not publish to stores until legal/privacy and independent security gates have passed.

## Evidence handling

Record revision, environment, run identifier, date, tool/versions, observations and unresolved issues. Record only redacted aggregate measurements—no bearer tokens, identity manifests, legal cases or credentials. Human approval records belong in a controlled private evidence store, not in this public source tree. The reviewer must sign their own finding; automated checks cannot create or infer an approval.
