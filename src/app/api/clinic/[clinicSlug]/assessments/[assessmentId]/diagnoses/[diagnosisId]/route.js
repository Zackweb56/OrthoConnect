import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { clinicRoute } from "@/lib/clinic-route";
import { ApiError, readJson } from "@/lib/owner-api";

export const PATCH = clinicRoute("assessments.update", async (request, { params }, { clinicId }) => {
  const { assessmentId, diagnosisId } = await params;
  const assessment = await prisma.assessment.findFirst({ where: { id: assessmentId, clinicId, deletedAt: null }, select: { status: true } });
  if (!assessment) throw new ApiError("Bilan introuvable.", 404);
  if (assessment.status === "FINALIZED") throw new ApiError("Un bilan finalisé ne peut plus être modifié.", 409);
  const input = await readJson(request, z.object({
    diagnosisCode: z.string().trim().max(191).nullable().optional(),
    diagnosisLabel: z.string().trim().min(1).max(191).optional(),
    clinicalStatus: z.enum(["HYPOTHESIS","CONFIRMED","RULED_OUT","UNDETERMINED"]).optional(),
    rationale: z.string().trim().max(10000).nullable().optional(),
    requiresReferral: z.boolean().optional(),
    referralTo: z.string().trim().max(191).nullable().optional(),
  }).strict());
  const updated = await prisma.assessmentDiagnosis.updateMany({ where: { id: diagnosisId, assessmentId }, data: input });
  if (!updated.count) throw new ApiError("Diagnostic introuvable.", 404);
  return Response.json({ diagnosis: await prisma.assessmentDiagnosis.findUnique({ where: { id: diagnosisId } }) });
});

export const DELETE = clinicRoute("assessments.update", async (_request, { params }, { clinicId }) => {
  const { assessmentId, diagnosisId } = await params;
  const assessment = await prisma.assessment.findFirst({ where: { id: assessmentId, clinicId, deletedAt: null }, select: { status: true } });
  if (!assessment) throw new ApiError("Bilan introuvable.", 404);
  if (assessment.status === "FINALIZED") throw new ApiError("Un bilan finalisé ne peut plus être modifié.", 409);
  const diagnosis = await prisma.assessmentDiagnosis.findFirst({ where: { id: diagnosisId, assessmentId }, select: { id: true } });
  if (!diagnosis) throw new ApiError("Diagnostic introuvable.", 404);
  await prisma.assessmentDiagnosis.delete({ where: { id: diagnosisId } });
  return Response.json({ success: true });
});
