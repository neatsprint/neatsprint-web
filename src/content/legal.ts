// Canonical source: legal/*.md in the platform repository. Keep these copies in sync
// when counsel updates the documents, then redeploy the web app.
export type LegalSlug = "terms" | "privacy" | "dpa";

export type LegalDocument = {
  slug: LegalSlug;
  title: string;
  summary: string;
  updated: string;
  markdown: string;
};

export const legalDocuments: Record<LegalSlug, LegalDocument> = {
  terms: {
    slug: "terms",
    title: "Terms of Service",
    summary: "The agreement between you and NeatSprint for using the service.",
    updated: "2026-11-24",
    markdown: `# NeatSprint Terms of Service

> **Draft - counsel review required before publication.** Last updated: 2026-11-24.

## 1. The service

NeatSprint is a multi-tenant work-management and work-tracking platform. The hosted service is
operated by **[legal entity]**. Self-hosted deployments are governed by the AGPLv3 licence and the
operator's own terms.

## 2. Accounts and tenants

- One account belongs to exactly one workspace (tenant).
- You must have authority to invite users and enable monitoring for your workspace.
- You are responsible for your users' credentials, devices and role assignments.

## 3. Acceptable use

You must not use NeatSprint to capture content outside the disclosed monitoring scope, to
surveil people without lawful basis and notice, or to violate applicable employment and privacy
law. Hidden or covert capture is prohibited by product design.

## 4. Monitoring and employee transparency

Monitoring is only available while a user's timer is running, with a visible indicator. Users can
review and delete captures inside the configured privacy window. Workspace admins must provide the
required notices and consult their works councils or employee representatives where applicable.
Monitoring is tamper-evident, not tamper-proof: server-issued capture leases, signed receipts and
audited deletion intents make skipped or deleted expected captures visible as gaps or tombstones,
and a tenant may require administrator-approved managed devices. A local administrator can still
modify or block the agent on a machine they control; non-bypassable monitoring requires an
employer-managed device or a controlled remote environment.

## 5. Subscriptions and payment

MVP billing is manual. Fees, renewal and taxes are set out in the order form. Non-payment may lead
to suspension after notice.

## 6. Data and privacy

Our processing is described in the Privacy Policy and, for business customers, the Data Processing
Agreement. Screenshot blobs are excluded from backups and are destroyed on deletion.

## 7. Availability and support

The hosted service targets the availability and support terms in the order form. Self-hosted
deployments are supported on a best-effort community basis unless a support agreement applies.

## 8. Suspension and termination

We may suspend a tenant for a security risk, unlawful monitoring, or non-payment. On termination,
customer data is exported or deleted according to the DPA and retention policy.

## 9. Liability

To the maximum extent permitted by law, the service is provided without implied warranties.
Liability caps and exclusions are set out in the order form and do not limit non-waivable rights.

## 10. Changes and law

We will give reasonable notice of material changes. These terms are governed by the laws of
**[jurisdiction]**, with disputes resolved in **[courts/arbitration]**.

Contact: **legal@neatsprint.com**`,
  },
  privacy: {
    slug: "privacy",
    title: "Privacy Policy",
    summary: "What we collect, why, and the controls you have over your data.",
    updated: "2026-11-24",
    markdown: `# NeatSprint Privacy Policy

> **Draft - counsel review required before publication.** Last updated: 2026-11-24.

## Who we are

NeatSprint provides work-management and privacy-first work tracking. The controller for a hosted
workspace is the customer organisation; NeatSprint acts as processor. For our own website and
account administration we act as controller.

## What we collect

| Category | Examples | Purpose |
| :--- | :--- | :--- |
| Account | name, email, role, avatar | Authentication and collaboration |
| Work data | projects, tasks, sprints, comments, time entries | Delivering the service |
| Device data | device name, platform, public key fingerprint, last seen | Device binding and revocation |
| Monitoring data | screenshots (only while a timer runs), activity heartbeats | Disclosed work tracking |
| Audit data | logins, admin actions, screenshot views and deletions | Security and transparency |
| Billing | plan and invoice references (manual in MVP) | Contract administration |

We do not collect keystrokes, audio, camera, clipboard contents, browser history, private
messages or files.

## Monitoring rules

- Capture only while the timer is running, with a visible indicator.
- Screenshots are encrypted at ingest and visible to the user first.
- The user can delete a capture inside the configured privacy window; deletion destroys the image
  and any derived embeddings. Managers see a tombstone, never the image.
- Monitoring is tamper-evident, not tamper-proof: server-issued capture leases, signed receipts and
  audited deletion intents make skipped or deleted expected captures visible as gaps or tombstones.
- The workspace admin chooses the interval, privacy window and retention within product limits.

## Legal bases

Performance of a contract, legitimate interests in secure service operation, consent where
required for monitoring, and legal obligations. Employment-law consultation is the customer's
responsibility.

## Sharing

We share data with the sub-processors listed in \`subprocessors.md\`, with the customer's
authorised users, and with authorities where legally required. We do not sell personal data.

## Retention

Account and work data follow the contract and workspace settings. Time entries are retained for
the configured statutory period. Screenshot blobs follow the workspace retention setting and are
excluded from backups; tombstones are retained for audit. Audit logs are retained for one year
hot and longer where required.

## Your rights

Access, rectification, erasure, restriction, portability and objection. Workspace users should
contact their workspace admin first; we support the admin in fulfilling requests. You may complain
to your supervisory authority.

## Security

TLS in transit, encryption at rest for screenshots, tenant isolation, least-privilege permissions,
audit logging, dependency scanning and regular backups (excluding screenshot blobs).

## Contact

**privacy@neatsprint.com** - Data Protection Officer: **[name/contact]**`,
  },
  dpa: {
    slug: "dpa",
    title: "Data Processing Agreement",
    summary: "Processor obligations for business customers of the hosted service.",
    updated: "2026-11-24",
    markdown: `# Data Processing Agreement (DPA)

> **Draft - counsel review required before publication.** Last updated: 2026-11-24.

This DPA forms part of the agreement between the customer (controller) and NeatSprint (processor)
for the hosted service.

## 1. Scope and roles

NeatSprint processes personal data only to provide the service, on documented instructions, and
only for the duration of the agreement. The customer determines monitoring scope, retention and
user roles.

## 2. Categories of data and data subjects

- Data subjects: customer employees, contractors and invited users.
- Data: account details, work items, time entries, device metadata, screenshots and heartbeats
  where monitoring is enabled, audit logs.

## 3. Processor obligations

- Confidentiality, least privilege and personnel training.
- Technical and organisational measures described in \`docs/SECURITY.md\`.
- Assistance with data-subject requests, impact assessments and consultations.
- Breach notification without undue delay and within 24 hours of confirmation.
- Deletion or return of data at termination, subject to legal retention.

## 4. Sub-processors

The current list is in \`legal/subprocessors.md\`. The customer is notified of changes and may
object on reasonable grounds.

## 5. International transfers

Where data leaves the EEA/UK, transfers rely on an adequacy decision or Standard Contractual
Clauses plus supplementary measures. Screenshot encryption keys are held in the configured KMS
region.

## 6. Security incidents

NeatSprint contains the incident, preserves audit evidence, notifies the customer, and provides a
written post-incident report. The customer is responsible for regulator and data-subject
notification for its workspace.

## 7. Audit and deletion

Customers may request a security questionnaire or audit report annually. On termination,
screenshots and derived data are destroyed; work and audit data follow the agreed retention or are
returned in machine-readable form.

## 8. Liability and precedence

Liability follows the main agreement. If this DPA conflicts with the main agreement on data
protection, this DPA prevails.

Annexes: A (parties), B (processing details), C (technical and organisational measures).`,
  },
};

export function isLegalSlug(value: string): value is LegalSlug {
  return value === "terms" || value === "privacy" || value === "dpa";
}
