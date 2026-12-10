import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { clinicRoute } from "@/lib/clinic-route";
import { ApiError, readJson } from "@/lib/owner-api";

async function findAssessment(clinicId, assessmentId) {
  const assessment = await prisma.assessment.findFirst({
    where: { id: assessmentId, clinicId, deletedAt: null },
    include: {
      patient: { include: { guardian: true } },
      createdBy: { select: { id: true, name: true } },
      sessions: {
        include: { session: { include: { appointment: true } } },
        orderBy: { order: "asc" },
      },
      sections: { orderBy: { order: "asc" } },
      tests: { orderBy: { administeredAt: "asc" } },
      findings: { include: { domain: true, difficulty: true, skill: true }, orderBy: { recordedAt: "desc" } },
      diagnoses: { orderBy: { recordedAt: "desc" } },
      documents: { include: { versions: { orderBy: { versionNumber: "desc" }, take: 1 } }, orderBy: { createdAt: "desc" } },
    },
  });
  if (!assessment) throw new ApiError("Bilan introuvable.", 404);
  return assessment;
}

export const GET = clinicRoute("assessments.view", async (_request, { params }, { clinicId }) => {
  const { assessmentId } = await params;
  return Response.json({ assessment: await findAssessment(clinicId, assessmentId) });
});

export const PATCH = clinicRoute("assessments.update", async (request, { params }, { clinicId, session }) => {
  const { assessmentId } = await params;
  const assessment = await findAssessment(clinicId, assessmentId);
  if (assessment.status === "FINALIZED") throw new ApiError("Un bilan finalisé ne peut plus être modifié.", 409);
  const schema = z.object({
    title: z.string().trim().max(191).nullable().optional(),
    motif: z.string().trim().max(5000).nullable().optional(),
    status: z.enum(["DRAFT","IN_PROGRESS","AWAITING_INFORMATION","ANALYSIS","CANCELLED"]).optional(),
  }).strict();
  const input = await readJson(request, schema);
  const updated = await prisma.assessment.update({
    where: { id: assessmentId },
    data: { ...input, updatedById: session.user.id },
  });
  return Response.json({ assessment: updated });
});

export const DELETE = clinicRoute("assessments.delete", async (_request, { params }, { clinicId, session }) => {
  const { assessmentId } = await params;
  const assessment = await findAssessment(clinicId, assessmentId);
  if (assessment.status === "FINALIZED") throw new ApiError("Un bilan finalisé ne peut pas être supprimé.", 409);
  await prisma.assessment.update({
    where: { id: assessmentId },
    data: { deletedAt: new Date(), deletedById: session.user.id },
  });
  return Response.json({ success: true });
});
