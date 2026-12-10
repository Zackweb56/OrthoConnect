import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { clinicRoute } from "@/lib/clinic-route";
import { ApiError, readJson } from "@/lib/owner-api";

export const POST = clinicRoute("assessments.update", async (request, { params }, { clinicId }) => {
  const { assessmentId } = await params;
  const input = await readJson(request, z.object({
    sessionId: z.string().trim().min(1),
    role: z.enum(["INITIAL_INTERVIEW","TESTING","OBSERVATION","FOLLOW_UP","OTHER"]).optional(),
  }).strict());
  const assessment = await prisma.assessment.findFirst({
    where: { id: assessmentId, clinicId, deletedAt: null },
    select: { id: true, patientId: true, status: true },
  });
  if (!assessment) throw new ApiError("Bilan introuvable.", 404);
  if (assessment.status === "FINALIZED") throw new ApiError("Un bilan finalisé ne peut plus être modifié.", 409);
  const session = await prisma.session.findFirst({
    where: { id: input.sessionId, clinicId, patientId: assessment.patientId, deletedAt: null },
    select: { id: true },
  });
  if (!session) throw new ApiError("Séance introuvable pour ce patient.", 404);
  const linked = await prisma.assessmentSession.create({
    data: { assessmentId, sessionId: input.sessionId, role: input.role ?? "TESTING" },
  });
  return Response.json({ linked }, { status: 201 });
});
