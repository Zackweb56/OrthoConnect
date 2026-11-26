import { auth } from "../../../../../../../../../auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db/prisma";
import { getSessionPermissions } from "@/lib/permissions";
import { AssessmentWorkspace } from "@/components/cabinet/assessment-workspace";

export const instant = false;

export default async function AssessmentPage({ params }) {
  const { clinicSlug, patientId, assessmentId } = await params;
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  const grants = await getSessionPermissions(session, prisma);
  if (!grants.includes("assessments.view")) {
    redirect(`/${encodeURIComponent(clinicSlug)}/dashboard?access=assessments-permission`);
  }
  const assessment = await prisma.assessment.findFirst({
    where: {
      id: assessmentId,
      patientId,
      clinicId: session.user.clinicId,
      deletedAt: null,
    },
    select: { id: true },
  });
  if (!assessment) {
    redirect(`/${encodeURIComponent(clinicSlug)}/patients/${encodeURIComponent(patientId)}?tab=assessments`);
  }

  return (
    <AssessmentWorkspace
      clinicSlug={clinicSlug}
      patientId={patientId}
      assessmentId={assessmentId}
      permissions={{
        canUpdate: grants.includes("assessments.update"),
        canFinalize: grants.includes("assessments.finalize"),
        canFinalizeDocuments: grants.includes("clinical_documents.finalize"),
        canViewDocuments: grants.includes("clinical_documents.view"),
        canCreateDocuments: grants.includes("clinical_documents.create"),
        canViewSessions: grants.includes("sessions.view"),
        canCompleteSessions: grants.includes("sessions.complete"),
        canCreateSessionNotes: grants.includes("session_notes.create"),
        canUpdateSessionNotes: grants.includes("session_notes.update"),
        canDeleteSessionNotes: grants.includes("session_notes.delete"),
      }}
    />
  );
}
