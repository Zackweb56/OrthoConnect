# Step 3: assessment and clinical document workflow

**Worktree snapshot:** 2026-11-26  
**Scope:** Step 3 assessment implementation and the uncommitted repository changes visible in this worktree. This document records current files and behavior; it does not describe an intended future state.

## 1. Repository state at the snapshot

The worktree contains modified tracked files and new untracked files. The Step 3 work is not committed. `git diff` on tracked paths does not show the contents of untracked files, including most new assessment routes and the assessment workspace.

### Modified tracked files

- `package.json` and `package-lock.json`: add `@react-pdf/renderer` to application dependencies.
- `prisma/schema.prisma`: adds assessment, assessment content, clinical reference, clinical document, and therapy goal models and relations; adds assessment/session and clinical document relationships; makes the `clinicId` fields of clinical domains, difficulties, and skills nullable for global records; adds soft-delete fields to assessment content records.
- `prisma/seed.js`: adds assessment, clinical reference, and clinical document permission entries; includes global clinical reference seeding.
- Patient workspace page and `src/components/cabinet/patient-detail.js`: add assessment permissions, loading, listing, creation, and navigation to the assessment workspace.
- Settings page: provides the clinic context and access to clinical reference settings.
- Session list API: accepts the `unlinkedToAssessment` filter used when choosing sessions for an assessment.
- Waiting-list call API: has the local modifications recorded in the Step 2 feature work.

### New Step 3 files

