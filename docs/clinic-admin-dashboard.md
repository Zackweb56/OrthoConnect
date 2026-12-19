# Clinic Admin Dashboard: Audit and Product Specification

## Purpose

Define what the clinic workspace dashboard should show, which existing clinic
data can support it, and how clinic administrators can hide each analytics
section from selected roles. This document describes the intended dashboard;
it does not claim that the proposed widgets or dashboard permissions are
already implemented.

## Current implementation

- The clinic dashboard route is
  `src/app/(cabinet)/[clinicSlug]/(workspace)/dashboard/page.js`.
- It currently renders a phase label, a welcome card, and an optional access
  message. It does not query clinic analytics.
- There is no clinic dashboard API route today.
- The clinic workspace layout authenticates the member, validates clinic and
  subscription access, and loads the member's role permissions through
  `getSessionPermissions` in `src/lib/permissions.js`.
- Navigation items are hidden by permission in
  `src/components/layouts/pro-shell.js`. The Dashboard nav item itself has no
  permission requirement.
- Clinic API handlers use `clinicRoute(permission, handler)` from
  `src/lib/clinic-route.js`. This enforces clinic membership and, when given a
  permission name, checks that permission on the server.
- `prisma/seed.js` defines the current module permissions and grants all of
  them to the system `clinic_admin` role. It has no dashboard-section
  visibility permissions yet.
- Existing domain pages already use permissions to hide or disable controls.
  Examples include appointments, patients, billing, assessments, therapy
  plans, activities, and users.

## Dashboard principles

1. Make the dashboard useful at a glance: show today's workload and the next
   actions that need attention.
2. Treat every section and every API field as permission-controlled. Hiding a
   card in the browser is not access control.
3. Keep dashboard visibility separate from permission to work in a module.
   A clinic admin may allow a role to manage appointments while hiding
   appointment analytics from that role, or the reverse.
4. When a role lacks either the dashboard visibility permission or the
   underlying data-view permission, omit that section and do not return its
   data from the server.
5. Do not put medical notes, diagnoses, document names, guardian contact
   details, or other patient-level clinical information in overview cards.
   Link to a protected page for details.
6. Scope every query to the authorized `clinicId`, exclude soft-deleted
   records, and use the clinic's configured timezone for day and date ranges.
7. Avoid fetching whole paginated lists and counting them in the browser.
   Compute small aggregates and limited lists in a dedicated server endpoint.

## Proposed sections

