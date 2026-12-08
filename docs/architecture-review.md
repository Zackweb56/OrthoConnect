# OrthoConnect — Architecture and Codebase Review

**Review date:** 2026-12-08
**Review scope:** Local repository source, migrations, project documentation, Git tags/history, package configuration, and static lint output.
**Review type:** Read-only technical assessment. This document does not change application behavior.
**Product context:** Moroccan SaaS for independent speech-therapy practices, with a clinic workspace, family portal, activity library, and platform-owner console.
**Important boundary:** No production database, deployed environment, provider dashboards, real patient data, or hosting configuration was available. Security and operations findings are source-level risks to verify, not a production penetration test or legal opinion.

## 1. Executive assessment

OrthoConnect is a **modular monolith** built with Next.js 16 App Router, React 19, Prisma, and a MySQL-compatible TiDB Cloud adapter. It already contains meaningful product capabilities: tenant-scoped clinics and memberships, staff RBAC, patient and guardian records, appointments and sessions, assessments and reports, therapy plans, package billing, a static activity catalog, and a guardian portal. For a solo or small-team MVP, keeping these domains in one deployable application and one relational database is a reasonable choice.

The project is not ready to be treated as a production healthcare SaaS yet. The most important gaps are not a need for microservices; they are **authorization consistency, secure and durable document storage, operational controls, tests, and privacy governance**. A few paths have meaningful edge cases: clinic API permission checks can use the session's selected clinic role instead of the clinic in the URL, appointment overlap checks can race, login throttling is process-local, and uploaded documents are written to the application filesystem.

The code is not uniformly “spaghetti.” There are reusable route wrappers, validation helpers, domain services, and a coherent relational model. However, several UI modules have grown very large, route wrappers overlap, and some documentation no longer describes the implementation. Those are maintainability and correctness risks that should be addressed incrementally.

### Overall readiness

| Area | Assessment |
| --- | --- |
| MVP product coverage | Broad and credible for a clinic pilot, subject to workflow validation with practicing orthophonists. |
| Architecture fit | Appropriate modular-monolith foundation; service decomposition is premature. |
| Tenant and permission safety | Requires a focused authorization review and direct API isolation tests before real clinic data. |
| Healthcare data handling | Not production-ready until storage, auditability, retention, incident response, and CNDP obligations are resolved. |
| Reliability and operations | Suitable for controlled development/demo use; free-tier dependencies need monitoring and explicit limits. |
| Maintainability | Useful shared patterns exist, but large client components and duplicate/legacy paths raise change risk. |
| Automated quality gates | Weak: no project test script or visible CI workflow; lint currently fails. |
| Release traceability | Tags cover phase 7 steps 1–5; the working tree contains step 6/7 work not represented by those tags. |

## 2. Repository and release snapshot

The repository contains **212 source files**, **98 API route files**, and **139 App Router files** at review time. The current branch is `phase7-clinic-management`; `HEAD` is commit `fe77a83`, tagged `phase7-step-5-billing`.

The Git tags visible at review time are:

| Tag | Recorded scope |
| --- | --- |
| `phase7-step-1-patients-guardians` | Patients, guardians, medical profiles, documents, permissions, APIs, UI |
| `phase7-step-2-complete` | Appointments, sessions, waiting list, Pusher handshake |
| `phase7-step-3-complete` | Assessments, reference data, PDF reports |
| `phase7-step-4-therapy-plans` | Therapy plans, goals, revisions |
| `phase7-step-5-billing` | Packages, payments, billing engine, RBAC |

The local working tree also contains modified and untracked implementation files for activity-library work (step 6) and guardian authentication/portal work (step 7), including two migrations dated 2026-12-02 and 2026-12-07. These files are present in the assessed source, but **they are not committed or tagged in the current repository history**. Before calling phase 7 complete for release, commit/tag the intended state and ensure the migration, source, and seed changes are included. Do not assume the existing step 5 tag contains the current local implementation.

There are already many user changes in the working tree. This review did not stage, revert, or modify application files. Only this Markdown report was added.

## 3. Current architecture

### 3.1 System context

```mermaid
flowchart LR
  Owner[Platform Owner] -->|Browser UI| Next[Next.js App Router monolith]
  Staff[Clinic staff] -->|Browser UI and REST| Next
  Guardian[Parent or guardian] -->|Browser UI and REST| Next
  Next -->|Prisma TiDB Cloud adapter| TiDB[(TiDB Cloud / MySQL-compatible DB)]
  Next -->|publish clinic events| Pusher[Pusher Channels]
  Staff -->|subscribe to clinic channel| Pusher
  Next -->|local filesystem today| Disk[(Application disk)]
  Next -->|generate PDF| PDF[React PDF renderer]
```

The exact deployment topology is not checked into the repository. `.env.example` identifies a MySQL `DATABASE_URL`, NextAuth secret, owner seed credentials, and Pusher credentials. `src/lib/db/prisma.js` constructs Prisma with `@tidbcloud/prisma-adapter`; `src/lib/pusher.js` publishes server events; client components use `pusher-js`.

### 3.2 Application structure

