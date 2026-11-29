import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { clinicRoute } from "@/lib/clinic-route";
import { ApiError, readJson } from "@/lib/owner-api";
import { createTherapyPlanRevision, findTherapyPlan } from "@/lib/therapy-plans-api";

const planStatusLabels = {
  DRAFT: "Brouillon",
  ACTIVE: "Actif",
  PAUSED: "En pause",
  COMPLETED: "Terminé",
  CANCELLED: "Annulé",
};

const updateSchema = z.object({
  assessmentId: z.string().trim().min(1).nullable().optional(),
  title: z.string().trim().min(1).max(191).optional(),
  status: z.enum(["DRAFT", "ACTIVE", "PAUSED", "COMPLETED", "CANCELLED"]).optional(),
  startDate: z.coerce.date().nullable().optional(),
  endDate: z.coerce.date().nullable().optional(),
  summary: z.string().trim().max(10000).nullable().optional(),
  changeReason: z.string().trim().max(10000).nullable().optional(),
}).strict().refine((value) => Object.keys(value).length > 0, {
  message: "Au moins un champ doit être renseigné.",
});

export const GET = clinicRoute(
  "therapy_plans.view",
  async (_request, { params }, { clinicId }) => {
    const { planId } = await params;
    return Response.json({ therapyPlan: await findTherapyPlan(prisma, clinicId, planId) });
  },
);

export const PATCH = clinicRoute(
  "therapy_plans.update",
  async (request, { params }, { clinicId, session }) => {
    const { planId } = await params;
    const input = await readJson(request, updateSchema);
    const updated = await prisma.$transaction(async (tx) => {
      const plan = await findTherapyPlan(tx, clinicId, planId);
      if (input.assessmentId) {
        const assessment = await tx.assessment.findFirst({
          where: {
            id: input.assessmentId,
            clinicId,
            patientId: plan.patientId,
            deletedAt: null,
          },
          select: { id: true },
        });
        if (!assessment) throw new ApiError("Bilan introuvable pour ce patient.", 422);
      }
      const startDate = input.startDate === undefined ? plan.startDate : input.startDate;
      const endDate = input.endDate === undefined ? plan.endDate : input.endDate;
      if (startDate && endDate && endDate < startDate) {
        throw new ApiError("La date de fin doit être postérieure à la date de début.", 422);
      }

      const statusChanged = input.status !== undefined && input.status !== plan.status;
      if (
        statusChanged &&
        (input.status === "PAUSED" || input.status === "CANCELLED") &&
        !input.changeReason?.trim()
      ) {
        throw new ApiError("Les informations saisies sont invalides.", 422, {
          changeReason: "La raison du changement est requise pour ce statut.",
        });
      }
      const changeSummary = statusChanged
        ? `Statut du plan modifié de « ${planStatusLabels[plan.status] ?? plan.status} » à « ${planStatusLabels[input.status] ?? input.status} »`
        : "Plan thérapeutique modifié";

      await createTherapyPlanRevision(
        tx,
        planId,
        session.user.id,
        { ...plan, revisions: undefined },
        changeSummary,
        input.changeReason,
      );

      const { changeReason, ...dataFields } = input;
      return tx.therapyPlan.update({
        where: { id: planId },
        data: {
          ...dataFields,
          ...(changeReason !== undefined ? { changeReason } : {}),
        },
      });
    });
    return Response.json({ therapyPlan: updated });
  },
);

export const DELETE = clinicRoute(
  "therapy_plans.delete",
  async (_request, { params }, { clinicId, session }) => {
    const { planId } = await params;
    await prisma.$transaction(async (tx) => {
      const plan = await findTherapyPlan(tx, clinicId, planId);
      await createTherapyPlanRevision(
        tx,
        planId,
        session.user.id,
        { ...plan, revisions: undefined },
        "Plan thérapeutique supprimé",
      );
      await tx.therapyPlan.update({
        where: { id: planId },
        data: { deletedAt: new Date(), deletedById: session.user.id },
      });
    });
    return Response.json({ success: true });
  },
);
