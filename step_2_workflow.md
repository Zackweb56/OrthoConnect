# Step 2 workflow and architecture review

**Review date:** 2026-11-23  
**Scope:** Current worktree, including tracked modifications, deleted files, and untracked additions. This is an analysis of the code as it exists locally; it does not assume migrations have been deployed or that Pusher has been configured in the target environment.

## Executive assessment

Step 2 has a coherent product direction: appointment scheduling, arrival/check-in, a clinic waiting list, live session tracking, session notes, and a “practitioner ready” signal are connected through clinic-scoped API routes and persisted Prisma models. The UI also brings the daily workflow together in a single agenda rather than scattering it across incomplete screens.

The foundation is promising, but I would **not treat the workflow as fully ready for the next implementation step yet**. Several data and authorization boundaries do not currently agree:

1. Clinic API authorization checks membership against the URL clinic, but permission resolution reads the session’s default clinic.
2. The dedicated `session_notes.view` grant is not enforced by the session-detail API response.
3. API routes do not apply the subscription entitlement check that protects the workspace pages.
4. An appointment is marked `COMPLETED` as soon as its waiting-list entry is called, although the session has only just started.
5. Cancelling an appointment-linked waiting-list entry leaves the appointment in `CHECKED_IN`.
6. The new migration that removes `responsable` memberships assigns those memberships an empty role instead of an explicit replacement.

There is also a serious **pre-existing configuration concern** outside the uncommitted diff: the tracked `.env.example` contains values that look like actual credentials rather than placeholders. Treat them as exposed, rotate them, and replace the file contents with safe examples. No credential values are reproduced in this report.

**Recommendation:** resolve the high-priority policy and lifecycle questions below, then add focused tests around the transitions and authorization. The current build is successful, but lint is not clean.

## 1. What is changing in the worktree

The uncommitted work is a coordinated feature and route migration, not only appointment UI:

- Adds the Step 2 Prisma models and migrations for appointments, sessions, session notes, waiting-list entries, and practitioner readiness.
- Adds a clinic-scoped API tree under `src/app/api/clinic/[clinicSlug]/`.
- Deletes the old clinic APIs under `src/app/api/cabinet/`.
- Updates settings, patient, user/role, and shell components to call the clinic-slug API routes.
- Adds an appointment agenda page and components for appointment, waiting-list, and session operations.
- Adds Pusher server/client dependencies, server broadcasting, and a notification sound.
- Updates UI primitives and global styles used by the new workflow.

The new files are untracked at the time of this review, while the old API files show as deleted. A normal tracked-file diff does not include the contents of those additions. When staging this work, stage the new routes, components, helpers, migrations, and asset together with the old-route deletions; staging only tracked modifications/deletions would leave the route migration incomplete.

## 2. Source structure and naming

```text
src/
  app/
    (auth)/                         login and family-login route group
    (cabinet)/
      [clinicSlug]/
        (workspace)/                clinic staff workspace routes
          appointments/
          dashboard/
          patients/
          settings/
          users/
        billing/suspended/
    (family)/                       family-facing pages
    (platform)/owner/               platform-owner pages
    api/
      clinic/[clinicSlug]/          clinic-scoped APIs
      owner/                        platform-owner APIs
  components/
    cabinet/                        clinic staff UI and workflows
    layouts/                        auth, family, and professional shells
    owner/                          platform-owner UI
    shared/                         cross-feature UI helpers
    ui/                             reusable primitives
  config/                            navigation, icons, and themes
  features/subscriptions/            subscription entitlement/access logic
  lib/                               database, auth helpers, validation, APIs
  styles/
prisma/
  schema.prisma
  migrations/
  seed.js
public/assets/sounds/
```

### Step 2-specific file map

