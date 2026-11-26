import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { clinicRoute } from "@/lib/clinic-route";
import { ApiError, readJson } from "@/lib/owner-api";

async function check(clinicId, assessmentId) {
  const assessment = await prisma.assessment.findFirst({ where: { id: assessmentId, clinicId, deletedAt: null }, select: { status: true } });
  if (!assessment) throw new ApiError("Bilan introuvable.", 404);
  if (assessment.status === "FINALIZED") throw new ApiError("Un bilan finalisé ne peut plus être modifié.", 409);
}

export const PATCH = clinicRoute("assessments.update", async (request, { params }, { clinicId }) => {
  const { assessmentId, testId } = await params;
  await check(clinicId, assessmentId);
  const input = await readJson(request, z.object({
    name: z.string().trim().min(1).max(191).optional(),
    administeredAt: z.string().datetime({ offset: true }).nullable().optional(),
    score: z.string().trim().max(191).nullable().optional(),
    scoreUnit: z.string().trim().max(191).nullable().optional(),
    rawResult: z.string().trim().max(5000).nullable().optional(),
    interpretation: z.string().trim().max(5000).nullable().optional(),
    notes: z.string().trim().max(5000).nullable().optional(),
  }).strict());
  if (Object.hasOwn(input, "administeredAt")) input.administeredAt = input.administeredAt ? new Date(input.administeredAt) : null;
  const updated = await prisma.assessmentTest.updateMany({ where: { id: testId, assessmentId }, data: input });
  if (!updated.count) throw new ApiError("Test introuvable.", 404);
  return Response.json({ test: await prisma.assessmentTest.findUnique({ where: { id: testId } }) });
});

export const DELETE = clinicRoute("assessments.update", async (_request, { params }, { clinicId }) => {
  const { assessmentId, testId } = await params;
  await check(clinicId, assessmentId);
  const test = await prisma.assessmentTest.findFirst({ where: { id: testId, assessmentId }, select: { id: true } });
  if (!test) throw new ApiError("Test introuvable.", 404);
  await prisma.assessmentTest.delete({ where: { id: testId } });
  return Response.json({ success: true });
});
