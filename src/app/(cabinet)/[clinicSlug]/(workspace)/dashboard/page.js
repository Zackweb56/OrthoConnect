import { auth } from "../../../../../../auth";
import { ClinicDashboard } from "@/components/cabinet/clinic-dashboard";
import {
  findFirstClinicSlugForUser,
  getClinicAccessContext,
} from "@/features/subscriptions/access";
import {
  extractFirstName,
  getClinicDashboardStats,
} from "@/lib/clinic-dashboard";
import { prisma } from "@/lib/db/prisma";
import { getSessionPermissions } from "@/lib/permissions";
import { forbidden, redirect } from "next/navigation";

export const instant = false;

const accessMessages = {
  "clinic-unavailable":
    "Vous ne pouvez pas accéder à ce cabinet. Vous avez été redirigé vers votre espace habituel.",
  "patients-permission":
    "Votre rôle ne vous autorise pas à consulter les dossiers patients. Contactez l’administrateur de votre cabinet pour vérifier vos permissions.",
  "patient-unavailable":
    "Ce dossier patient est introuvable ou n’est pas accessible depuis votre cabinet.",
};

export default async function ClinicDashboardPage({ params, searchParams }) {
  const [{ clinicSlug }, query, session] = await Promise.all([
    params,
    searchParams,
    auth(),
  ]);

  if (!session?.user?.id) redirect("/login");
  if (session.user.isPlatformOwner) redirect("/owner/dashboard");

  const context = await getClinicAccessContext(session.user.id, clinicSlug);
  if (!context || session.user.clinicId !== context.clinic.id) {
    const firstClinicSlug = await findFirstClinicSlugForUser(session.user.id);
    if (!firstClinicSlug) forbidden();
    redirect(
      `/${encodeURIComponent(firstClinicSlug)}/dashboard?access=clinic-unavailable`,
    );
  }

  const permissions = await getSessionPermissions(session, prisma);
  const stats = await getClinicDashboardStats({
    db: prisma,
    clinicId: context.clinic.id,
    timeZone: context.clinic.timezone,
    permissions,
  });

  const accessMessage = Object.hasOwn(accessMessages, query?.access)
    ? accessMessages[query.access]
    : null;

  return (
    <ClinicDashboard
      clinicSlug={clinicSlug}
      firstName={extractFirstName(session.user.name)}
      stats={stats}
      accessMessage={accessMessage}
    />
  );
}
