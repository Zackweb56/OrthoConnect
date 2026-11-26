import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { clinicRoute } from "@/lib/clinic-route";
import { ApiError, readJson } from "@/lib/owner-api";

export const POST = clinicRoute("assessments.update", async (request, { params }, { clinicId, session }) => {
  const { assessmentId } = await params;
  const assessment = await prisma.assessment.findFirst({ where: { id: assessmentId, clinicId, deletedAt: null }, select: { status: true } });
  if (!assessment) throw new ApiError("Bilan introuvable.", 404);
  if (assessment.status === "FINALIZED") throw new ApiError("Un bilan finalisé ne peut plus être modifié.", 409);
  const input = await readJson(request, z.object({
    diagnosisCode: z.string().trim().max(191).nullable().optional(),
    diagnosisLabel: z.string().trim().min(1).max(191),
    clinicalStatus: z.enum(["HYPOTHESIS","CONFIRMED","RULED_OUT","UNDETERMINED"]).optional(),
    rationale: z.string().trim().max(10000).nullable().optional(),
    requiresReferral: z.boolean().optional(),
    referralTo: z.string().trim().max(191).nullable().optional(),
  }).strict());
  const diagnosis = await prisma.assessmentDiagnosis.create({
    data: { assessmentId, recordedById: session.user.id, ...input },
  });
  return Response.json({ diagnosis }, { status: 201 });
});
