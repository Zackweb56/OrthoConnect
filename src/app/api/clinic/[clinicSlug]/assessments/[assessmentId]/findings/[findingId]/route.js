import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { clinicRoute } from "@/lib/clinic-route";
import { ApiError, readJson } from "@/lib/owner-api";

export const PATCH = clinicRoute("assessments.update", async (request, { params }, { clinicId }) => {
  const { assessmentId, findingId } = await params;
  const assessment = await prisma.assessment.findFirst({ where: { id: assessmentId, clinicId, deletedAt: null }, select: { status: true } });
  if (!assessment) throw new ApiError("Bilan introuvable.", 404);
  if (assessment.status === "FINALIZED") throw new ApiError("Un bilan finalisé ne peut plus être modifié.", 409);
  const input = await readJson(request, z.object({
    sectionId: z.string().trim().nullable().optional(),
    findingType: z.enum(["DIFFICULTY","STRENGTH","OBSERVATION"]).optional(),
    domainId: z.string().trim().nullable().optional(),
    difficultyId: z.string().trim().nullable().optional(),
    skillId: z.string().trim().nullable().optional(),
    freeText: z.string().trim().min(1).max(10000).optional(),
    clinicalStatus: z.enum(["HYPOTHESIS","CONFIRMED","RULED_OUT","UNDETERMINED"]).optional(),
    severity: z.enum(["MILD","MODERATE","SEVERE","UNSPECIFIED"]).nullable().optional(),
  }).strict());
  const updated = await prisma.assessmentFinding.updateMany({ where: { id: findingId, assessmentId }, data: input });
  if (!updated.count) throw new ApiError("Observation introuvable.", 404);
  return Response.json({ finding: await prisma.assessmentFinding.findUnique({ where: { id: findingId } }) });
});

export const DELETE = clinicRoute("assessments.update", async (_request, { params }, { clinicId }) => {
  const { assessmentId, findingId } = await params;
  const assessment = await prisma.assessment.findFirst({ where: { id: assessmentId, clinicId, deletedAt: null }, select: { status: true } });
  if (!assessment) throw new ApiError("Bilan introuvable.", 404);
  if (assessment.status === "FINALIZED") throw new ApiError("Un bilan finalisé ne peut plus être modifié.", 409);
  const finding = await prisma.assessmentFinding.findFirst({ where: { id: findingId, assessmentId }, select: { id: true } });
  if (!finding) throw new ApiError("Observation introuvable.", 404);
  await prisma.assessmentFinding.delete({ where: { id: findingId } });
  return Response.json({ success: true });
});