| Area | Implementation location | Main responsibility |
| --- | --- | --- |
| App Router pages and layouts | `src/app/(auth)`, `(cabinet)`, `(family)`, `(platform)`, `(public)` | Separate public, professional, family, and platform-owner route trees. Parentheses are route groups and do not create URL segments. |
| Clinic APIs | `src/app/api/clinic/[clinicSlug]/**` | Clinic-scoped REST handlers for patients, appointments, clinical workflows, activities, billing, users, roles, and status events. |
| Guardian APIs | `src/app/api/guardian/**` | Guardian login/invitation and family dashboard, activity, billing, and timeline data. |
| Owner APIs | `src/app/api/owner/**` | Platform-level clinic, plan, subscription, and platform payment operations. |
| Reusable domain helpers | `src/lib/**` | Prisma access, route wrappers, permissions, validation, patient lookup, scheduling helpers, activity lookup, and Pusher publishing. |
| Subscription policy | `src/features/subscriptions/**` | Clinic access decisions and subscription/payment calculations. |
| Clinic workspaces | `src/components/cabinet/**` | Large interactive patient, appointment, assessment, billing, role, and therapy-plan UIs. |
| Guardian UI | `src/components/guardian/**` | Mobile-first family portal and activity player. |
| Shared shell/UI | `src/components/layouts/**`, `src/components/ui/**`, `src/components/shared/**` | Navigation shells, reusable primitives, forms, tables, loading states, and tooltips. |
| Database | `prisma/schema.prisma`, `prisma/migrations/**`, `prisma/seed.js` | MySQL schema, migration history, and seed data. |
| Static activity content | `src/lib/activities-library.json`, `public/assets/activities_library/**` | Version-controlled catalog and public media assets; assignments refer to activity keys. |

The current architecture is a **modular monolith** with a shared database and domain-oriented folders. That is a good MVP starting point. Keep the deployment simple until tenant isolation, transactions, storage, and monitoring are dependable. A future service boundary should be introduced only for a measured scaling, reliability, or team-ownership need.

### 3.3 Authentication and request flow

There are two distinct identity systems:

1. **Professional/platform-owner accounts:** `auth.js` uses NextAuth Credentials, bcrypt password verification, JWT sessions, and a database-backed session callback. `src/proxy.js` protects selected page paths and the owner prefix. Clinic layouts also load clinic/subscription context and permissions.
2. **Family accounts:** `src/lib/guardian-auth.js` signs a custom HS256 JWT and stores it in an HTTP-only, `SameSite=Lax` cookie (secure in production). Guardian API routes load the cookie, validate the JWT, then reload guardian, clinic, and patient records from the database. Rechecking database status on each request provides a way to disable accounts before the JWT expires.

The split is understandable because family accounts have different identity and access needs. The cost is two session implementations, two login policies, two rate-limit/security paths, and more test cases. Keep a clear shared policy for password rules, lockout, logout, session expiry, invitation expiry, and account recovery.

Clinic APIs use `clinicRoute`; owner APIs use `ownerRoute`; `cabinet-api.js` contains another `cabinetRoute` abstraction but is not imported by the current source tree. Guardian APIs use a third wrapper. The wrappers normalize errors and authorization, but policy differences between them need explicit tests and documentation.

## 4. Data model and relationships

The schema has 38 models grouped below. The relations use CUID-style string primary keys, Prisma-managed relations, and mapped snake_case table/column names. The datasource is MySQL; the runtime Prisma client uses the TiDB Cloud adapter.

### 4.1 Platform identity, tenants, and SaaS billing

```mermaid
erDiagram
  USER ||--o{ CLINIC_USER : membership
  CLINIC ||--o{ CLINIC_USER : has
  CLINIC ||--o{ ROLE : defines
  ROLE ||--o{ ROLE_PERMISSION : grants
  PERMISSION ||--o{ ROLE_PERMISSION : assigned
  CLINIC ||--o{ SUBSCRIPTION : subscribes
  PLAN ||--o{ SUBSCRIPTION : prices
  SUBSCRIPTION ||--o{ PAYMENT : billed_by
  CLINIC ||--o{ PAYMENT : tenant
```

- `User` is a global staff/platform identity. `ClinicUser` is a composite-key membership with a role **name string**, active flag, and timestamps.
- `Role`, `Permission`, and `RolePermission` provide system and clinic roles. `RolePermission` is a conventional composite-key join.
- `Plan`, `Subscription`, and `Payment` represent SaaS platform billing. This is separate from the clinic’s patient/package payments.
- `Clinic.isPlatformOwner`-related access is held on `User`; `Clinic` is the tenant anchor and includes timezone, optional JSON opening hours, activation, and soft-delete fields.

### 4.2 Patient, guardian, and clinical work

