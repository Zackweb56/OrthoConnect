import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { clinicRoute } from "@/lib/clinic-route";
import { ApiError, readJson } from "@/lib/owner-api";

export const POST = clinicRoute("assessments.update", async (request, { params }, { clinicId, session }) => {
  const { assessmentId } = await params;
  const assessment = await prisma.assessment.findFirst({ where: { id: assessmentId, clinicId, deletedAt: null }, select: { id: true, status: true } });
  if (!assessment) throw new ApiError("Bilan introuvable.", 404);
  if (assessment.status === "FINALIZED") throw new ApiError("Un bilan finalisé ne peut plus être modifié.", 409);
  const input = await readJson(request, z.object({
    sectionId: z.string().trim().nullable().optional(),
    findingType: z.enum(["DIFFICULTY","STRENGTH","OBSERVATION"]).optional(),
    domainId: z.string().trim().nullable().optional(),
    difficultyId: z.string().trim().nullable().optional(),
    skillId: z.string().trim().nullable().optional(),
    freeText: z.string().trim().min(1).max(10000),
    clinicalStatus: z.enum(["HYPOTHESIS","CONFIRMED","RULED_OUT","UNDETERMINED"]).optional(),
    severity: z.enum(["MILD","MODERATE","SEVERE","UNSPECIFIED"]).nullable().optional(),
  }).strict());
  const finding = await prisma.assessmentFinding.create({
    data: { assessmentId, recordedById: session.user.id, ...input },
  });
  return Response.json({ finding }, { status: 201 });
});
