import { prisma } from "@/lib/db/prisma";
import { clinicRoute } from "@/lib/clinic-route";
import { ApiError } from "@/lib/owner-api";

export const POST = clinicRoute("assessments.finalize", async (_request, { params }, { clinicId, session }) => {
  const { assessmentId } = await params;
  const assessment = await prisma.assessment.findFirst({
    where: { id: assessmentId, clinicId, deletedAt: null },
    select: { id: true, status: true },
  });
  if (!assessment) throw new ApiError("Bilan introuvable.", 404);
  const finalizedAt = new Date();
  const finalized = await prisma.$transaction(async (tx) => {
    const updatedAssessment =
      assessment.status === "FINALIZED"
        ? assessment
        : await tx.assessment.update({
            where: { id: assessmentId },
            data: { status: "FINALIZED", finalizedAt, updatedById: session.user.id },
          });
    await tx.clinicalDocument.updateMany({
      where: { assessmentId, clinicId, deletedAt: null, status: { not: "FINALIZED" } },
      data: {
        status: "FINALIZED",
        finalizedAt,
        finalizedById: session.user.id,
      },
    });
    return updatedAssessment;
  });
  return Response.json({ assessment: finalized });
});
