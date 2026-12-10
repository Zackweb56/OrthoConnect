import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { clinicRoute } from "@/lib/clinic-route";
import { ApiError, readJson } from "@/lib/owner-api";
import {
  assertClinicalReference,
  createTherapyPlanRevision,
  findTherapyPlan,
} from "@/lib/therapy-plans-api";

const goalSchema = z.object({
  title: z.string().trim().min(1).max(191),
  description: z.string().trim().max(10000).nullable().optional(),
  status: z.enum(["NOT_STARTED", "IN_PROGRESS", "ACHIEVED", "PARTIALLY_ACHIEVED", "ABANDONED"]).optional(),
  targetDate: z.coerce.date().nullable().optional(),
  skillId: z.string().trim().min(1).nullable().optional(),
  difficultyId: z.string().trim().min(1).nullable().optional(),
}).strict();

export const POST = clinicRoute(
  "therapy_goals.manage",
  async (request, { params }, { clinicId, session }) => {
    const { planId } = await params;
    const input = await readJson(request, goalSchema);
    await assertClinicalReference(prisma, clinicId, "clinicalSkill", input.skillId, "La compétence");
    await assertClinicalReference(prisma, clinicId, "clinicalDifficulty", input.difficultyId, "La difficulté");
    const goal = await prisma.$transaction(async (tx) => {
      const plan = await findTherapyPlan(tx, clinicId, planId);
      await createTherapyPlanRevision(
        tx,
        planId,
        session.user.id,
        { ...plan, revisions: undefined },
        `Objectif « ${input.title} » ajouté`,
      );
      return tx.therapyGoal.create({
        data: {
          therapyPlanId: planId,
          title: input.title,
          description: input.description ?? null,
          status: input.status ?? "NOT_STARTED",
          targetDate: input.targetDate ?? null,
          skillId: input.skillId ?? null,
          difficultyId: input.difficultyId ?? null,
        },
        include: {
          skill: { select: { id: true, label: true } },
          difficulty: { select: { id: true, label: true } },
        },
      });
    });
    return Response.json({ goal }, { status: 201 });
  },
);
