# Synthetic data inventory and privacy review — 29 Dec 2026

This is a review worksheet, not an approved notice or assertion of compliance. No real-user operation is authorized.

| Surface | Actual synthetic data / technical metadata | Handling and review needs |
|---|---|---|
| Local SQLite / hosted D1 demo | Fictional account roles, requests, sample messages, tasks, support, demo identity state | Separate demo instances; restrict access; define reset/expiry and operator access for any hosted use |
| Mobile preview | Fictional workspace records and user selection | Offline state; verify device persistence, screenshots/backups and later client integration before real use |
| Staging PostgreSQL | Synthetic issuer/subject, membership, task and request content, documents, grants, event receipts | Tenant/actor controls, approved-document ACL, role grants; counsel must define lawful processing, retention, correction/erasure and legal-hold policy |
| Semantic provider (disabled by default) | Only explicitly approved fictional query and shortlisted passages if enabled | Review processor agreement, retention, data location, purpose and consent; do not send real cases |
| Event broker (opt-in) | Fictional event ID, kind, version only | Separate approved queue/operator; verify retention, idempotency and removal obligations |
| Metrics and logs | Aggregate status/rate/latency/pool counts, route/status logs | Review redaction, access, retention, time synchronization and incident reporting. No request bodies, auth headers or case IDs in metrics |
| Backup | Encrypted synthetic PostgreSQL archive, including data and grants | Restricted access, recovery drills, key separation; define offsite retention, data deletion and restoration policy |

Required factual inputs before notice approval: accountable legal entity/contact, approved product scope, actual hosting/processor locations and terms, access roles, field-by-field purposes, retention schedule, rights/grievance process, breach response, and approved child-access/safeguarding policy. Do not fill these with assumptions.

India review: the 13 Nov 2025 DPDP commencement notification G.S.R. 843(E) phases different provisions at publication, one year and 18 months. Confirm updated amendments and applicable provisions at actual launch (MeitY official Gazette: https://www.meity.gov.in/static/uploads/2025/11/c56ceae6c383460ca69577428d36828b.pdf). BCI professional conduct restricts solicitation/advertising and requires review of counsel appearance/consent (https://www.barcouncilofindia.org/info/bci-rules). CERT-In directions address reporting, point of contact and log retention for covered entities (https://www.cert-in.org.in/PDF/CERT-In_Directions_70B_28.04.2022.pdf). Qualified Indian counsel and security/privacy leads must determine application to the real operating model. A private synthetic product is not a substitute for review.
