import { prisma } from "@/lib/db/prisma";
import { cabinetRoute } from "@/lib/cabinet-api";
import { ApiError, readJson } from "@/lib/owner-api";
import { hasPermission } from "@/lib/permissions";
import {
  findActivePatient,
  updatePatientSchema,
} from "@/lib/patient-api";

export const GET = cabinetRoute(
  "patients.view",
  async (_request, { params }, { clinicId, session }) => {
    const { patientId } = await params;
    await findActivePatient(clinicId, patientId, prisma);
    const canViewDocuments = await hasPermission(
      session,
      "patients.documents.view",
      prisma,
    );
    const patient = await prisma.patient.findFirst({
      where: { id: patientId, clinicId, deletedAt: null },
      include: {
        guardian: true,
        medicalProfile: true,
        ...(canViewDocuments
          ? {
              documents: {
                where: { clinicId, deletedAt: null },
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
              },
            }
          : {}),
      },
    });
    return Response.json({ patient });
  },
);

export const PATCH = cabinetRoute(
  "patients.update",
  async (request, { params }, { clinicId }) => {
    const { patientId } = await params;
    await findActivePatient(clinicId, patientId, prisma);
    const input = await readJson(request, updatePatientSchema);
    const patient = await prisma.patient.update({
      where: { id: patientId },
      data: input,
      include: { guardian: true },
    });
    return Response.json({ patient });
  },
);

export const DELETE = cabinetRoute(
  "patients.delete",
  async (_request, { params }, { clinicId, session }) => {
    const { patientId } = await params;
    const patient = await prisma.patient.findFirst({
      where: { id: patientId, clinicId, deletedAt: null },
      select: { id: true },
    });
    if (!patient) throw new ApiError("Patient introuvable.", 404);
    await prisma.patient.update({
      where: { id: patientId },
      data: { deletedAt: new Date(), deletedById: session.user.id },
    });
    return Response.json({ success: true });
  },
);