```text
src/app/(cabinet)/[clinicSlug]/(workspace)/
  appointments/page.js          permission gate and agenda bootstrap
  patients/[patientId]/page.js  patient-detail permission map
  settings/page.js              passes clinic slug into settings clients
  users/page.js                 passes clinic slug into user/role client
  layout.js                     tenant/subscription gate and ProShell

src/app/api/clinic/[clinicSlug]/
  account/profile/              account settings
  appointments/route.js         GET list, POST create
  appointments/[appointmentId]/route.js
                                GET detail, PATCH update
  appointments/[appointmentId]/{cancel,check-in,no-show}/route.js
  guardians/                    guardian-related patient support
  patients/                     patient CRUD, guardian, medical profile, documents
  roles/                        clinic role management
  sessions/route.js             GET list, POST walk-in session
  sessions/[sessionId]/route.js GET detail, PATCH update
  sessions/[sessionId]/complete/route.js
  sessions/[sessionId]/notes/   GET/POST notes
  sessions/[sessionId]/notes/[noteId]/route.js
                                PATCH/DELETE note
  settings/profile/             clinic profile settings
  status/                       readiness state, practitioner ping, ready signal
  users/                        clinic member management
  waiting-list/route.js         GET queue, POST entry
  waiting-list/[entryId]/       DELETE soft-delete
  waiting-list/[entryId]/{call,cancel}/route.js

src/components/cabinet/
  appointments.js               clinic agenda, queue, appointment/session dialogs
  patient-appointments.js        patient appointment and session tabs
  patient-create-fields.jsx     reusable patient/guardian forms
  patient-detail.js              patient record and tabs (modified)
  patients.js                    patient list (modified for clinic API)
  users-roles.js                 role/member screen (modified for clinic API)
  account-settings.js            account profile screen (modified for clinic API)
  clinic-settings.js             clinic profile screen (modified for clinic API)
src/components/shared/patient-links.js
src/components/layouts/pro-shell.js     live events, practitioner ping, audio
src/lib/
  appointment-api.js             appointment schemas and overlap helper
  clinic-route.js                 auth, tenant resolution, permission/error wrapper
  pusher.js                       server broadcaster
  session-api.js                  active-session invariant
  patient-api.js                  patient schemas/lookup/code generation
prisma/
  schema.prisma                   appointment/session/waiting models and relations
  migrations/                     tables, permissions, queue links, readiness
  seed.js                         permission catalog and admin role grants
public/assets/sounds/             readiness notification sound
```

The old `/api/cabinet/...` handlers are removed in this worktree and their clinic operations are represented under `/api/clinic/[clinicSlug]/...`; callers in the modified settings, patient, and role components now build URLs from the current `clinicSlug`. This is a sensible tenancy-oriented API shape, provided every new and moved route is staged and deployed as one change.

Other related changes extract reusable patient/guardian form fields, add patient and guardian deep links, pass clinic-specific permission data into the new tabs, add French labels for the new role permissions, and add a reusable tooltip plus `success`/`info` button styles. The UI migration is therefore broader than the appointments page, but those pieces fit the existing `cabinet`, `shared`, and `ui` component groupings.

### Why “cabinet” and “clinic” both appear

These names are currently serving different layers:

- `(cabinet)` is a **Next.js route group**. Parentheses mean it does not appear in the browser URL. `[clinicSlug]` is the actual clinic identifier in URLs such as `/{clinicSlug}/appointments`.
- `components/cabinet` is the frontend feature namespace for clinic-staff screens.
- `Clinic` is the Prisma/domain model, and `/api/clinic/{clinicSlug}/...` makes the tenant boundary explicit in API URLs.
- `/owner/clinics` is the platform-owner area for managing clinic accounts and subscriptions.

This is not itself a routing conflict: route groups are organizational, and the API route is distinct from the workspace page route. It is, however, a terminology mismatch that can become confusing as more features are added. Keep the current distinction if “cabinet” is the staff-facing product term, but document it and avoid introducing parallel `clinic`, `cabinet`, and `practice` feature folders for the same concept.

## 3. Current workflow

### Access and page rendering

1. The workspace layout authenticates the user, resolves the requested clinic, checks clinic membership, and checks subscription access through `src/features/subscriptions/access.js`.
2. The session contains a single default `clinicId` (currently selected from the user’s earliest active membership in `auth.js`). The workspace layout redirects when the URL slug does not match that session clinic.
3. The appointments page checks `appointments.view`, loads the clinic readiness timestamp, and passes a permission map into the client UI.
4. The agenda requests appointments, sessions, currently active sessions, and (when permitted) waiting-list entries. It refreshes periodically and subscribes to clinic Pusher events.

### Appointment lifecycle

The intended path represented by the current UI and data model is:

