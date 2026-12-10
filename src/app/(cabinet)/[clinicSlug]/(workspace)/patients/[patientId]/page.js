import { auth } from "../../../../../../../auth";
import { PatientDetail } from "@/components/cabinet/patient-detail";
import { prisma } from "@/lib/db/prisma";
import { getSessionPermissions } from "@/lib/permissions";
import { redirect } from "next/navigation";

export const instant = false;

export default async function PatientPage({ params }) {
  const { clinicSlug, patientId } = await params;
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  const grants = await getSessionPermissions(session, prisma);
  if (!grants.includes("patients.view")) {
    redirect(
      `/${encodeURIComponent(clinicSlug)}/dashboard?access=patients-permission`,
    );
  }

  const patient = await prisma.patient.findFirst({
    where: {
      id: patientId,
      clinicId: session.user.clinicId,
      deletedAt: null,
    },
    select: { id: true },
  });
  if (!patient) {
    redirect(
      `/${encodeURIComponent(clinicSlug)}/dashboard?access=patient-unavailable`,
    );
  }

  return (
    <PatientDetail
      clinicSlug={clinicSlug}
      patientId={patientId}
      permissions={{
        canUpdate: grants.includes("patients.update"),
        canViewDocuments: grants.includes("patients.documents.view"),
        canUploadDocuments: grants.includes("patients.documents.upload"),
        canDeleteDocuments: grants.includes("patients.documents.delete"),
        canViewAppointments: grants.includes("appointments.view"),
        canCreateAppointments: grants.includes("appointments.create"),
        canUpdateAppointments: grants.includes("appointments.update"),
        canCancelAppointments: grants.includes("appointments.cancel"),
        canCheckInAppointments: grants.includes("appointments.check_in"),
        canMarkNoShowAppointments: grants.includes("appointments.mark_no_show"),
        canViewSessions: grants.includes("sessions.view"),
        canCompleteSessions: grants.includes("sessions.complete"),
        canCreateSessionNotes: grants.includes("session_notes.create"),
        canUpdateSessionNotes: grants.includes("session_notes.update"),
        canDeleteSessionNotes: grants.includes("session_notes.delete"),
        canViewAssessments: grants.includes("assessments.view"),
        canCreateAssessments: grants.includes("assessments.create"),
        canUpdateAssessments: grants.includes("assessments.update"),
        canFinalizeAssessments: grants.includes("assessments.finalize"),
        canViewTherapyPlans: grants.includes("therapy_plans.view"),
        canCreateTherapyPlans: grants.includes("therapy_plans.create"),
        canUpdateTherapyPlans: grants.includes("therapy_plans.update"),
        canDeleteTherapyPlans: grants.includes("therapy_plans.delete"),
        canManageTherapyGoals: grants.includes("therapy_goals.manage"),
        canViewPackages: grants.includes("packages.view"),
        canViewPatientPackages: grants.includes("patient_packages.view"),
        canCreatePatientPackages: grants.includes("patient_packages.create"),
        canUpdatePatientPackages: grants.includes("patient_packages.update"),
        canDeletePatientPackages: grants.includes("patient_packages.delete"),
        canConsumePatientPackages: grants.includes("patient_packages.consume"),
        canViewPayments: grants.includes("payments.view"),
        canCreatePayments: grants.includes("payments.create"),
        canDeletePayments: grants.includes("payments.delete"),
        canViewActivities: grants.includes("activities.view"),
        canAssignActivities: grants.includes("activities.assign"),
        canViewActivityAttempts: grants.includes("activity_attempts.view"),
        canCreateActivityAttempts: grants.includes("activity_attempts.create"),
      }}
    />
  );
}
