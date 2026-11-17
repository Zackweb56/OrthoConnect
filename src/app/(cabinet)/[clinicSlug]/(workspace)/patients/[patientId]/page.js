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
      }}
    />
  );
}
