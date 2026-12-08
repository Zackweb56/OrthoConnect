import { auth } from "../../../../../../auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db/prisma";
import { getSessionPermissions } from "@/lib/permissions";
import { ActivityLibrary } from "@/components/cabinet/activity-library";

export const instant = false;

export default async function LibraryPage({ params }) {
  const { clinicSlug } = await params;
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  const grants = await getSessionPermissions(session, prisma);
  if (!grants.includes("activities.view")) {
    redirect(`/${encodeURIComponent(clinicSlug)}/dashboard?access=activities-permission`);
  }
  return <ActivityLibrary clinicSlug={clinicSlug} />;
}
