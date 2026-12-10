import { prisma } from "@/lib/db/prisma";
import { clinicRoute } from "@/lib/clinic-route";
import { ApiError } from "@/lib/owner-api";

export const DELETE = clinicRoute("clinical_documents.create", async (_request, { params }, { clinicId, session }) => {
  const { documentId } = await params;
  const document = await prisma.clinicalDocument.findFirst({
    where: { id: documentId, clinicId, deletedAt: null },
    select: { id: true, status: true },
  });
  if (!document) throw new ApiError("Compte rendu introuvable.", 404);
  if (document.status !== "DRAFT") {
    throw new ApiError("Seuls les brouillons peuvent être supprimés.", 409);
  }
  const deleted = await prisma.clinicalDocument.updateMany({
    where: { id: documentId, clinicId, status: "DRAFT", deletedAt: null },
    data: { deletedAt: new Date(), deletedById: session.user.id },
  });
  if (!deleted.count) {
    throw new ApiError("Seuls les brouillons peuvent être supprimés.", 409);
  }
  return Response.json({ success: true });
});