```mermaid
erDiagram
  CLINIC ||--o{ GUARDIAN : serves
  GUARDIAN ||--o{ PATIENT : responsible_for
  CLINIC ||--o{ PATIENT : owns
  PATIENT ||--o| PATIENT_MEDICAL_PROFILE : has
  PATIENT ||--o{ PATIENT_DOCUMENT : has
  PATIENT ||--o{ APPOINTMENT : scheduled_for
  PATIENT ||--o{ SESSION : receives
  APPOINTMENT o|--o{ SESSION : may_create
  SESSION ||--o{ SESSION_NOTE : records
  PATIENT ||--o{ ASSESSMENT : evaluated_in
  ASSESSMENT ||--o{ ASSESSMENT_SECTION : contains
  ASSESSMENT ||--o{ ASSESSMENT_TEST : contains
  ASSESSMENT ||--o{ ASSESSMENT_FINDING : records
  ASSESSMENT ||--o{ ASSESSMENT_DIAGNOSIS : records
  ASSESSMENT ||--o{ CLINICAL_DOCUMENT : may_generate
  CLINICAL_DOCUMENT ||--o{ CLINICAL_DOCUMENT_VERSION : versions
  PATIENT ||--o{ THERAPY_PLAN : treated_with
  THERAPY_PLAN ||--o{ THERAPY_GOAL : defines
  THERAPY_PLAN ||--o{ THERAPY_PLAN_REVISION : snapshots
  THERAPY_GOAL o|--o{ ACTIVITY_ASSIGNMENT : supports
  PATIENT ||--o{ ACTIVITY_ASSIGNMENT : receives
  ACTIVITY_ASSIGNMENT ||--o{ ACTIVITY_ATTEMPT : executed_as
  GUARDIAN ||--o| GUARDIAN_AUTH : portal_identity
  GUARDIAN_AUTH o|--o{ ACTIVITY_ATTEMPT : records
```

Clinical reference data is represented by `ClinicalDomain`, `ClinicalDifficulty`, and `ClinicalSkill`; records may be system/global (`clinicId = null`) or clinic-owned. Assessments separately store sessions, sections, tests, findings, diagnoses, and documents. Documents have version rows with JSON snapshots and optional PDF storage keys. Therapy plans have goals and revision snapshots. Activity assignments point to a `activityKey` in a checked-in JSON catalog rather than a database-owned activity-template row; attempts are persisted.

### 4.3 Clinic operations and patient billing

```mermaid
erDiagram
  CLINIC ||--o{ WAITING_PATIENT : queue
  PATIENT ||--o{ WAITING_PATIENT : waits
  APPOINTMENT o|--o| WAITING_PATIENT : check_in
  SESSION o|--o| WAITING_PATIENT : called_into
  CLINIC ||--o{ THERAPY_PACKAGE : offers
  PATIENT ||--o{ PATIENT_PACKAGE : purchases
  THERAPY_PACKAGE o|--o{ PATIENT_PACKAGE : template_for
  PATIENT_PACKAGE ||--o{ PACKAGE_TRANSACTION : ledger
  PATIENT_PACKAGE o|--o{ SESSION : can_cover
  PATIENT ||--o{ PATIENT_PAYMENT : pays
  PATIENT_PACKAGE o|--o{ PATIENT_PAYMENT : applies_to
```

`WaitingPatient` connects arrival to an appointment or session. Patient billing is separate from SaaS subscriptions: `TherapyPackage` is a clinic offer, `PatientPackage` is the patient-specific purchased agreement, `PackageTransaction` records session deltas, and `PatientPayment` records cash/card/transfer/check payments.

### 4.4 Data-model strengths and constraints

**Strengths**

- Clear separation between platform billing and clinic/patient billing.
- Explicit status enums for most clinical and scheduling workflows.
- Created/updated timestamps and soft-delete markers are present on many operational models.
- Clinical document and therapy-plan revisions preserve snapshots instead of only overwriting current state.
- Some important uniqueness and lookup indexes are present: patient code per clinic, role-permission pairs, membership pairs, active package lookups, appointment start times, and attempt history.

**Constraints to address or consciously accept**

- `Patient.guardianId` is required and each patient has one guardian. The product brief supports patients with multiple guardians and adult patients without a guardian account. Current relational shape cannot fully represent those cases. Consider `PatientGuardian` with relationship, legal authority, primary contact, consent scope, and effective dates; make the guardian link optional for adult/self-managed cases.
- A guardian is clinic-owned, and `GuardianAuth.guardianId` is unique. The model therefore represents one portal identity per guardian record, not a person who can use one account across multiple clinics. Phone is not unique on `GuardianAuth`, while phone login can return multiple candidate accounts. Decide whether portal identity is global or clinic-scoped and make the sign-in flow unambiguous.
- Many child rows carry both `clinicId` and a foreign key to another tenant-owned row, but their FKs generally validate each parent independently. The database does not itself guarantee that (for example) the patient and an appointment/document/plan/package have the same clinic. The API must enforce this everywhere; composite tenant-aware keys/FKs can add defense in depth where TiDB supports the design.
- `ClinicUser.role` is a string instead of a relation to `Role`. Missing, renamed, or duplicate system-role names can strand memberships or resolve the wrong permission set. A normalized role ID plus explicit global/system role scope is safer.
- `Role` uses `@@unique([clinicId, name])` with nullable `clinicId`; MySQL permits multiple `NULL` values in unique indexes. That does not enforce a single global system role with the same name.
- `Subscription.status` and several other lifecycle values are free-form strings, unlike clinical enums. Prefer validated enum/state transitions and constraints to reduce spelling and invalid-transition drift.
- `PatientPackage.sessionsConsumed` is a mutable aggregate alongside `PackageTransaction` rows. It can drift from the ledger if a transaction fails halfway or a future code path changes one but not the other. Ensure every purchase, consumption, correction, refund, and session completion uses one transaction and add a reconciliation query.
- There is no staff/provider foreign key on `Appointment` or `Session`. The current overlap rule is clinic-wide, and the data model cannot express a separate practitioner’s calendar or room/resource conflicts. Confirm that single-practitioner clinics are the only MVP target; otherwise add resource/provider scheduling explicitly.
- A family/guardian relation currently appears one-to-many, while the product requirements call for potentially several responsible adults per child. This affects consent, invite/reset, disclosure, and audit design; resolve before expanding portal access.