```text
SCHEDULED / CONFIRMED
        |
        | check-in
        v
CHECKED_IN + WaitingPatient(WAITING)
        |
        | call next
        v
WaitingPatient(CALLED) + Session(IN_PROGRESS)
        |
        | complete session
        v
WaitingPatient(DONE) + Session(COMPLETED) + Appointment(COMPLETED)
```

- Creating an appointment validates the patient belongs to the clinic, calculates `endAt` from start and duration, checks for an overlapping appointment, and records the creating user.
- Appointment edits support the time, duration, type, notes, and a limited `SCHEDULED`/`CONFIRMED` status toggle.
- Check-in runs in a transaction with a clinic lock, changes the appointment to `CHECKED_IN`, and creates the waiting-list entry.
- Cancellation and no-show have dedicated endpoints. Marking a checked-in appointment as no-show also cancels its active waiting-list entry.

### Waiting room and sessions

- Staff can add an existing patient or quickly create a patient and guardian before adding them to the waiting list.
- The list is ordered by arrival time; the UI warns before calling someone out of order.
- Calling an entry checks that no clinic session is already `IN_PROGRESS`, creates a session, links it to the waiting entry and (if present) appointment, and broadcasts `session_started`.
- Completing a session records end time and rounded duration, completes the linked appointment, marks the waiting entry `DONE`, clears practitioner readiness, and broadcasts `session_completed`.
- Sessions support summary notes and separate session-note records. Session-note records carry author, soft-delete, and `visibleToGuardian` fields.

### Practitioner status notifications

- A clinic admin can call the practitioner; the shell receives `specialist_ping` and displays a modal.
- A clinic admin can mark the practitioner ready; readiness is stored as `Clinic.specialistReadyAt` and a `specialist_ready` event plays a sound in the professional shell.
- The agenda uses readiness to enable the next-patient action for non-admin staff.

### Data model

The new schema introduces:

- `Appointment`: scheduled time range, duration, status/type/source, cancellation metadata, creator, and clinic/patient relationships.
- `Session`: actual treatment interval, optional appointment, kind/status/billable flag, summary, and clinic/patient relationships.
- `SessionNote`: authored, soft-deletable content with an optional guardian-visibility flag.
- `WaitingPatient`: arrival, queue status, optional session and optional appointment links.
- `Clinic.specialistReadyAt`: readiness state used by the live workflow.

The migrations add indexes and foreign keys, create permission records, and grant the Step 2 permissions to the system `clinic_admin` role. Later migrations add appointment-linked waiting entries and practitioner readiness.

## 4. What is working well

- **A recognizable tenant boundary:** new clinic endpoints carry `clinicSlug`, resolve it to a clinic ID, and scope most Prisma queries by that ID.
- **Shared validation:** appointment and patient schemas are centralized in `src/lib/appointment-api.js` and `src/lib/patient-api.js` and use Zod.
- **Transactions for sensitive queue/session changes:** check-in, session start, waiting-list call, and session completion use transactions. `lockClinic` plus `rejectActiveClinicSession` provides a clear single-active-session-per-clinic rule.
- **Soft deletion and audit metadata:** the new records include `deletedAt`/`deletedById`; session notes also retain author information.
- **Explicit action permissions:** appointment, session, waiting-list, and session-note capabilities are represented as separate permission strings and mostly guarded at the API boundary.
- **Useful operational feedback:** the agenda shows queue order and wait duration, warns about multiple active sessions, and gives immediate status feedback.
- **Schema and production compilation:** Prisma validation and the production build pass with the current worktree.

## 5. Findings and potential conflicts

Priorities below are about resolving behavior before building more functionality, not a claim that every item is a production incident.

### High priority — align API permission resolution with the URL clinic

`src/lib/clinic-route.js` first checks membership for the clinic resolved from `clinicSlug`. It then calls `hasPermission(session, ...)` without passing that clinic ID. `src/lib/permissions.js` resolves the role using `session.user.clinicId`, which is the session’s default clinic, rather than the URL clinic.

The workspace layout currently redirects users away from a non-default clinic, but the API route is independently callable and accepts any clinic where the user has membership. The result is that membership can be checked against one clinic while the permission grant is derived from another. This is both a correctness problem for multi-clinic users and a tenant authorization boundary that should be made explicit.

