import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { clinicRoute } from "@/lib/clinic-route";
import { ApiError, readJson, lockClinic } from "@/lib/owner-api";
import { createPatientSchema, nextPatientCode, findActivePatient } from "@/lib/patient-api";

export const GET = clinicRoute(
  "waiting_list.view",
  async (request, _context, { clinicId }) => {
    const params = new URL(request.url).searchParams;
    const query = z.object({
      status: z.enum(["WAITING", "CALLED", "DONE", "CANCELLED", "all"]).default("WAITING"),
      patientId: z.string().trim().optional(),
    }).parse(Object.fromEntries(params));
    const entries = await prisma.waitingPatient.findMany({
      where: {
        clinicId,
        deletedAt: null,
        ...(query.status !== "all" ? { status: query.status } : {}),
        ...(query.patientId ? { patientId: query.patientId } : {}),
      },
      include: {
        patient: { include: { guardian: true } },
        appointment: { select: { id: true, startAt: true } },
      },
      orderBy: { arrivedAt: "asc" },
    });
    return Response.json({ entries });
  },
);

const createSchema = z.object({
  patientId: z.string().trim().min(1).optional(),
  patient: createPatientSchema.optional(),
  notes: z.string().trim().max(5000).nullable().optional(),
}).strict().refine((value) => value.patientId || value.patient, {
  message: "Sélectionnez un patient ou saisissez les informations d’un nouveau patient.",
});

export const POST = clinicRoute(
  "waiting_list.create",
  async (request, _context, { clinicId }) => {
    const input = await readJson(request, createSchema);
    const entry = await prisma.$transaction(async (tx) => {
      await lockClinic(tx, clinicId);
      let patientId = input.patientId;
      if (input.patient) {
        const payload = input.patient;
        let guardian;
        if (payload.existingGuardianId) {
          guardian = await tx.guardian.findFirst({
            where: { id: payload.existingGuardianId, clinicId, deletedAt: null },
          });
        } else {
          guardian = await tx.guardian.create({ data: { clinicId, ...payload.guardian } });
        }
        if (!guardian) throw new ApiError("Le tuteur sélectionné est introuvable.", 422);
        const patient = await tx.patient.create({
          data: {
            clinicId,
            guardianId: guardian.id,
            patientCode: await nextPatientCode(clinicId, tx),
            firstName: payload.firstName,
            lastName: payload.lastName,
            gender: payload.gender ?? null,
            birthDate: payload.birthDate ?? null,
            birthDateApprox: payload.birthDateApprox,
            status: "ACTIVE",
            notes: payload.notes ?? null,
            medicalProfile: { create: {} },
          },
        });
        patientId = patient.id;
      } else {
        await findActivePatient(clinicId, patientId, tx);
      }
      const existing = await tx.waitingPatient.findFirst({
        where: { clinicId, patientId, status: "WAITING", deletedAt: null },
        select: { id: true },
      });
      if (existing) {
        throw new ApiError("Ce patient est déjà en salle d'attente.", 409);
      }
      return tx.waitingPatient.create({
        data: {
          clinicId,
          patientId,
          status: "WAITING",
          notes: input.notes ?? null,
        },
        include: { patient: { include: { guardian: true } } },
      });
    });
    return Response.json({ entry }, { status: 201 });
  },
);
