import { prisma } from "@/lib/db/prisma";
import { cabinetRoute } from "@/lib/cabinet-api";
import { ApiError, readJson } from "@/lib/owner-api";
import {
  findActivePatient,
  updateGuardianSchema,
} from "@/lib/patient-api";

export const GET = cabinetRoute(
  "patients.view",
  async (_request, { params }, { clinicId }) => {
    const { patientId } = await params;
    const patient = await findActivePatient(clinicId, patientId, prisma);
    const guardian = await prisma.guardian.findFirst({
      where: { id: patient.guardianId, clinicId, deletedAt: null },
    });
    if (!guardian) throw new ApiError("Tuteur introuvable.", 404);
    return Response.json({ guardian });
  },
);

export const PATCH = cabinetRoute(
  "patients.update",
  async (request, { params }, { clinicId }) => {
    const { patientId } = await params;
    const patient = await findActivePatient(clinicId, patientId, prisma);
    const input = await readJson(request, updateGuardianSchema);
    const guardian = await prisma.guardian.findFirst({
      where: {
        id: patient.guardianId,
        clinicId,
        deletedAt: null,
      },
      select: { id: true },
    });
    if (!guardian) throw new ApiError("Tuteur introuvable.", 404);
    const updatedGuardian = await prisma.guardian.update({
      where: { id: guardian.id },
      data: input,
    });
    return Response.json({ guardian: updatedGuardian });
  },
);
