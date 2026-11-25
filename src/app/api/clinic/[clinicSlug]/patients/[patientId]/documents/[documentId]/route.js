import { prisma } from "@/lib/db/prisma";
import { clinicRoute } from "@/lib/clinic-route";
import { ApiError, readJson } from "@/lib/owner-api";
import {
  findActivePatient,
  updateDocumentSchema,
} from "@/lib/patient-api";

export const PATCH = clinicRoute(
  "patients.update",
  async (request, { params }, { clinicId }) => {
    const { patientId, documentId } = await params;
    await findActivePatient(clinicId, patientId, prisma);
    const input = await readJson(request, updateDocumentSchema);
    const document = await prisma.patientDocument.findFirst({
      where: {
        id: documentId,
        patientId,
        clinicId,
        deletedAt: null,
      },
      select: { id: true },
    });
    if (!document) throw new ApiError("Document introuvable.", 404);
    const updatedDocument = await prisma.patientDocument.update({
      where: { id: documentId },
      data: input,
      select: {
        id: true,
        kind: true,
        fileName: true,
        mimeType: true,
        sizeBytes: true,
        visibleToGuardian: true,
        notes: true,
        createdAt: true,
        updatedAt: true,
      },
    });
    return Response.json({ document: updatedDocument });
  },
);

export const DELETE = clinicRoute(
  "patients.documents.delete",
  async (_request, { params }, { clinicId, session }) => {
    const { patientId, documentId } = await params;
    await findActivePatient(clinicId, patientId, prisma);
    const document = await prisma.patientDocument.findFirst({
      where: {
        id: documentId,
        patientId,
        clinicId,
        deletedAt: null,
      },
      select: { id: true },
    });
    if (!document) throw new ApiError("Document introuvable.", 404);
    await prisma.patientDocument.update({
      where: { id: documentId },
      data: { deletedAt: new Date(), deletedById: session.user.id },
    });
    return Response.json({ success: true });
  },
);