**Recommendation:** make permission lookup accept the clinic ID already resolved by `clinicRoute`, and use the membership role returned for that same clinic. Keep the page and API policy consistent.

### High priority — the session-note view permission is not effective

`session_notes.view` exists in the migrations and is passed as `canViewSessionNotes` on the appointments page. However, the `GET /sessions/[sessionId]` endpoint includes all non-deleted `sessionNotes` under the broader `sessions.view` permission. `SessionDetail` renders those notes; it does not use `canViewSessionNotes`. The separate notes GET route is not sufficient protection while the nested session response already contains the same content.

**Recommendation:** decide whether viewing a session and viewing its clinical notes are separate capabilities. If separate, enforce that distinction in the session-detail response (or use a separate notes request) and in both the agenda and patient-detail permission maps. Add an API-level test proving that a user with `sessions.view` but without `session_notes.view` cannot read note contents.

### High priority — subscription entitlement is enforced by pages but not clinic APIs

The workspace layout uses `getClinicAccessContext` and checks `isAllowed`. `clinicRoute` checks that the clinic exists, is active, and that the caller has membership, but it does not check the subscription entitlement. As a result, if subscription suspension is intended to deny clinic access, the API boundary does not apply the same rule as the page boundary.

**Recommendation:** confirm the intended grace/read-only behavior for suspended subscriptions, then enforce it consistently in the clinic API wrapper or an explicitly designed API policy. Do not rely on the client being unable to render a page as the only entitlement control.

### High priority — appointment status moves to completed too early

`waiting-list/[entryId]/call/route.js` marks an appointment `COMPLETED` before creating the new `IN_PROGRESS` session. The session is only completed later by `sessions/[sessionId]/complete/route.js`. During the actual visit, the agenda therefore reports a completed appointment while its treatment session is still running.

**Recommendation:** keep the appointment in `CHECKED_IN` (or introduce a clearly defined in-progress appointment state) while its session is active, and set it to `COMPLETED` only when the session is completed. Define and test the allowed transitions rather than setting the same terminal status at both edges.

### High priority — retired `responsable` memberships become blank roles

The new `20261115013000_remove_responsable_role` migration updates `clinic_users.role` from `responsable` to an empty string and then deletes the role. The affected memberships remain active, but the resulting role cannot be resolved by `findClinicRoleByName`, so those users lose all role-based permissions without being assigned a replacement.

**Recommendation:** inspect the existing memberships before running this migration and explicitly map each retired role to an approved role or deactivate/remove the membership according to the product decision. Avoid empty role values; add a migration verification query or migration test for affected rows.

### High priority — pre-existing credential-like material in `.env.example`

This file is tracked in the repository and is not part of the current uncommitted diff, but its contents are not safe example placeholders. Treat the values as compromised if they have ever been valid: rotate the database/auth/provider credentials, replace the example values with obvious dummy placeholders, and review repository history and deployment secret stores. Do not copy real values into documentation or commits.

### Medium priority — cancelling a linked waiting entry leaves a checked-in appointment behind

Both `waiting-list/[entryId]/cancel/route.js` and `waiting-list/[entryId]/route.js` update or soft-delete the waiting-list entry without changing its linked appointment. When the entry came from appointment check-in, the appointment remains `CHECKED_IN`, but the patient is no longer in the active queue.

**Recommendation:** define whether “remove from waiting room” means cancel the appointment, mark a no-show, or return the appointment to a schedulable state. Apply that transition atomically and make the UI wording match it.

### Medium priority — the alternate session-create path can break appointment linkage

`POST /sessions` accepts `waitingPatientId`, but creates the session with `appointmentId: null` even if that waiting entry has an `appointmentId`. It then links the waiting entry to the session. Session completion will not complete the appointment because it follows `session.appointmentId`. The current agenda uses the dedicated waiting-list call endpoint, but the sessions endpoint is still an exposed supported path.

The request schema also allows both `patientId` and a new `patient` payload. When used with a waiting entry, it can create a new patient and then overwrite the session patient ID with the waiting entry’s patient ID, leaving the newly created patient unused.

