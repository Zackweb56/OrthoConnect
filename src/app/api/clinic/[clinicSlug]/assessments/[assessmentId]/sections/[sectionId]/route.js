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
  const { assessmentId, sectionId } = await params;
  await check(clinicId, assessmentId);
  const input = await readJson(request, z.object({
    title: z.string().trim().min(1).max(191).optional(),
    content: z.string().trim().max(20000).optional(),
    order: z.number().int().optional(),
    type: z.enum(["TEXT","TABLE","TESTS","FINDINGS","CONCLUSION"]).optional(),
  }).strict());
  const section = await prisma.assessmentSection.updateMany({ where: { id: sectionId, assessmentId }, data: input });
  if (!section.count) throw new ApiError("Section introuvable.", 404);
  return Response.json({ section: await prisma.assessmentSection.findUnique({ where: { id: sectionId } }) });
});

export const DELETE = clinicRoute("assessments.update", async (_request, { params }, { clinicId }) => {
  const { assessmentId, sectionId } = await params;
  await check(clinicId, assessmentId);
  const section = await prisma.assessmentSection.findFirst({ where: { id: sectionId, assessmentId }, select: { id: true } });
  if (!section) throw new ApiError("Section introuvable.", 404);
  await prisma.assessmentSection.delete({ where: { id: sectionId } });
  return Response.json({ success: true });
});
