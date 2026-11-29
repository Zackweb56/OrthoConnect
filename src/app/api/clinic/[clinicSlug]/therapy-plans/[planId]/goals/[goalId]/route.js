import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { clinicRoute } from "@/lib/clinic-route";
import { ApiError, readJson } from "@/lib/owner-api";
import {
  assertClinicalReference,
  createTherapyPlanRevision,
  findTherapyPlan,
} from "@/lib/therapy-plans-api";

const updateSchema = z.object({
  title: z.string().trim().min(1).max(191).optional(),
  description: z.string().trim().max(10000).nullable().optional(),
  status: z.enum(["NOT_STARTED", "IN_PROGRESS", "ACHIEVED", "PARTIALLY_ACHIEVED", "ABANDONED"]).optional(),
  targetDate: z.coerce.date().nullable().optional(),
  skillId: z.string().trim().min(1).nullable().optional(),
  difficultyId: z.string().trim().min(1).nullable().optional(),
}).strict().refine((value) => Object.keys(value).length > 0, {
  message: "Au moins un champ doit être renseigné.",
});

export const PATCH = clinicRoute(
  "therapy_goals.manage",
  async (request, { params }, { clinicId, session }) => {
    const { planId, goalId } = await params;
    const input = await readJson(request, updateSchema);
    if (input.skillId !== undefined) {
      await assertClinicalReference(prisma, clinicId, "clinicalSkill", input.skillId, "La compétence");
    }
    if (input.difficultyId !== undefined) {
      await assertClinicalReference(prisma, clinicId, "clinicalDifficulty", input.difficultyId, "La difficulté");
    }
    const goal = await prisma.$transaction(async (tx) => {
      const plan = await findTherapyPlan(tx, clinicId, planId);
      const existing = plan.goals.find((item) => item.id === goalId);
      if (!existing) throw new ApiError("Objectif introuvable.", 404);
      await createTherapyPlanRevision(
        tx,
        planId,
        session.user.id,
        { ...plan, revisions: undefined },
        `Objectif « ${existing.title} » modifié`,
      );
      return tx.therapyGoal.update({
        where: { id: goalId },
        data: input,
        include: {
          skill: { select: { id: true, label: true } },
          difficulty: { select: { id: true, label: true } },
        },
      });
    });
    return Response.json({ goal });
  },
);

export const DELETE = clinicRoute(
  "therapy_goals.manage",
  async (_request, { params }, { clinicId, session }) => {
    const { planId, goalId } = await params;
    await prisma.$transaction(async (tx) => {
      const plan = await findTherapyPlan(tx, clinicId, planId);
      const goal = plan.goals.find((item) => item.id === goalId);
      if (!goal) throw new ApiError("Objectif introuvable.", 404);
      await createTherapyPlanRevision(
        tx,
        planId,
        session.user.id,
        { ...plan, revisions: undefined },
        `Objectif « ${goal.title} » supprimé`,
      );
      await tx.therapyGoal.delete({ where: { id: goalId } });
    });
    return Response.json({ success: true });
  },
);
