import { prisma } from "@/lib/db/prisma";
import { clinicRoute } from "@/lib/clinic-route";
import { readJson } from "@/lib/owner-api";
import {
  findActivePatient,
  medicalProfileSchema,
} from "@/lib/patient-api";

export const GET = clinicRoute(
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

export const PUT = clinicRoute(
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