| Section | Recommended content | Data source and calculation | Visibility gates |
|---|---|---|---|
| Welcome and shortcuts | Clinic name, local date, permission-appropriate links/actions. | `Clinic.name`; route links. Quick actions use their existing create/manage permission. | Clinic workspace membership. Each shortcut is independently shown only when its target action is permitted. |
| Today's appointments | Count by status; next few appointments with time, type, and patient display name only when patient visibility is also permitted. Link to the appointments page. | `Appointment`, `startAt`, `endAt`, `status`, `type`; exclude deleted appointments. Count the clinic-local day. | Proposed `dashboard.appointments.view` **and** existing `appointments.view`. Patient names additionally require `patients.view`. Create shortcut: `appointments.create`. |
| Waiting room and active sessions | Number waiting, oldest wait duration, active-session count, and optionally a minimal queue preview. Include quick actions only when allowed. | `WaitingPatient` statuses `WAITING`, `CALLED`, `DONE`, `CANCELLED`; `arrivedAt`; `Session` statuses `IN_PROGRESS`, `COMPLETED`, `INTERRUPTED`. Exclude deleted entries/sessions. | Waiting metrics: proposed `dashboard.waiting_room.view` **and** `waiting_list.view`. Session metrics: proposed `dashboard.sessions.view` **and** `sessions.view`. Queue names require `patients.view`. Call/cancel actions also require `waiting_list.call` / `waiting_list.cancel`; completing a session requires `sessions.complete`. |
| Patient overview | Active patient count, new patients in selected period, and optional counts by patient status. Avoid patient-identifying data in the aggregate. | `Patient.status`, `createdAt`; exclude deleted patients. | Proposed `dashboard.patients.view` **and** `patients.view`. Patient-creation shortcut requires `patients.create`. |
| Assessment workload | Draft/in-progress/awaiting-information counts, assessments needing completion, and finalized this period. Show no diagnosis or clinical findings on the dashboard. | `Assessment.status`, `startedAt`, `finalizedAt`; exclude deleted assessments. Relevant statuses are `DRAFT`, `IN_PROGRESS`, `AWAITING_INFORMATION`, `ANALYSIS`, `FINALIZED`, and `CANCELLED`. | Proposed `dashboard.assessments.view` **and** `assessments.view`. Creation/finalization links also require `assessments.create` / `assessments.finalize`. |
| Therapy-plan progress | Active, paused, and completed plan counts; goals in progress or overdue; plans with upcoming review/end dates if dates are set. | `TherapyPlan.status`, `startDate`, `endDate`; related `TherapyGoal.status` and due dates if available. Exclude deleted plans. | Proposed `dashboard.therapy_plans.view` **and** `therapy_plans.view`. Goal-level summaries should also require `therapy_goals.manage` if that permission is intended to govern goal visibility; otherwise add a separate goal-view permission. |
| Activity follow-up | Assigned, completed, overdue assignments and recent attempt outcomes as counts. Do not expose guardian notes or attempt notes in the dashboard. | `ActivityAssignment.status`, `assignedAt`, `dueDate`; related `ActivityAttempt.status`, `completedAt`. Exclude deleted assignments. | Proposed `dashboard.activities.view` **and** `activities.view`. Outcome breakdown requires `activity_attempts.view`; assignment action requires `activities.assign`. |
| Payments and packages | Collected patient payments for a selected period; active/exhausted/expired patient packages; optionally unpaid/partially paid package totals with a clearly defined calculation. Keep clinic subscription charges out of this widget. | Patient receivables use `PatientPayment` and `PatientPackage` (`agreedPrice`, `discountAmount`, `paymentStatus`, payments); package usage uses `sessionsIncluded` and `sessionsConsumed`. Filter by the clinic and date range. | Payments: proposed `dashboard.payments.view` **and** `payments.view`. Package metrics: proposed `dashboard.packages.view` **and** `patient_packages.view`. Package catalogue management is separately gated by `packages.view`. |
| Team and access | Active team member count, role distribution, and pending user-management follow-up if the application has a defined invitation state. Do not show member details unless needed. | `ClinicUser.isActive`, `ClinicUser.role`, `joinedAt`; exclude inactive memberships for active counts. | Proposed `dashboard.team.view` **and** `users.view`; role breakdown additionally requires `roles.view`. User/role management shortcuts require their existing create/manage permissions. |
| Recent clinic activity | A short, permission-filtered activity list such as appointment changes, completed sessions, finalized assessments, and payments. Only include event types the viewer may access. | Derived from the domain tables' timestamps/statuses. There is no general audit-event model identified in this audit, so a fully reliable cross-domain feed would require a separate audit/event source. | Proposed `dashboard.activity_feed.view`; each event type must also pass its underlying view permission. Do not create a feed from data the user cannot otherwise view. |

## Permission design

### Existing module permissions

The current permission names are defined in `prisma/seed.js` and are the
permissions to use for the underlying domain access:

- Patients: `patients.view`, `patients.create`, `patients.update`,
  `patients.delete`, `patients.documents.view`,
  `patients.documents.upload`, `patients.documents.delete`
- Appointments: `appointments.view`, `appointments.create`,
  `appointments.update`, `appointments.cancel`, `appointments.check_in`,
  `appointments.mark_no_show`
- Sessions and waiting room: `sessions.view`, `sessions.create`,
  `sessions.update`, `sessions.complete`, `waiting_list.view`,
  `waiting_list.create`, `waiting_list.call`, `waiting_list.cancel`
- Assessments and clinical documents: `assessments.view`, `.create`, `.update`,
  `.delete`, `.finalize`; `clinical_documents.view`, `.create`, `.finalize`
- Therapy: `therapy_plans.view`, `.create`, `.update`, `.delete`,
  `therapy_goals.manage`