## 5. Technology, storage, and free-tier fit

### TiDB Cloud Starter / free quota

The current implementation uses the TiDB Cloud Prisma adapter, not a generic local MySQL driver. The live TiDB documentation currently describes free quota for eligible Starter instances as **5 GiB row storage, 5 GiB columnar storage, and 50 million request units per month**; if the free quota is exhausted, operations are throttled until reset or a spending limit is set. The free tier also has query-memory and throughput constraints. These are point-in-time limits; check the TiDB account dashboard and plan terms before budgeting. [TiDB Cloud Starter FAQ](https://docs.pingcap.com/tidbcloud/serverless-faqs/?plan=starter)

For an MVP with small clinics, that may be adequate, but clinical assessment JSON, document metadata, attempt histories, and audit records grow over time. Add usage alerts, RU attribution, index/query review, a defined export/backup process, and a tested restore before real clinical use. Confirm the selected TiDB region, backup retention, point-in-time recovery availability, TLS settings, and what happens when the quota is reached. Test the Prisma adapter’s behavior for interactive transactions, raw `SELECT ... FOR UPDATE`, connection reuse, and timeouts against the actual TiDB plan.

### Pusher Channels free plan

The current Pusher Channels pricing page lists the free Sandbox tier at **200,000 messages/day and 100 concurrent connections**. Pusher counts a publish plus each delivery to a subscriber as separate messages, so broad clinic broadcasts consume quota proportional to the number of connected staff. The limits may change; verify them in the Pusher dashboard before launch. [Pusher Channels pricing](https://pusher.com/channels/pricing/) and [Pusher quota definitions](https://pusher.com/legal/quotas/)

The implementation publishes small clinic-wide status events, which is a sensible narrow use. However, the professional shell creates a Pusher connection and the appointments page also creates one; on that page a staff session can use two sockets. The channel names are public (`clinic-${clinicId}`) and use ordinary `subscribe`, not private-channel authorization. Current event payloads are empty, limiting present data exposure, but channel IDs are not an authorization boundary. Move to authorized private channels before broadcasting non-empty or patient-related events, and reuse one client connection per app session. Add a non-Pusher fallback so appointments and sessions remain usable when realtime is unavailable.

### Files and PDFs

Patient uploads are written to `process.cwd()/storage/patients` using Node filesystem APIs, while only metadata and a `storageKey` are persisted in TiDB. That is not durable shared storage in common serverless deployments, is not shared across instances, and is not backed up with the database. The current API exposes upload/list/update/delete behavior, but the reviewed patient UI lists metadata and no authenticated file-download/stream route was found. This storage path should be treated as a prototype implementation until replaced with private object storage, signed/authorized download, malware/content checks, size limits, retention, and backup policy. Do not rely on a local folder for actual patient records.

Clinical PDFs are generated with `@react-pdf/renderer`; versions persist JSON snapshots and an optional PDF key. Confirm that finalized documents are immutable, that regenerated output is tied to a version, and that PDF generation does not disclose private assessment fields to the family portal.

## 6. Quality scorecard

Scale: **1 = major gaps**, **3 = workable MVP foundation**, **5 = production-grade evidence**. Scores reflect repository evidence only.

| Quality attribute | Score | Evidence and reason |
| --- | ---: | --- |
| Modularity / architecture fit | 3 | Domain folders and a single modular monolith are appropriate; route wrappers and stateful UI boundaries are inconsistent. |
| Tenant isolation | 2 | Most handlers scope queries by clinic, but clinic authorization wrappers do not consistently bind permission evaluation to the URL tenant; tenant consistency is not always enforced by relational constraints. |
| Authentication / authorization | 2 | Staff and guardian sessions exist, cookies are reasonably scoped, and server checks are present; rate limiting, clinic-role evaluation, session policy, and cross-route consistency need work. |
| Data protection / privacy | 1 | Health-related records are handled, but local file storage, no evident audit-log model, and unresolved hosting/data-transfer governance are blockers for real records. |
| Correctness / concurrency | 2 | Transactions and row locks exist in some workflows; appointment overlap and several cross-row invariants remain vulnerable to concurrent or partial operations. |
| Availability / resilience | 2 | Core app is one runtime and depends on TiDB/Pusher; no visible retry/outbox, provider fallback, backup/restore runbook, or recovery targets. |
| Performance / scalability | 3 | Pagination and indexes exist in several areas; large components, broad `include`s, repeated session DB lookups, and free-tier RU/connection quotas need measurements. |
| Maintainability | 2 | Shared schemas/services are present, but `patient-detail.js` (3,813 lines), `appointments.js` (3,168), and other large UI modules concentrate many workflows. |
| Testability / quality gates | 1 | No test script or test suite is visible; `npm run lint` currently fails with 7 errors and 6 warnings. |
| Observability / supportability | 1 | Errors are mostly console logged and no structured logs, metrics, tracing, alerting, tenant audit trail, or incident runbook are visible. |
| Cost awareness | 3 | TiDB and Pusher free tiers fit a small pilot, but no quotas/alerts are encoded and usage thresholds can silently throttle or cap the product. |
| Localization / accessibility | 2 | French is primary and Arabic font/RTL readiness exists; this is not full localization and requires testing on Moroccan Arabic/French devices and layouts. |

## 7. Prioritized findings

Effort: **S** = hours, **M** = several days, **L** = multi-week or cross-functional. Priority reflects risk if the app begins storing real patient records.

| ID | Finding | Severity | Why it matters | Recommended action | Effort |
| --- | --- | --- | --- | --- | --- |
| F1 | Permission check can evaluate the session’s selected clinic instead of the clinic in the API URL. | **High** | `clinicRoute` looks up membership for `clinicSlug`, then calls `hasPermission(session, ...)`; `hasPermission` resolves role using `session.user.clinicId`. For a user belonging to multiple clinics with different roles, a permission granted in the selected clinic can authorize a handler in another clinic where the user has membership but lacks that permission. Page-layout redirects do not protect direct API calls. | Pass the validated target clinic/membership into permission resolution; evaluate the role for that exact clinic. Add cross-clinic API tests with different roles and direct requests. | M |
| F2 | Cabinet API availability policy can differ from workspace policy. | **High** | Workspace layout checks clinic activation and subscription access. API wrappers check membership and active clinic but do not call the subscription access policy. Users may continue direct API reads/writes when the UI has blocked an expired subscription. | Define which APIs are allowed during payment suspension, apply the policy at the API boundary, and test each route class directly. Keep account/payment recovery endpoints intentionally available. | M |
| F3 | Patient document files live on local application disk. | **High** | Serverless/ephemeral instances can lose files or make them unavailable across instances; backups of TiDB do not include these files. The reviewed UI/API does not expose a matching authorized download flow. | Use private object storage with tenant/patient ownership checks, signed short-lived downloads, MIME/content verification, virus scanning where feasible, lifecycle retention, backups, and tested restore. | M–L |
| F4 | Healthcare data privacy, audit, and retention controls are not demonstrated. | **High** | Medical histories, assessments, diagnoses/findings, therapy plans, notes, and child data are stored. There is no evident append-only audit model for reads/exports and sensitive mutations, nor a documented retention/deletion/incident process. | Define data inventory, legal roles, consent and visibility rules, retention/export/delete policy, encryption/backups, access audit events, and breach response. Confirm CNDP filings/authorizations and cross-border transfers before production. | L |
| F5 | Guardian login throttling is in-memory and process-local. | **High** | `enforceRateLimit` stores counters in a `Map` on `globalThis`; limits reset on deploy/restart and are not shared across serverless instances. The source trusts `x-forwarded-for` for the key, which must be validated against the deployment proxy. This weakens brute-force protection. | Use a shared rate limiter (managed Redis/KV or gateway/WAF), trusted proxy IP handling, progressive delays/lockouts, and monitoring; apply a defined policy to staff login too. | M |
| F6 | Phone-based guardian login can be ambiguous and has a bounded formatting fallback. | **High** | `GuardianAuth.phone` has no uniqueness constraint. Login may find several accounts with a phone, and a normalization fallback scans only the first 250 active records. Duplicate numbers across clinics can resolve to the wrong family account, and later records with formatting mismatch may not be found. | Normalize phone to E.164 at write time, decide global-vs-clinic identity, make login selection unambiguous, and remove the capped scan in favor of indexed lookup. Add multi-clinic identity tests. | M |
| F7 | Appointment overlap check is subject to race conditions and is clinic-wide. | **High** | `rejectOverlap` performs a read before a separate create/update; two concurrent requests can both pass. It also considers every appointment in the clinic because the model has no practitioner/resource dimension. | Make the overlap decision and write concurrency-safe (locking/transaction strategy supported by TiDB or a reservation design); add concurrency tests. Model practitioner/room resources if clinics need parallel calendars. | M–L |
| F8 | Application and docs are out of sync; phase 7 steps 6/7 are not committed/tagged. | **High** | README still labels the product “MVP en phase de cadrage”; `docs/multi-tenancy-cabinet-users.md` says patients/guardians and family auth do not exist, which is no longer true. Git tags end at step 5 while step 6/7 source and migrations are uncommitted. | Refresh the canonical status docs after the final phase 7 commit; commit and tag step 6/7 as intended. Add a release checklist that compares schema, migration, seed, code, and tag. | S–M |
| F9 | There is no visible automated test suite or CI workflow; current lint fails. | **High** | No `test` script or repository test files are present outside dependencies; no CI config appeared in the inspected tree. `npm run lint` returned **7 errors and 6 warnings**. Errors include state updates inside effects, an unescaped apostrophe, and impure `Date.now()` use in PDF render; warnings include raw `<img>`, a missing effect dependency, and `window.location` navigation. | Fix lint failures, add CI for lint/schema validation/build, then add integration tests for auth/RBAC/tenant isolation, family privacy, scheduling/package concurrency, migrations, and essential user journeys. | M–L |
| F10 | Large client components concentrate unrelated workflows. | **Medium** | `patient-detail.js` is 3,813 lines and `appointments.js` is 3,168 lines; assessment, therapy, billing, and activity components are also large. This increases regression risk and makes role-based data boundaries harder to reason about. | Split by workflow and domain sections (profile, medical record, documents, sessions, assessments; calendar, session details, waiting list), extract hooks/API clients, and keep view components focused. Refactor behind tests rather than doing a broad rewrite. | L, incremental |
| F11 | Duplicate API abstractions and legacy routes create ambiguity. | **Medium** | `src/lib/cabinet-api.js` exports a cabinet route wrapper but has no source imports; the active route tree uses `clinicRoute`. The static `/home` family page/layout is a placeholder separate from the authenticated `/guardian/**` portal. | Decide whether these are compatibility surfaces. Redirect/remove stale routes and unused helpers only after confirming no external links/imports; document one canonical route wrapper per auth domain. | S |
| F12 | Pusher uses public channels and creates duplicate client connections on appointments. | **Medium** | Clinic events use `clinic-${clinicId}` with ordinary subscriptions. ProShell and appointments each instantiate Pusher, potentially using two connections for one user on the calendar page. Quota counts delivered messages per recipient and free connections are limited. | Authorize private channels, keep payloads non-sensitive, centralize one client connection/event subscription per session, handle reconnect/failure, and alert on usage/quota. | M |
| F13 | Patient, guardian, and related child records can be inconsistent across tenants at DB level. | **Medium** | Several models have independent clinic and parent foreign keys, so the database does not ensure those referenced records share the same clinic. API validation is the only guard for many cross-row tenant relationships. | Add composite tenant-aware unique/FK constraints where supported; centralize ownership validation and add fuzzed cross-tenant ID tests for every nested resource. | M–L |
| F14 | Package balance is represented both as a ledger and a mutable counter. | **Medium** | `PackageTransaction` is an audit-like delta stream while `PatientPackage.sessionsConsumed` is also mutable; divergence can produce incorrect remaining sessions and billing. | Ensure balance changes occur with the ledger in one transaction, add idempotency keys for session consumption/payment, and create a reconciliation report. | M |
| F15 | No production object-storage, backup, quota, and restore runbooks are checked in. | **Medium** | Local `.env.example` and provider libraries show integrations, but deployment location, DB region, backups, alerts, Pusher quota alerts, restore steps, and recovery objectives are not documented. | Add a deployment/runbook document with environments, secret rotation, DB backup/restore, storage recovery, migration order, quota alerts, and incident contacts. Test restore before pilot. | M |
| F16 | Appointment/session model does not assign a therapist or resource. | **Medium** | A clinic-wide one-session rule and clinic-wide conflict check are appropriate only if one practitioner/resource can operate at a time. Product requirements mention multiple professionals and scheduling conflicts. | Confirm target workflow with pilot clinics; if multiple professionals are supported, add `providerId`/resource, availability, and conflict rules before calendar data becomes operationally relied upon. | M–L |
| F17 | Activity content is static JSON and public media. | **Low–Medium** | This is simple, fast, and suitable for an MVP catalogue, but content changes require a code deploy and assignments reference keys that can disappear/rename. Public media URLs are not access-controlled. | Keep static content for MVP, add a catalog version and stable keys, snapshot key display/instructions to assignments where needed, and plan editorial/version management only when non-developer updates become a real need. | M later |
| F18 | French/Arabic support is preparation rather than completed localization. | **Medium** | Root layout is French/LTR and Arabic font/RTL classes exist, but there is no evident message catalog or locale routing. Moroccan practices may need Arabic UI, Arabic/French content, and mixed-direction names/phone/address display. | Treat localization as a product phase: select supported locales, centralize strings/date/number/currency formatting, test mixed RTL/LTR and accessibility with native speakers. | L |

## 8. Code organization and “unused” candidates

### Good patterns already present

- Zod schemas validate most API payloads and unknown fields are often rejected with `.strict()`.
- `clinicRoute`, `ownerRoute`, and `guardianRoute` centralize auth and error translation (with the policy consistency gap noted above).
- Domain helpers such as patient lookup, appointment overlap, subscription policy, clinical reference validation, and therapy-plan snapshotting keep some business rules out of React components.
- Many list endpoints paginate and use explicit sorting/filter validation.
- Important multi-row flows use Prisma transactions and clinic-row locks in some places.
- The family portal has its own API projection and patient resolution rather than sharing every professional record response.

### Maintainability concerns

- UI components often own data fetching, validation presentation, modal state, form state, mutations, and business workflow in one file. The 3,813-line patient-detail and 3,168-line appointments files are the highest-value extraction candidates.
- API route code varies in formatting and abstraction. Prefer a consistent response/error contract and explicit query `select` projections to limit accidental exposure and payload size.
- Some route wrappers duplicate catch branches; `cabinet-api.js` contains duplicate `P2002` handling and appears unused. Remove only after confirming imports and historical compatibility.
- `new Date()` and environment-local date arithmetic appear in scheduling-related code. Use the clinic’s configured timezone deliberately; server-local dates and UTC storage can otherwise shift day/week ranges for Morocco or future regional deployment.
- `AssessmentReportPdf.jsx` calls `Date.now()` as a render fallback, which violates React render purity and is currently a lint error. Require a generated timestamp in the input or set it before rendering.
- Some UI uses raw `<img>` for local catalogue media. This is not a correctness blocker for a small catalogue but should be optimized intentionally, especially for mobile bandwidth.

### Potentially stale/unused files (verify before removing)

| Candidate | Evidence | Recommendation |
| --- | --- | --- |
| `src/lib/cabinet-api.js` | No imports found in the current source tree; active APIs use `clinicRoute`. It also contains duplicate `P2002` handling. | Confirm no planned route migration or external import, then remove or document the intended use. |
| `/home` family route and `FamilyShell` | `src/app/(family)/home/page.js` is placeholder content; active family functionality is `/guardian/**`. | Decide whether `/home` is an intentional public demo/legacy route. Otherwise redirect it to login/guardian dashboard or retire it. |
| `public/images/logo.svg` | No source reference found by search; current UI uses `/assets/images/brand_logo.png` and other logos. | Check manual/static links and deployment usage, then remove if genuinely unused. |
| `scripts/test-db.js` | Ad hoc DB count/plan script; not exposed in `package.json` scripts and not a test suite. | Rename/document as a local smoke tool or replace with safe automated test commands; avoid accidentally running against production. |
| Root workflow documents | `README.md`, `step_2_workflow.md`, `clinic-management-dashboard-instructions.md`, and older multi-tenancy notes contain planning-era instructions. | Mark each as specification/history, update status, and link to one canonical product/architecture source. |

No file was deleted as part of this audit. Lack of references is not sufficient proof that an asset or route has no external use.

## 9. Security, privacy, and tenant boundary review

### Current safeguards visible in source

- Professional credential auth hashes passwords with bcrypt at account creation; the validation helper requires a 12-character mixed password for creation/change paths.
- Family session cookies are HTTP-only, use `SameSite=Lax`, and set `Secure` in production. JWT signatures use HMAC SHA-256 and timing-safe comparison.
- Guardian requests are marked no-store, check same-origin metadata for mutating methods when headers are present, and load account/clinic status from the DB.
- Clinic patient and nested-resource handlers commonly scope records by both IDs and the active clinic ID.
- Family-facing session notes/documents have explicit visibility flags and guardian APIs project selected data.

### Gaps that need verification before production

- Fix F1 and add direct API cross-tenant tests; hiding pages in middleware/layout is not an API authorization boundary.
- Apply a documented subscription/suspension policy inside APIs, not only the server-rendered workspace.
- Use a shared, trusted rate-limit service for both authentication systems and confirm proxy header behavior on the final host.
- Review the guardian same-origin strategy under real browser/proxy conditions, including absent `Origin`, `Host` rewriting, and cookie behavior. SameSite is useful defense-in-depth, not a complete policy for every client.
- Add audit events for staff access to and mutation/export of clinical records, guardian login/invitation, visibility changes, document downloads, role changes, and owner suspension/payment operations. Keep audit records append-only and tenant-aware.
- Establish encryption, backup, and restore behavior for both database and files. Confirm geographic processing and subprocessors.
- Define consent and legal authority for one or more guardians, especially for children and adult patients. Keep guardian-visible data explicit and default-deny.
- Add account recovery, invitation resend/revoke, password changes, and clear account disabling policies. Invitation creation currently returns the invite URL in the API response; no email/SMS provider integration appears in `.env.example`.
- Ensure error logging cannot leak tokens, credentials, request bodies, patient names, or clinical content when adding observability.

### Morocco privacy/compliance checkpoint

The official CNDP material describes Law 09-08 requirements for personal-data processing. Its published guidance identifies health data as sensitive and describes prior authorization/notification paths, while the law includes a specific health-care treatment context subject to professional confidentiality. The law also addresses transfers of personal data to foreign countries; CNDP guidance says foreign hosting/transfers require review and appropriate prior procedure. TiDB Cloud, Pusher, and any future file-storage or email provider may process data outside Morocco depending on selected regions. Confirm the controller/processor roles, applicable CNDP declaration/authorization, data-transfer paperwork, consent notices, and hosting region with qualified Moroccan privacy counsel/CNDP before onboarding real patients. This is a product launch gate, not a conclusion that the present setup is compliant or non-compliant. [CNDP Law 09-08, Articles 21–22](https://www.cndp.ma/wp-content/uploads/2023/11/Loi-09-08-Fr.pdf#page=14), [CNDP Law 09-08, Articles 43–44](https://www.cndp.ma/wp-content/uploads/2023/11/Loi-09-08-Fr.pdf#page=23), [CNDP overview of foreign transfers](https://www.cndp.ma/transfert-de-donnees-a-letranger/)

## 10. Reliability, performance, and operations

### Main failure modes

| Dependency/path | Likely failure | User impact | Baseline response to build |
| --- | --- | --- | --- |
| TiDB quota/availability | RU/storage quota, query throttling, network or provider incident | Slower or unavailable clinic and family workflows | Alert on RU/storage, test pagination/query plans, design read/write error states, backups and restore. |
| Pusher quota/availability | Free connection/message cap, reconnect or delivery failure | Realtime waiting-room status or alert is delayed | Keep persisted state authoritative; poll/refetch as fallback; centralize sockets; quota alert. |
| Local file storage | Instance restart/deploy/scale-out removes or isolates uploaded records | Clinical documents unavailable or lost | Move to durable private object store and backup the objects plus DB metadata. |
| Next.js serverless runtime | Cold starts, per-instance memory limits, execution timeout | Slow uploads/PDFs and bursty API behavior | Measure PDF and upload paths, stream large payloads where possible, cap work and make async when needed. |
| Manual deployments/migrations | Schema and app version mismatch | Failed pages or data writes during release | Document migration order, backup-before-migrate, expand/contract schema changes, and rollback procedure. |

### Observability baseline

The source mainly uses `console.error`/`console.warn`; no logging, metrics, tracing, or alerting provider was found. Before a pilot, capture request ID, tenant ID, actor ID, route, outcome, latency, DB error code, and provider event outcome without logging clinical payloads. Track login failures, authorization denials, appointment conflicts, failed package-ledger mutations, Pusher quotas, DB RU/storage, upload failures, PDF failures, and 5xx rates. Add dashboards and an on-call/contact/runbook appropriate to a small SaaS operator.

### Performance and TiDB use

- Preserve the current paginated-query pattern and review every endpoint that includes nested patient/guardian/assessment graphs. Use `select` projections and pagination for growing histories.
- Measure real query RU consumption with representative clinic data and TiDB `EXPLAIN ANALYZE`; verify indexes match tenant/date/status filters.
- Avoid fetching an entire clinic’s patient list to generate the next patient code. `nextPatientCode` scans all matching codes; replace with a database-safe sequence/counter or another concurrency-safe scheme if clinic volume grows.
- Session callback currently performs profile and membership reads; route wrappers can also recheck membership/permissions on each request. This is correct as a security posture but should be measured and consolidated only if query cost warrants.
- Keep activities static until content operations are a bottleneck. At that point, use versioned DB content or a content-management workflow while retaining stable assignment snapshots.

## 11. Verification performed

- Inspected repository file structure, source modules, `package.json`, Next config, Prisma schema/migrations, auth/route helpers, selected API and UI workflows, activity assets, `.env.example`, docs, Git status, branch/tags, and commit history.
- Read the installed Next.js 16 Cache Components and Image documentation relevant to this application configuration.
- Ran `npm run lint` against the current working tree. Result: **7 errors and 6 warnings**. The errors include:
  - state updates directly within effects in `appointments.js`, `clinic-details.js`, `clinics.js`, `payments.js`, and `plans.js`;
  - an unescaped apostrophe in `clinic-details.js`;
  - `Date.now()` used as a render-time fallback in `AssessmentReportPdf.jsx`.
  Warnings include raw `<img>` use in the activity library and guardian activity view, a missing effect dependency in `assessment-workspace.js`, and full-page `window.location` navigation in patient/guardian flows.
- Ran `git diff --check`; no whitespace errors were reported for the reviewed changes at the time of the check.
- Did **not** run tests (there is no project test script), build, database migrations, or live provider checks. No files other than this report were intentionally edited during the review.

## 12. Recommended roadmap

### P0 — Before real patient data / first external pilot

1. Fix clinic-scoped permission evaluation (F1) and add direct API tenant-isolation tests for every resource family.
2. Decide and enforce API behavior for suspended/expired clinics (F2).
3. Replace local document disk storage and define authenticated download, privacy flags, backup, restore, and retention (F3).
4. Complete a Moroccan privacy/CNDP and cross-border provider review; write consent, access, retention, and incident policies (F4).
5. Replace process-local authentication rate limits and settle guardian phone/account identity (F5–F6).
6. Commit/tag phase 7 steps 6–7 and refresh outdated implementation docs (F8).
7. Make lint a required gate and add automated tests for auth, tenant boundaries, and patient-data visibility (F9).

### P1 — Before relying on scheduling, billing, or realtime at multiple clinics

1. Make appointment conflict detection concurrency-safe; clarify practitioner/resource assignment (F7, F16).
2. Make package ledger/counter updates idempotent and reconcilable (F14).
3. Authorize Pusher channels, centralize client connections, and build quota alerts/fallback (F12).
4. Add audit history, observability, backup/restore procedures, migration release steps, and provider limits to an operations runbook (F4, F15).
5. Add end-to-end smoke coverage for the clinic, guardian, and owner journeys.

### P2 — Maintainability and product expansion

1. Split patient/appointment screens into workflow modules and extract data hooks gradually (F10).
2. Decide whether `/home`, `cabinet-api.js`, and unreferenced static assets are intentional; remove only after confirming usage (F11).
3. Normalize activity content versioning and add a clinic-facing editing workflow only when product operations need it (F17).
4. Plan a complete French/Arabic localization and RTL effort with native-language review (F18).
5. Revisit provider/room scheduling, multi-guardian consent, and adult self-access as pilot clinics validate the workflows.

## 13. Architecture recommendation

Keep the product as one deployable Next.js modular monolith with one TiDB relational database for the near term. Organize changes around stable domain boundaries (identity/access, clinics, patients/guardians, scheduling, clinical record, activities, billing, platform operations). Keep Pusher as an optional transport for non-sensitive events; persist the source-of-truth state in TiDB. Store files in a dedicated private object store rather than on app disk. Add shared audit/observability, test and migration gates, and tenant-aware authorization before considering additional services.

The next architecture milestone should be a **safe pilot baseline**, not microservices: documented data flows, correct per-tenant permissions, durable file lifecycle, recoverable backups, representative automated tests, and checked CNDP/provider-region decisions.
