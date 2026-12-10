import { prisma } from "@/lib/db/prisma";
import { clinicRoute } from "@/lib/clinic-route";
import { findTherapyPlan } from "@/lib/therapy-plans-api";

export const GET = clinicRoute(
  "therapy_plans.view",
  async (_request, { params }, { clinicId }) => {
    const { planId } = await params;
    const plan = await findTherapyPlan(prisma, clinicId, planId);
    const revisions = await prisma.therapyPlanRevision.findMany({
      where: { therapyPlanId: plan.id },
      include: { createdBy: { select: { id: true, name: true } } },
      orderBy: { createdAt: "desc" },
    });
    return Response.json({ revisions });
  },
);
