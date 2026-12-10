import { auth } from "../../../../../../../../../auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db/prisma";
import { getSessionPermissions } from "@/lib/permissions";
import { TherapyWorkspace } from "@/components/cabinet/therapy-workspace";

export const instant = false;

export default async function TherapyPlanPage({ params }) {
  const { clinicSlug, patientId, planId } = await params;
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  const grants = await getSessionPermissions(session, prisma);
  if (!grants.includes("therapy_plans.view")) {
    redirect(`/${encodeURIComponent(clinicSlug)}/dashboard?access=therapy-plans-permission`);
  }
  const plan = await prisma.therapyPlan.findFirst({
    where: {
      id: planId,
      patientId,
      clinicId: session.user.clinicId,
      deletedAt: null,
    },
    select: { id: true },
  });
  if (!plan) {
    redirect(`/${encodeURIComponent(clinicSlug)}/patients/${encodeURIComponent(patientId)}?tab=plans`);
  }

  return (
    <TherapyWorkspace
      clinicSlug={clinicSlug}
      patientId={patientId}
      planId={planId}
      permissions={{
        canUpdatePlan: grants.includes("therapy_plans.update"),
        canDeletePlan: grants.includes("therapy_plans.delete"),
        canManageGoals: grants.includes("therapy_goals.manage"),
        canViewAssessments: grants.includes("assessments.view"),
        canViewActivities: grants.includes("activities.view"),
        canAssignActivities: grants.includes("activities.assign"),
      }}
    />
  );
}
