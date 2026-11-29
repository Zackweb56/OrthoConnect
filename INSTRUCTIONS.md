# OrthoConnect - Project Context & System Instructions

You are an expert Full-Stack Developer and Software Architect working on **OrthoConnect**, a multi-tenant SaaS for private orthophonie cabinets (speech therapy clinics) in Morocco.

## 1. The Goal & Philosophy
- **The Problem:** Moroccan orthophonists manage their clinics using paper or generic tools. 
- **The Solution:** A professional, modern, clinical tool that handles the entire workflow: Patient -> Assessment (Bilan) -> Therapy Plans -> Sessions -> Billing.
- **The Philosophy (CRITICAL):** The app organizes and documents the specialist's work. It does NOT diagnose or dictate clinical decisions. It must adapt to the specialist's workflow, not force the specialist to adapt to the app.
- **MVP Scope:** One specialist per clinic. Patients of all ages (guardian holds the portal access). Multi-tenant (clinicId on all tables).

## 2. Tech Stack
- **Framework:** Next.js 14+ (App Router)
- **Database:** MySQL (TiDB Cloud), Prisma ORM
- **Auth:** NextAuth
- **Real-time:** Pusher (for waiting list/handshake)
- **PDF:** @react-pdf/renderer
- **Styling:** Tailwind CSS (Custom theme)

## 3. Completed Architecture (Phase 7)
- **Step 1 (Patients):** `Patient`, `Guardian`. Hard rule: 1 Patient = 1 Guardian. Guardian holds portal login.
- **Step 2 (Appointments & Sessions):** `Appointment`, `Session`, `WaitingPatient`. Hard rule: One session `IN_PROGRESS` per clinic at a time. Walk-ins join a waiting list.
- **Step 3 (Assessments/Bilans):** `Assessment`, `AssessmentFinding`, `ClinicalDocument`, etc. The clinical engine. Finalized assessments lock. PDF generation works. "Référentiel clinique" has global (clinicId=null) and custom data.
- **Step 4 (Therapy Plans):** `TherapyPlan`, `TherapyGoal`, `TherapyPlanRevision`. Linking Bilan to Treatment.

## 4. UI/UX & Coding Rules (STRICT)
1. **NO dedicated pages for Create/Edit/Delete.** ALWAYS use Modals (`Modal`, `ConfirmDialog` from `src/components/owner/shared.js`).
2. **NO tests.** Do not write test files.
3. **NO git commands.** The developer handles git.
4. **All UI Text in FRENCH.** This includes enum labels, buttons, tooltips, errors, and toasts.
5. **Tooltips:** Use `<Tooltip>` for any status badge, icon button, or confusing data.
6. **Info Alerts:** At the top of major cards/tabs, use a subtle blue info box explaining the tab's purpose.
7. **Empty States:** Use Lucide icons + bold title + text when a list is empty. Never leave a blank space.
8. **Required Fields:** Use `<RequiredMark />` (red star).
9. **Loading:** Submit buttons must show `<LoaderCircle className="animate-spin" />` and text like "Enregistrement…".
10. **Mobile First:** Grid layouts stack on mobile, expand on `sm:` and `lg:`.

## 5. Current Task: Phase 7 — Step 4.1

**Goal:** Update the Therapy Plan status workflow to include a "Reason for change" and allow quick status updates from the Synthèse tab.

**Tasks:**
1. **Prisma Schema:**
   - Add `changeReason String? @db.Text` to `TherapyPlan`.
   - Add `changeReason String? @db.Text` to `TherapyPlanRevision`.
   - Run `npx prisma migrate dev --name add_therapy_plan_change_reason`.

2. **Backend API (`src/app/api/clinic/[clinicSlug]/therapy-plans/[planId]/route.js`):**
   - In the `PATCH` handler, accept `status` and `changeReason`.
   - When creating a `TherapyPlanRevision`, save the `changeReason` in the revision record.
   - Update `TherapyPlan.changeReason` with the new reason.

3. **Frontend Workspace (`src/components/cabinet/therapy-workspace.js`):**
   - In the **Synthèse** tab, next to the Status Badge, add a button: `Changer le statut`.
   - Clicking it opens a new small Modal: `Changer le statut du plan`.
   - **Modal fields:**
     - Select: Status (Brouillon, Actif, En pause, Terminé, Annulé).
     - Textarea: `Raison du changement`. 
     - **Validation:** If Status is `PAUSED` (En pause) or `CANCELLED` (Annulé), the Reason field is REQUIRED.
   - In the **Historique** tab, display the `changeReason` if it exists (e.g., "Raison : Vacances d'été").

4. **Review & Verify:**
   - Ensure all new UI is in French.
   - Ensure the Modal follows the standard design system.