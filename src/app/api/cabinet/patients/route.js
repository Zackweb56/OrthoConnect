import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { cabinetRoute } from "@/lib/cabinet-api";
import { ApiError, lockClinic, readJson } from "@/lib/owner-api";
import {
  createPatientSchema,
  nextPatientCode,
  parsePatientListQuery,
  patientSearchWhere,
} from "@/lib/patient-api";

export const GET = cabinetRoute("patients.view", async (request, _context, { clinicId }) => {
  const query = parsePatientListQuery(new URL(request.url).searchParams);
  const where = {
    clinicId,
    deletedAt: null,
    ...(query.status === "all" ? {} : { status: query.status }),
    ...patientSearchWhere(query.search),
  };
  const [patients, total] = await Promise.all([
    prisma.patient.findMany({
      where,
      include: {
        guardian: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            phonePrimary: true,
          },
        },
      },
      orderBy: [{ lastName: "asc" }, { firstName: "asc" }, { id: "asc" }],
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    }),
    prisma.patient.count({ where }),
  ]);
  return Response.json({ patients, page: query.page, pageSize: query.pageSize, total });
});

export const POST = cabinetRoute(
  "patients.create",
  async (request, _context, { clinicId }) => {
    const input = await readJson(request, createPatientSchema);

    for (let attempt = 0; attempt < 3; attempt += 1) {
      try {
        const patient = await prisma.$transaction(async (tx) => {
          await lockClinic(tx, clinicId);
          let guardian;
          if (input.existingGuardianId) {
            guardian = await tx.guardian.findFirst({
              where: {
                id: input.existingGuardianId,
                clinicId,
                deletedAt: null,
              },
              select: { id: true },
            });
            if (!guardian) {
              throw new ApiError("Le tuteur sélectionné est introuvable.", 422, {
                fieldErrors: {
                  existingGuardianId: ["Sélectionnez un tuteur de ce cabinet."],
                },
              });
            }
          } else {
            const duplicateGuardian = await tx.guardian.findFirst({
              where: {
                clinicId,
                deletedAt: null,
                firstName: input.guardian.firstName,
                lastName: input.guardian.lastName,
                phonePrimary: input.guardian.phonePrimary,
              },
              select: { id: true },
            });
            if (duplicateGuardian) {
              throw new ApiError(
                "Un tuteur avec ces informations existe déjà. Recherchez-le et sélectionnez-le dans « Utiliser un tuteur existant ».",
                422,
                {
                  fieldErrors: {
                    "guardian.phonePrimary": [
                      "Un tuteur existe déjà avec ce prénom, ce nom et ce téléphone.",
                    ],
                  },
                },
              );
            }
            guardian = await tx.guardian.create({
              data: { clinicId, ...input.guardian },
              select: { id: true },
            });
          }

          const createdPatient = await tx.patient.create({
            data: {
              clinicId,
              guardianId: guardian.id,
              patientCode: await nextPatientCode(clinicId, tx),
              firstName: input.firstName,
              lastName: input.lastName,
              gender: input.gender ?? null,
              birthDate: input.birthDate ?? null,
              birthDateApprox: input.birthDateApprox,
              status: "ACTIVE",
              notes: input.notes ?? null,
              medicalProfile: { create: {} },
            },
            include: { guardian: true },
          });
          return createdPatient;
        });
        return Response.json({ patient }, { status: 201 });
      } catch (error) {
        if (error?.code !== "P2002" || attempt === 2) throw error;
      }
    }

    throw new ApiError("Impossible de générer un code patient unique.", 409);
  },
);
