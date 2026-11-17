import { auth } from "../../../../../../auth";
import { PatientsManagement } from "@/components/cabinet/patients";
import { prisma } from "@/lib/db/prisma";
import { getSessionPermissions } from "@/lib/permissions";
import { redirect } from "next/navigation";

export const instant = false;

export default async function PatientsPage({ params }) {
  const { clinicSlug } = await params;
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  const grants = await getSessionPermissions(session, prisma);
  if (!grants.includes("patients.view")) {
    redirect(
      `/${encodeURIComponent(clinicSlug)}/dashboard?access=patients-permission`,
    );
  }

  return (
    <PatientsManagement
      clinicSlug={clinicSlug}
      permissions={{
        canCreate: grants.includes("patients.create"),
        canUpdate: grants.includes("patients.update"),
        canDelete: grants.includes("patients.delete"),
      }}
    />
  );
}
