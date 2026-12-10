import { prisma } from "@/lib/db/prisma";
import { clinicRoute } from "@/lib/clinic-route";
import { ApiError } from "@/lib/owner-api";

export const DELETE = clinicRoute("assessments.update", async (_request, { params }, { clinicId }) => {
  const { assessmentId, sessionId } = await params;
  const assessment = await prisma.assessment.findFirst({
    where: { id: assessmentId, clinicId, deletedAt: null },
    select: { id: true, status: true },
  });
  if (!assessment) throw new ApiError("Bilan introuvable.", 404);
  if (assessment.status === "FINALIZED") throw new ApiError("Un bilan finalisé ne peut plus être modifié.", 409);
  await prisma.assessmentSession.deleteMany({ where: { assessmentId, sessionId } });
  return Response.json({ success: true });
});
