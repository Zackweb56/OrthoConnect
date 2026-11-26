import { prisma } from "@/lib/db/prisma";
import { clinicRoute } from "@/lib/clinic-route";
import { ApiError } from "@/lib/owner-api";

export const PATCH = clinicRoute("clinical_documents.finalize", async (_request, { params }, { clinicId, session }) => {
  const { documentId } = await params;
  const document = await prisma.clinicalDocument.findFirst({
    where: { id: documentId, clinicId, deletedAt: null },
    select: { id: true, status: true, assessmentId: true },
  });
  if (!document) throw new ApiError("Compte rendu introuvable.", 404);
  const updated = await prisma.$transaction(async (tx) => {
    const clinicalDocument = await tx.clinicalDocument.update({
      where: { id: documentId },
      data: { status: "FINALIZED", finalizedAt: new Date(), finalizedById: session.user.id },
    });
    if (document.assessmentId) {
      await tx.assessment.update({
        where: { id: document.assessmentId },
        data: { status: "FINALIZED", finalizedAt: new Date(), updatedById: session.user.id },
      });
    }
    return clinicalDocument;
  });
  return Response.json({ document: updated });
});
