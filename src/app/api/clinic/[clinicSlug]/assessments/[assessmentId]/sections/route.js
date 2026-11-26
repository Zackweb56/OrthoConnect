import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { clinicRoute } from "@/lib/clinic-route";
import { ApiError, readJson } from "@/lib/owner-api";

async function editableAssessment(clinicId, assessmentId) {
  const assessment = await prisma.assessment.findFirst({ where: { id: assessmentId, clinicId, deletedAt: null }, select: { id: true, status: true } });
  if (!assessment) throw new ApiError("Bilan introuvable.", 404);
  if (assessment.status === "FINALIZED") throw new ApiError("Un bilan finalisé ne peut plus être modifié.", 409);
  return assessment;
}

export const POST = clinicRoute("assessments.update", async (request, { params }, { clinicId }) => {
  const { assessmentId } = await params;
  await editableAssessment(clinicId, assessmentId);
  const input = await readJson(request, z.object({
    title: z.string().trim().min(1).max(191),
    content: z.string().trim().max(20000).optional(),
    order: z.number().int().optional(),
    type: z.enum(["TEXT","TABLE","TESTS","FINDINGS","CONCLUSION"]).optional(),
  }).strict());
  const section = await prisma.assessmentSection.create({ data: { assessmentId, title: input.title, content: input.content ?? "", order: input.order ?? 0, type: input.type ?? "TEXT" } });
  return Response.json({ section }, { status: 201 });
});