**Recommendation:** either remove `waitingPatientId` from session creation and make the queue-call endpoint the sole transition, or derive and validate the session’s appointment/patient from the waiting entry. Make `patientId` and `patient` mutually exclusive.

### Medium priority — appointment overlap checks can race

Appointment create and update run `rejectOverlap` as a separate read before the write and do not take the clinic lock used by queue/session transitions. Two concurrent requests can both see an available slot and then create overlapping appointments. There is no database range/exclusion constraint in this MySQL schema to catch that race.

**Recommendation:** serialize overlap-check-plus-write per clinic (or use another database-backed scheduling strategy) and test concurrent requests. Confirm whether the intended rule is one appointment at a time for the whole clinic or per practitioner/resource; the current query enforces a single clinic-wide calendar.

### Medium priority — clinic timezone and opening hours are not part of scheduling behavior

`Clinic` stores a timezone and opening hours, but the agenda derives day boundaries and `datetime-local` values in the browser’s local timezone. The API accepts offset-bearing timestamps but does not check clinic-local opening hours. The current behavior may be correct for a single-region deployment, but it is not aligned with the clinic timezone field for users/devices in other time zones.

**Recommendation:** decide whether appointments are entered/displayed in the clinic timezone or the user’s timezone, then apply that rule consistently to date filters, formatting, overlap checks, and opening-hours validation.

### Medium priority — post-commit Pusher failures can look like failed mutations

The call, completion, and ready flows commit database changes and then await Pusher broadcasting. If broadcasting fails, the request can return an error even though the mutation already succeeded. The UI may tell the user the action failed and encourage a retry. The browser also subscribes to `clinic-${clinicId}` as a public Pusher channel; the current event payloads are empty, but the channel still exposes operational events to any subscriber who knows the channel name.

**Recommendation:** choose an explicit delivery contract for notifications (for example, durable outbox/retry or a clearly reported notification failure after successful mutation). Use private/authenticated channels if clinic event privacy is required; otherwise document why public operational events are acceptable.

### Medium priority — patient history silently truncates at 50 records

The patient appointment and session tabs request `pageSize=50` and do not paginate. The appointment query spans a broad historical date range, and both endpoints sort ascending before the client re-sorts sessions. For patients with more than 50 records, later appointments/sessions may be omitted from the visible history. The same component catches request errors and substitutes empty arrays, which can make a failed load look like “no history.”

**Recommendation:** add pagination or an explicit bounded history policy, order the fetched window appropriately, and present load failures distinctly from empty results.

### Medium priority — workflow state and permissions have some unused or mismatched parts

- `AppointmentStatus.RESCHEDULED` is in the schema and API filter list, but there is no reschedule operation that sets it; current “edit” changes the appointment time without recording a reschedule.
- `SessionStatus.INTERRUPTED` is readable/displayable but there is no operation to transition a session to interrupted.
- `reminderSentAt` exists but no reminder scheduling/delivery is present in this Step 2 workflow.
- `/status/ready` requires `sessions.complete` and also hard-codes the `clinic_admin` role. This works for the current admin-only UI, but the permission name does not describe the action.
- Creating appointments or waiting entries requires patient lookup/creation routes with their own `patients.view`/`patients.create` grants. Those dependencies should be explicit in role setup and user feedback.
- `visibleToGuardian` is stored and editable, but the family-facing workflow that would consume it is not part of the current source tree. Until then, it is metadata, not an end-to-end guardian visibility feature.

**Recommendation:** remove or defer states/fields that are not in scope, or finish their transitions. Give readiness a permission that describes the capability and document cross-feature permission dependencies.

## 6. Code quality and organization

### Good patterns to retain

- Keep route handlers thin and use the common clinic wrapper for auth, clinic resolution, permission checks, and error responses.
- Keep Zod request schemas and database constraints as complementary protections.
- Preserve transaction boundaries around queue/session state transitions.
- Keep soft-delete and actor metadata for records with clinical or operational history.
- The new shared patient form components reduce duplication between patient creation, appointment creation, and waiting-list entry flows. The clinic-slug API migration is also consistently reflected in the modified settings, patient, and role clients.
- `apiRequest` now recognizes a `{ message }` error response as well as `{ error }`, which lets the check-in conflict message reach the UI.

### Areas to improve incrementally

