import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { clinicRoute } from "@/lib/clinic-route";
import { ApiError, readJson } from "@/lib/owner-api";

async function check(clinicId, assessmentId) {
  const assessment = await prisma.assessment.findFirst({ where: { id: assessmentId, clinicId, deletedAt: null }, select: { status: true } });
  if (!assessment) throw new ApiError("Bilan introuvable.", 404);
  if (assessment.status === "FINALIZED") throw new ApiError("Un bilan finalisé ne peut plus être modifié.", 409);
}

export const POST = clinicRoute("assessments.update", async (request, { params }, { clinicId }) => {
  const { assessmentId } = await params;
  await check(clinicId, assessmentId);
  const input = await readJson(request, z.object({
    name: z.string().trim().min(1).max(191),
    administeredAt: z.string().datetime({ offset: true }).nullable().optional(),
    score: z.string().trim().max(191).nullable().optional(),
    scoreUnit: z.string().trim().max(191).nullable().optional(),
    rawResult: z.string().trim().max(5000).nullable().optional(),
    interpretation: z.string().trim().max(5000).nullable().optional(),
    notes: z.string().trim().max(5000).nullable().optional(),
  }).strict());
  const test = await prisma.assessmentTest.create({
    data: { assessmentId, ...input, administeredAt: input.administeredAt ? new Date(input.administeredAt) : null },
  });
  return Response.json({ test }, { status: 201 });
});
