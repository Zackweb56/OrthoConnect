import { prisma } from "@/lib/db/prisma";
import { cabinetRoute } from "@/lib/cabinet-api";
import { readJson } from "@/lib/owner-api";
import {
  findActivePatient,
  medicalProfileSchema,
} from "@/lib/patient-api";

export const GET = cabinetRoute(
  "patients.view",
  async (_request, { params }, { clinicId }) => {
    const { patientId } = await params;
    await findActivePatient(clinicId, patientId, prisma);
    const medicalProfile = await prisma.patientMedicalProfile.findUnique({
      where: { patientId },
    });
    return Response.json({ medicalProfile });
  },
);

export const PUT = cabinetRoute(
  "patients.update",
  async (request, { params }, { clinicId }) => {
    const { patientId } = await params;
    await findActivePatient(clinicId, patientId, prisma);
    const input = await readJson(request, medicalProfileSchema);
    const medicalProfile = await prisma.patientMedicalProfile.upsert({
      where: { patientId },
      create: { patientId, ...input },
      update: input,
    });
    return Response.json({ medicalProfile });
  },
);