- `src/app/(cabinet)/[clinicSlug]/(workspace)/patients/[patientId]/assessments/[assessmentId]/page.js`
- `src/app/api/clinic/[clinicSlug]/assessments/route.js`
- `src/app/api/clinic/[clinicSlug]/assessments/[assessmentId]/route.js`
- Assessment item routes for sessions, sections, tests, findings, diagnoses, documents, and finalization under `src/app/api/clinic/[clinicSlug]/assessments/[assessmentId]/`.
- Clinical document routes under `src/app/api/clinic/[clinicSlug]/clinical-documents/`.
- Clinical reference routes for domains, difficulties, and skills under `src/app/api/clinic/[clinicSlug]/clinical-references/`.
- `src/components/cabinet/assessment-workspace.js`
- `src/components/cabinet/clinical-settings.js`
- `src/components/pdf/AssessmentReportPdf.jsx`
- `src/lib/clinical-references.js` and `src/lib/clinical-references-api.js`
- Three migrations listed in [Database changes](#5-database-changes).

### Other current uncommitted Step 2 worktree areas

The current worktree also includes changes to the clinic-scoped appointments, sessions, waiting-list, patient, user/role, settings, and account API/UI files; the patient tabs component; and the Prisma seed and schema. It includes a set of Step 2 appointment/session migrations and the new clinic API structure in addition to Step 3. These files are part of the uncommitted snapshot, so the repository’s present state includes both workflows.

## 2. Routes and page entry points

### Patient record

The patient detail route authenticates the user, checks `patients.view`, loads the patient for the active clinic, and passes a permission map into `PatientDetail`. When `assessments.view` is present, the patient’s Assessments tab requests `GET /api/clinic/{clinicSlug}/assessments?patientId={patientId}`. When `assessments.create` is present, the tab exposes “Nouveau bilan”; submitting creates a draft with the patient ID, title, and motif, then navigates to that assessment’s workspace URL.

### Assessment workspace

The workspace route is:

```text
/{clinicSlug}/patients/{patientId}/assessments/{assessmentId}
```

Its server page authenticates the user, requires `assessments.view`, and verifies that the assessment matches the route patient and active clinic and is not soft-deleted. It passes the assessment, clinical document, session, and session-note grants into the client component.

The client component uses the clinic-scoped API base:

```text
/api/clinic/{clinicSlug}
```

It loads the assessment and its related records, displays its title, motif, status and work areas, and provides actions according to the permissions passed by the page. Finalized assessments are represented as read-only in the workspace and mutation endpoints reject changes to a finalized assessment.

### Settings

The clinic settings route exposes `ClinicalSettings` for users with `clinical_references.manage`. The component manages reference domains, difficulties, and skills through the clinic-scoped clinical reference routes. The workspace’s clinical classification controls use these reference records.

## 3. Assessment workflow in the current code

### Assessment record

An assessment belongs to one clinic and patient, has an optional title and motif, a status, start/finalization/cancellation timestamps, creator/updater identifiers, and soft-delete metadata. The status enum is `DRAFT`, `IN_PROGRESS`, `AWAITING_INFORMATION`, `ANALYSIS`, `FINALIZED`, and `CANCELLED`.

The assessments collection route lists non-deleted assessments for the supplied patient ID and creates a `DRAFT` assessment after verifying that the patient belongs to the clinic. The assessment detail route returns the assessment and associated patient/guardian, creator, linked sessions, sections, tests, findings, diagnoses, and documents. It supports title/motif/status updates, soft deletion for non-finalized assessments, and refuses updates/deletion for finalized records.

The finalization route records finalization state. Workspace controls expose finalization through a confirmation dialog. Finalized assessments cannot be edited or deleted through their assessment routes.

### Workspace areas

The workspace contains the following records and interactions:

- **Synthesis:** assessment title, status, motif, and linked session list.
- **Sections:** ordered titled content blocks, with the section type enum `TEXT`, `TABLE`, `TESTS`, `FINDINGS`, or `CONCLUSION`.
- **Tests:** administered test name/date, score and unit, raw result, interpretation, and notes.
- **Findings:** difficulty, strength, or observation with free text, clinical status, optional severity, section and clinical reference associations, and recording user/time.
- **Diagnoses:** optional code, label, clinical status, rationale, and referral fields.
- **Documents:** documents associated with the assessment, including draft/finalized state and version information.

For non-finalized assessments, workspace actions create, update, soft-delete, or remove the applicable child records using assessment-scoped API routes. The client refreshes assessment data after mutations. Clinical references appear as reusable domain/difficulty/skill choices in relevant controls.

### Linked sessions

An assessment may link sessions through `AssessmentSession`. Each link stores the assessment, unique session, role, display order, and creation time. Roles are `INITIAL_INTERVIEW`, `TESTING`, `OBSERVATION`, `FOLLOW_UP`, and `OTHER`.

The assessment API loads linked sessions with their appointment information. The workspace offers a session selector populated from the clinic session endpoint with `patientId` and `unlinkedToAssessment=true`; the session list route filters out sessions already associated with an assessment. Linking associates a chosen session with the current assessment and selected role. Unlinking removes the assessment-session association and leaves the session record itself intact. Linked rows show session type, date, status, role, duration, appointment type (or no appointment), and the session summary when present.

Each linked session now has a “Détail de la séance” action when `sessions.view` is granted. It opens the same exported `SessionDetail` component used by the appointments workflow and patient Sessions tab. The assessment page passes session viewing/completion and session-note create/update/delete grants to that component. The modal loads session detail from `GET /api/clinic/{clinicSlug}/sessions/{sessionId}` and uses the existing session completion and session note routes for available actions.

## 4. Clinical references

Clinical domains, difficulties, and skills each have a code, label, active/system flags, timestamps, and optional domain association where applicable. `clinicId` is nullable so system-wide references can be stored without a clinic owner; clinic-specific records continue to use a clinic ID.

`src/lib/clinical-references.js` contains the default reference catalog and `seedClinicalReferences` creates or updates global system entries. The catalog is organized by domain and includes associated difficulties and skills. The seed runs from the project seed script. `src/lib/clinical-references-api.js` contains shared validation and reference API helpers.

The clinical reference collection and per-type routes support listing and management of domains, difficulties, and skills. The settings component provides tabs for each type, text search, domain filtering, an inactive-record filter, create/edit forms, activation controls, and deletion confirmation. System reference records are represented separately from clinic-managed records by the `isSystem` flag.

## 5. Database changes

### Step 3 assessment migration

`20261125000000_phase7_step3_assessments/migration.sql` creates:

- `clinical_domains`, `clinical_difficulties`, and `clinical_skills`.
- `assessments` and `assessment_sessions`.
- `assessment_sections`, `assessment_tests`, `assessment_findings`, and `assessment_diagnoses`.
- `clinical_documents`, `clinical_document_versions`, and `therapy_goals`.

It adds their indexes, uniqueness constraints, foreign keys, and the assessment, clinical reference, and clinical document permission records. It grants these permissions to the system `clinic_admin` role when the permission and role records exist.

### Global clinical references migration

`20261126000000_make_clinical_references_global/migration.sql` alters `clinic_id` on clinical domains, difficulties, and skills to allow `NULL`, which is the ownership value used for global reference rows.

### Assessment child soft deletion migration

`20261126215400_soft_delete_assessment_items/migration.sql` exists in the worktree as a zero-byte file. The current `AssessmentSection`, `AssessmentTest`, `AssessmentFinding`, and `AssessmentDiagnosis` Prisma models do not contain `deletedAt` or `deletedById` fields. The assessment parent and clinical document models do contain their own soft-delete metadata. Assessment child DELETE route behavior is implemented in the route code and operates against the current child models.

### Core model relationships

- `Assessment` relates to `Clinic`, `Patient`, creator/updater users, linked sessions, sections, tests, findings, diagnoses, and clinical documents.
- `AssessmentSession` relates one assessment to one session; `sessionId` is unique in this join model.
- `AssessmentFinding` may relate to a section, domain, difficulty, and skill.
- `ClinicalDocument` relates to clinic and patient and optionally to an assessment; it tracks the current version, visibility to guardian, finalization, and soft deletion.
- `ClinicalDocumentVersion` stores a version number, JSON content, optional rendered PDF key, creator, and creation time.
- `TherapyGoal` may refer to a difficulty or skill.

## 6. Clinical documents and PDF

Clinical documents have types `ASSESSMENT_REPORT`, `PROGRESS_REPORT`, `REFERRAL_LETTER`, `SCHOOL_NOTE`, `PRESCRIPTION`, and `OTHER`. Their statuses are `DRAFT`, `FINALIZED`, `AMENDED`, and `SUPERSEDED`. A document can be linked to an assessment and patient, can be marked visible to a guardian, and can have multiple immutable numbered version records.

The assessment document API creates and lists documents for an assessment. The clinical document routes retrieve/update document state, finalize a document, and provide a PDF response. `AssessmentReportPdf.jsx` defines the React PDF report rendering component. `@react-pdf/renderer` is installed as a runtime dependency. The document version schema has a `renderedPdfKey` field for a stored PDF reference; the current report component and route code determine how the PDF is assembled and delivered.

## 7. API inventory

All routes below are under `/api/clinic/{clinicSlug}` and use the clinic route wrapper with permission strings.

| Route | Operations represented in the worktree |
|---|---|
| `/assessments` | List assessments by patient; create a draft |
| `/assessments/{assessmentId}` | Read, update, or soft-delete an assessment |
| `/assessments/{assessmentId}/finalize` | Finalize assessment |
| `/assessments/{assessmentId}/sessions` | List candidate sessions and link a session |
| `/assessments/{assessmentId}/sessions/{sessionId}` | Remove a linked session |
| `/assessments/{assessmentId}/sections` and `/{sectionId}` | Create, list/update, and remove sections |
| `/assessments/{assessmentId}/tests` and `/{testId}` | Create, list/update, and remove test records |
| `/assessments/{assessmentId}/findings` and `/{findingId}` | Create, list/update, and remove findings |
| `/assessments/{assessmentId}/diagnoses` and `/{diagnosisId}` | Create, list/update, and remove diagnoses |
| `/assessments/{assessmentId}/documents` | List/create assessment documents |
| `/clinical-documents/{documentId}` | Read/update/delete document state |
| `/clinical-documents/{documentId}/finalize` | Finalize a clinical document |
| `/clinical-documents/{documentId}/pdf` | Render or return a document PDF |
| `/clinical-references` | List domains and their reference values |
| `/clinical-references/domains` and `/{id}` | Create/update/delete domain references |
| `/clinical-references/difficulties` and `/{id}` | Create/update/delete difficulty references |
| `/clinical-references/skills` and `/{id}` | Create/update/delete skill references |

Assessment permissions are `assessments.view`, `.create`, `.update`, `.delete`, and `.finalize`. Clinical reference permissions are `clinical_references.view` and `.manage`. Clinical document permissions are `clinical_documents.view`, `.create`, and `.finalize`. Linked session detail uses existing session and session-note permissions.

## 8. Current setup and commands

The project uses Next.js `16.4.6`, React `19.3.0`, Prisma `6.19.3`, and `@react-pdf/renderer` `4.9.1` in the current package manifest. The repository scripts are:

```text
npm run dev      Next dev with Turbopack and a 3072 MB Node heap
npm run build    Next production build
npm run start    Next production server
npm run lint     ESLint
npm run seed     node prisma/seed.js
```

The assessment workspace is a Client Component. Its route page is a server page that authenticates and checks grants before rendering it. Route handlers are App Router route handlers using the existing `clinicRoute` wrapper, Prisma, and Zod validation where request bodies are accepted. The project’s local Next.js agent guide is in `node_modules/next/dist/docs/`; the applicable guide for route handlers is `01-app/01-getting-started/15-route-handlers.md`.

## 9. Current workspace changes outside the Step 3 core

The same uncommitted snapshot includes the Step 2 clinic workflow: clinic-scoped appointment, waiting-list, session, practitioner readiness, and session-note APIs; appointments and patient appointment/session UI; role and settings API migrations; Pusher dependencies and shell events; and their schema/migration/seed work. It also includes updates to existing patient, settings, account, role, and appointment components. These changes are visible alongside Step 3 in the worktree and should be considered part of the present local setup when reviewing the full uncommitted state.

