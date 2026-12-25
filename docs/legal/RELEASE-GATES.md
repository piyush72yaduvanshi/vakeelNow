# India legal and privacy release gates — 25 December 2026
**Draft product/compliance engineering checklist; not legal advice or independent approval.** Project owner must engage qualified Indian legal counsel, privacy/security leads, and responsible operating entity before real user launch. No real cases or payments in the demo.

## Product model and legal review
- Advocates Act 1961 ss. 29–34: verify enrolment, practice eligibility, local court rules, consent of existing counsel and necessary permissions. VakeelNow only facilitates a private connected-office workflow in the demo; no automatic court-day replacement, legal advice or appearance guarantee.
- Bar Council professional conduct guidance: assess advertising/solicitation, public listings/rankings, referral arrangements, platform commissions, shared fees and advocate independence. Keep these features disabled until qualified legal counsel explicitly approves the proposed business/technical model; do not rely on a disclaimer to cure an impermissible model.
- Document conflict/suitability review and independent advocate decision; validate actual enrolment with authorized evidence and periodic checks. No fictitious verification in production. Review confidentiality/privilege, professional indemnity and client engagement documents.

## Data protection and incident response
- DPDP Act 2023 and final Rules 2025 have phased commencement under Gazette G.S.R. 843(E) and 846(E) dated 13 Nov 2025. Most operational provisions in the notification are scheduled 18 months after publication; check later amendments and transitional applicability at actual launch. Build to the announced requirements rather than waiting.
- Map actual data types, purposes, data fiduciary/processor roles, hosting and subprocessors; turn draft notices into clear, multilingual itemized notices. Document appropriate lawful basis, consent withdrawal, access/correction/erasure/grievances and nomination as applicable. Avoid unnecessary case detail; separate account metadata from matter documents.
- Establish retention and deletion schedules including legal hold and backup handling; tested access and deletion request workflows, incident escalation and breach notifications, secure backups and restore tests. Decide child-access policies with legal counsel; do not enable real minor account onboarding before an approved age/guardian and safeguarding flow.
- Assess CERT-In directions under section 70B for applicability, including incident reporting deadlines, designated point of contact, required logs retained in India and time synchronization. Segregate security logs from confidential case content.
- Review current IT Act/Rules, consumer protection, e-commerce, taxation, payment regulations and app-store requirements where relevant to actual model. Real payment/marketplace functionality remains disabled.
- Obtain counsel-approved final Terms, privacy notice, advocate/office agreements, user consent, grievance channel and legal entity/contact details. Require authorized sign-off; never copy a competitor's legal terms.

## Pre-launch evidence
| Gate | Owner / evidence | Status |
| --- | --- | --- |
| Approved business model + court/BCI review | Signed legal opinion | BLOCKED — human approval |
| Legal entity and authorized signatory | Entity and contract review | BLOCKED — human approval |
| Data inventory, DPIA-style risk assessment | Security/privacy lead | Pending |
| Consent, access, correction, erasure, grievance | Actual E2E tests, documented retention | Pending |
| Role isolation, penetration test, incident drill | Independent security review, remediation | Pending |
| Final terms and privacy notice | Approved revision and presentation | Draft only |
| Signed mobile store distribution | Owner-controlled accounts, privacy disclosures | Pending |

Primary sources checked 25 Dec 2026:
- Advocates Act: https://upload.indiacode.nic.in/showfile?actid=AC_CEN_3_46_00001_196125_1517807320172&filename=a1961-25.pdf&type=actfile
- BCI duties: https://www.barcouncilofindia.org/info/rules-on-an-advocates-duty-towards-the-court
- DPDP commencement: https://www.meity.gov.in/static/uploads/2025/11/c56ceae6c383460ca69577428d36828b.pdf
- DPDP Rules: https://www.meity.gov.in/static/uploads/2025/11/53450e6e5dc0bfa85ebd78686cadad39.pdf
- CERT-In directions: https://www.cert-in.org.in/PDF/CERT-In_Directions_70B_28.04.2022.pdf

## Workspace tasks and assistant addendum — 25 Dec 2026
No new real-data processing is authorized. Counsel task titles/dates may become sensitive with real users; restrict access, specify retention and deletion, review privilege and confidentiality, and verify audit access. The assistant uses an approved synthetic-only corpus, no external vendor, no storage of prompts, and no automatic decisions, legal strategy or claims of advice. Model-provider review and DPA, retention and purpose review, consent/notice and child-data safeguards, and human escalation are required before any such expansion. Existing restrictions on public matching, commissions and paid legal services remain in place. Official sources rechecked: MeitY commencement notification G.S.R. 843(E) (https://www.meity.gov.in/static/uploads/2025/11/c56ceae6c383460ca69577428d36828b.pdf) and DPDP Rules G.S.R. 846(E) (https://www.meity.gov.in/static/uploads/2025/11/53450e6e5dc0bfa85ebd78686cadad39.pdf), both published 13 Nov 2025 with phased commencement; Bar Council professional conduct (https://www.barcouncilofindia.org/info/rules-on-an-advocates-duty-towards-the-court). Qualified Indian counsel must review the implementation and business model, including applicable commencement dates and any later changes. No independent sign-off obtained.