- Activities: `activities.view`, `activities.assign`,
  `activity_attempts.view`, `activity_attempts.create`
- Billing: `payments.view`, `payments.create`, `payments.delete`,
  `patient_packages.view`, `.create`, `.update`, `.delete`, `.consume`,
  `packages.view`, `.create`, `.update`, `.delete`
- Team: `users.view`, `.create`, `.update`, `.delete`, `roles.view`,
  `roles.manage`

### Proposed dashboard-only visibility permissions

Add these permissions to the role editor so an administrator can hide a
dashboard card without revoking the user's ability to use that module:

```text
dashboard.appointments.view
dashboard.waiting_room.view
dashboard.sessions.view
dashboard.patients.view
dashboard.assessments.view
dashboard.therapy_plans.view
dashboard.activities.view
dashboard.payments.view
dashboard.packages.view
dashboard.team.view
dashboard.activity_feed.view
```

These are recommendations, not current permissions. Seed them, add localized
labels/grouping in `src/components/cabinet/users-roles.js`, and give the
`clinic_admin` role all of them by default. For a dashboard card, require both
its dashboard-only visibility permission and its existing module `*.view`
permission. This two-gate rule lets clinic admins fine-tune the dashboard
while retaining the current least-privilege module access model.

If the product wants one top-level switch for the entire dashboard, an
additional `dashboard.view` permission can gate the analytics area. Keep the
basic workspace shell or a safe landing view available when it is denied, so
users are not sent into a redirect loop.

## API and rendering contract

1. Add a clinic-scoped dashboard endpoint, for example
   `GET /api/clinic/[clinicSlug]/dashboard`, protected by the existing
   `clinicRoute` membership and clinic checks.
2. In the handler, resolve the viewer's granted permissions once. Build the
   set of visible sections by requiring both the proposed dashboard permission
   and the existing domain view permission.
3. Execute only the aggregate queries for visible sections. Do not query a
   protected domain and merely hide its result in the React component.
4. Return a stable response with a `sections` object (or equivalent),
   containing data only for authorized sections. Do not include hidden-section
   counts, labels, or fallback values that reveal the data.
5. Use exact `clinicId` filters in every query. Exclude soft-deleted rows and
   define status inclusion explicitly; cancelled, interrupted, expired, and
   archived records should not accidentally inflate active counts.
6. Use clinic timezone (`Clinic.timezone`, default `Africa/Casablanca`) to
   calculate daily and weekly boundaries. Return the range used so displayed
   totals are interpretable.
7. Keep mutations out of the dashboard GET route. Buttons should link to
   existing pages or call existing action routes, each guarded by its action
   permission.
8. In the server page, pass only safe display data and the permissions needed
   for rendering. Client-side visibility is a usability layer; API guards are
   authoritative.

## Suggested first release

Start with sections that have clear existing data and immediate operational
value:

1. Today's appointments and next appointments.
2. Waiting patients and active sessions.
3. Patient totals and new patients.
4. Assessment workload.
5. Payment/package summary, gated separately and implemented only after
   agreeing on the receivable calculation.

Add therapy/activity progress, team metrics, and a cross-module activity feed
after their definitions and permissions are agreed. Prefer simple counts,
small trend comparisons, and actionable links over dense charts.

## Data and privacy caveats

- `PatientPayment` is patient billing. `Payment` is used for clinic/platform
  subscription payments; do not mix those totals.
- `patients.view` currently allows access to patient-list statistics, but
  dashboard-specific visibility should still be separately controllable.
- Payment and package endpoints return detailed records and are not suitable
  for dashboard aggregation by fetching them in the browser.
- `ActivityAssignment`/`ActivityAttempt` contain notes and guardian/user
  references. Use aggregate counts in overview cards and keep notes in their
  authorized detail pages.
- No generic audit log/event model was found. A reliable “recent activity”
  feed should wait for an audit/event design or clearly label its limited
  scope.
- Dashboard analytics can expose sensitive clinic operations even when they
  contain no names. Apply visibility checks on each section and ensure empty
  or error states do not disclose hidden counts.
