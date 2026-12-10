import { ApiError } from "@/lib/owner-api";

export async function findTherapyPlan(db, clinicId, planId, { includeDeleted = false } = {}) {
  const plan = await db.therapyPlan.findFirst({
    where: {
      id: planId,
      clinicId,
      ...(includeDeleted ? {} : { deletedAt: null }),
    },
    include: {
      patient: { select: { id: true, firstName: true, lastName: true, patientCode: true } },
      assessment: { select: { id: true, title: true, status: true, startedAt: true } },
      createdBy: { select: { id: true, name: true } },
      goals: {
        include: {
          skill: { select: { id: true, label: true } },
          difficulty: { select: { id: true, label: true } },
        },
        orderBy: { createdAt: "asc" },
      },
      revisions: {
        include: { createdBy: { select: { id: true, name: true } } },
        orderBy: { createdAt: "desc" },
      },
    },
  });
  if (!plan) throw new ApiError("Plan thérapeutique introuvable.", 404);
  return plan;
}

export async function createTherapyPlanRevision(db, planId, userId, plan, changeSummary, changeReason = null) {
  const snapshot = JSON.parse(JSON.stringify(plan));
  return db.therapyPlanRevision.create({
    data: {
      therapyPlanId: planId,
      snapshotJson: snapshot,
      changeSummary,
      changeReason: changeReason || null,
      createdById: userId,
    },
  });
}

export async function assertClinicalReference(db, clinicId, modelName, referenceId, label) {
  if (!referenceId) return;
  const reference = await db[modelName].findFirst({
    where: {
      id: referenceId,
      isActive: true,
      OR: [{ clinicId: null }, { clinicId }],
    },
    select: { id: true },
  });
  if (!reference) throw new ApiError(`${label} introuvable ou indisponible.`, 422);
}
