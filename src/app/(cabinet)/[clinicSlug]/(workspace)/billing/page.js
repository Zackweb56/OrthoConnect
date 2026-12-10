import { auth } from "../../../../../../auth";
import { BillingWorkspace } from "@/components/cabinet/billing-workspace";
import { prisma } from "@/lib/db/prisma";
import { getSessionPermissions } from "@/lib/permissions";
import { forbidden, redirect } from "next/navigation";

export const instant = false;

export default async function ClinicBillingPage({ params }) {
  const { clinicSlug } = await params;
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  const grants = await getSessionPermissions(session, prisma);

  const canViewPackages = grants.includes("packages.view");
  const canCreatePackages = grants.includes("packages.create");
  const canUpdatePackages = grants.includes("packages.update");
  const canDeletePackages = grants.includes("packages.delete");

  const canViewPatientPackages = grants.includes("patient_packages.view");
  const canCreatePatientPackages = grants.includes("patient_packages.create");
  const canUpdatePatientPackages = grants.includes("patient_packages.update");
  const canDeletePatientPackages = grants.includes("patient_packages.delete");
  const canConsumePatientPackages = grants.includes("patient_packages.consume");

  const canViewPayments = grants.includes("payments.view");
  const canCreatePayments = grants.includes("payments.create");
  const canDeletePayments = grants.includes("payments.delete");

  if (!canViewPackages && !canViewPatientPackages && !canViewPayments) {
    forbidden();
  }

  return (
    <BillingWorkspace
      clinicSlug={clinicSlug}
      permissions={{
        canViewPackages,
        canCreatePackages,
        canUpdatePackages,
        canDeletePackages,
        canViewPatientPackages,
        canCreatePatientPackages,
        canUpdatePatientPackages,
        canDeletePatientPackages,
        canConsumePatientPackages,
        canViewPayments,
        canCreatePayments,
        canDeletePayments,
      }}
    />
  );
}
