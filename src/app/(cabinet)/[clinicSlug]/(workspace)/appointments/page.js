import { auth } from "../../../../../../auth";
import { AppointmentsAgenda } from "@/components/cabinet/appointments";
import { prisma } from "@/lib/db/prisma";
import { getSessionPermissions } from "@/lib/permissions";
import { redirect } from "next/navigation";

export const instant = false;

export default async function AppointmentsPage({ params }) {
  const { clinicSlug } = await params;
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  const grants = await getSessionPermissions(session, prisma);
  if (!grants.includes("appointments.view")) {
    redirect(`/${encodeURIComponent(clinicSlug)}/dashboard?access=appointments-permission`);
  }
  const membership = await prisma.clinicUser.findFirst({
    where: {
      clinicId: session.user.clinicId,
      userId: session.user.id,
      isActive: true,
    },
    select: { role: true },
  });
  const clinic = await prisma.clinic.findUnique({
    where: { id: session.user.clinicId },
    select: { specialistReadyAt: true },
  });
  return (
    <AppointmentsAgenda
      clinicSlug={clinicSlug}
      clinicId={session.user.clinicId}
      isClinicAdmin={membership?.role === "clinic_admin"}
      initialIsReadyForNext={Boolean(clinic?.specialistReadyAt)}
      permissions={{
        canViewAppointments: grants.includes("appointments.view"),
        canCreateAppointments: grants.includes("appointments.create"),
        canUpdateAppointments: grants.includes("appointments.update"),
        canCancelAppointments: grants.includes("appointments.cancel"),
        canCheckInAppointments: grants.includes("appointments.check_in"),
        canMarkNoShowAppointments: grants.includes("appointments.mark_no_show"),
        canCreateSessions: grants.includes("sessions.create"),
        canViewSessions: grants.includes("sessions.view"),
        canUpdateSessions: grants.includes("sessions.update"),
        canCompleteSessions: grants.includes("sessions.complete"),
        canViewSessionNotes: grants.includes("session_notes.view"),
        canCreateSessionNotes: grants.includes("session_notes.create"),
        canUpdateSessionNotes: grants.includes("session_notes.update"),
        canDeleteSessionNotes: grants.includes("session_notes.delete"),
        canViewWaitingList: grants.includes("waiting_list.view"),
        canCreateWaitingList: grants.includes("waiting_list.create"),
        canCallWaitingList: grants.includes("waiting_list.call"),
        canCancelWaitingList: grants.includes("waiting_list.cancel"),
        canConsumePatientPackages: grants.includes("patient_packages.consume"),
        canCreatePayments: grants.includes("payments.create"),
        canViewPatientPackages: grants.includes("patient_packages.view"),
      }}
    />
  );
}