- `src/components/cabinet/appointments.js` combines the agenda, queue, appointment forms/details, live session UI, session detail, and note editor in one very large component. Once the workflow is stable, split it by feature responsibility (agenda, waiting list, appointment dialogs, session detail/notes) without changing the route or user flow.
- Several new UI sections, especially `patient-appointments.js`, are compressed into long single-line JSX and handlers. This makes permission and state-transition review harder; format them consistently with the existing multi-line components.
- The new tooltip wraps titled buttons/badges and portals its content to `document.body`. It provides hover/focus/touch behavior, but the build does not verify keyboard navigation, screen-reader announcements, or tooltip placement in a real browser; validate those interactions before broad reuse.
- The workflow’s state-transition rules are distributed across route handlers. A small shared transition/domain layer with focused tests would make it harder for alternate endpoints to diverge.
- Keep terminology consistent in labels and APIs. The “cabinet” UI name and “clinic” model/API name can coexist, but avoid adding more aliases without a deliberate naming policy.
- Consider adding a clinic-level API response contract/error convention that makes validation, permission, and post-commit notification failures distinguishable.

## 7. Validation performed

| Check | Result |
|---|---|
| `npm run build` | Passed. Next.js compiled and emitted the current clinic API routes. It reported two font fallback warnings for existing font configuration. |
| `npx prisma validate` | Passed. Prisma schema is valid. Prisma also warned that the `package.json#prisma` property is deprecated and that `prisma.config.ts` overrides it. |
| `npm run lint` | Failed with 6 errors. One is in the modified `patient-detail.js`: setting `activeTab` synchronously inside an effect. The other five are in untouched owner components (`clinic-details.js`, `clinics.js`, `payments.js`, and `plans.js`) and are outside this Step 2 diff. |
| `git diff --check` | Passed; no whitespace errors reported. |
| Automated tests | No test script is defined in `package.json`, and no focused tests for the new appointment/session/waiting-list workflow were found in the inspected source tree. |

The lint issue in `patient-detail.js` is directly coupled to the new `?tab=` initialization. Prefer initializing the tab from the URL through the framework’s page/search-param flow or another approach that avoids a synchronous state update in an effect.

### Primary source references

- [workspace layout](<./src/app/(cabinet)/[clinicSlug]/(workspace)/layout.js>)
- [appointments page](<./src/app/(cabinet)/[clinicSlug]/(workspace)/appointments/page.js>)
- [clinic API wrapper](./src/lib/clinic-route.js) and [permission lookup](./src/lib/permissions.js)
- [subscription access policy](./src/features/subscriptions/access.js) and [auth session setup](./auth.js)
- [appointment routes](<./src/app/api/clinic/[clinicSlug]/appointments/route.js>), [queue call route](<./src/app/api/clinic/[clinicSlug]/waiting-list/[entryId]/call/route.js>), and [session detail route](<./src/app/api/clinic/[clinicSlug]/sessions/[sessionId]/route.js>)
- [Prisma schema](./prisma/schema.prisma), [Step 2 migrations](./prisma/migrations/), and [role removal migration](./prisma/migrations/20261115013000_remove_responsable_role/migration.sql)
- [tracked environment example](./.env.example) (contains credential-like material; do not copy it)

## 8. Suggested order before the next step

1. Confirm and enforce the clinic/role authorization context, and decide whether expired subscriptions must block API access.
2. Enforce the separate session-note view permission at the API response boundary.
3. Agree on the appointment/waiting/session state machine, including cancellation from the waiting room and the exact moment an appointment becomes completed.
4. Repair the `responsable` migration with an explicit data migration plan.
5. Add focused tests for appointment overlap, check-in, queue cancellation, call/start, completion, and permission separation.
6. Decide clinic timezone behavior and historical-list pagination before adding more scheduling features.
7. Rotate and remove the credential-like values from `.env.example`, then validate Pusher configuration and event privacy.
8. Resolve the new patient-detail lint error; track the untouched owner lint failures separately rather than mixing them into Step 2 cleanup.

**Bottom line:** Step 2 is a substantial and useful vertical slice with a valid schema and a successful production build. It is not yet a fully consistent end-to-end workflow: lifecycle states, tenant-scoped permissions, subscription access, and note visibility need to be made consistent before the next phase depends on them.
