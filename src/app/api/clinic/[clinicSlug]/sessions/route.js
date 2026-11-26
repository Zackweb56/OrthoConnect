import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { clinicRoute } from "@/lib/clinic-route";
import { ApiError, readJson, lockClinic } from "@/lib/owner-api";
import { createPatientSchema, nextPatientCode, findActivePatient } from "@/lib/patient-api";
import { rejectActiveClinicSession } from "@/lib/session-api";

export const GET = clinicRoute(
  "sessions.view",
  async (request, _context, { clinicId }) => {
    const params = new URL(request.url).searchParams;
    const query = z.object({
      from: z.string().datetime({ offset: true }).optional(),
      to: z.string().datetime({ offset: true }).optional(),
      status: z.enum(["all", "IN_PROGRESS", "COMPLETED", "INTERRUPTED"]).default("all"),
      kind: z.enum(["all", "ASSESSMENT", "THERAPY", "CONSULTATION", "OTHER"]).default("all"),
      patientId: z.string().trim().optional(),
      unlinkedToAssessment: z.enum(["true", "false"]).optional(),
      page: z.coerce.number().int().min(1).default(1),
      pageSize: z.coerce.number().int().min(1).max(100).default(50),
    }).parse(Object.fromEntries(params));
    const where = {
      clinicId,
      deletedAt: null,
      ...(query.status !== "all" ? { status: query.status } : {}),
      ...(query.kind !== "all" ? { kind: query.kind } : {}),
      ...(query.patientId ? { patientId: query.patientId } : {}),
      ...(query.unlinkedToAssessment === "true" ? { assessmentSession: null } : {}),
      ...((query.from || query.to)
        ? { startedAt: {
            ...(query.from ? { gte: new Date(query.from) } : {}),
            ...(query.to ? { lte: new Date(query.to) } : {}),
          } }
        : {}),
    };
    const [sessions, total] = await Promise.all([
      prisma.session.findMany({
        where,
        include: {
          patient: { include: { guardian: true } },
          appointment: { select: { id: true, startAt: true, type: true, status: true } },
          _count: { select: { sessionNotes: { where: { deletedAt: null } } } },
        },
        orderBy: { startedAt: "asc" },
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      prisma.session.count({ where }),
    ]);
    return Response.json({ sessions, page: query.page, pageSize: query.pageSize, total });
  },
);

const walkInSchema = z.object({
  patientId: z.string().trim().min(1).optional(),
  patient: createPatientSchema.optional(),
  waitingPatientId: z.string().trim().min(1).optional(),
  startedAt: z.string().datetime({ offset: true }).optional(),
  kind: z.enum(["ASSESSMENT", "THERAPY", "CONSULTATION", "OTHER"]),
  billable: z.boolean().optional(),
  notes: z.string().trim().max(5000).nullable().optional(),
}).strict().refine((value) => value.patientId || value.patient, {
  message: "Sélectionnez un patient ou saisissez les informations d’un nouveau patient.",
});

export const POST = clinicRoute(
  "sessions.create",
  async (request, _context, { clinicId }) => {
    const input = await readJson(request, walkInSchema);
    const session = await prisma.$transaction(async (tx) => {
      await lockClinic(tx, clinicId);
      await rejectActiveClinicSession(tx, clinicId);
      let waitingEntry = null;
      if (input.waitingPatientId) {
        waitingEntry = await tx.waitingPatient.findFirst({
          where: {
            id: input.waitingPatientId,
            clinicId,
            deletedAt: null,
            status: "WAITING",
          },
          include: { patient: { select: { id: true } } },
        });
        if (!waitingEntry) {
          throw new ApiError("Cette entrée de salle d'attente n'est pas disponible.", 409);
        }
        if (input.patientId && input.patientId !== waitingEntry.patientId) {
          throw new ApiError("Le patient ne correspond pas à l'entrée de salle d'attente.", 422);
        }
      }
      let patientId = input.patientId;
      if (input.patient) {
        const payload = input.patient;
        let guardian;
        if (payload.existingGuardianId) {
          guardian = await tx.guardian.findFirst({
            where: { id: payload.existingGuardianId, clinicId, deletedAt: null },
          });
        } else {
          guardian = await tx.guardian.create({
            data: { clinicId, ...payload.guardian },
          });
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
      if (waitingEntry) patientId = waitingEntry.patientId;
      const created = await tx.session.create({
        data: {
          clinicId,
          patientId,
          appointmentId: null,
          startedAt: input.startedAt ? new Date(input.startedAt) : new Date(),
          kind: input.kind,
          status: "IN_PROGRESS",
          billable: input.billable ?? true,
          notes: input.notes ?? null,
        },
        include: { patient: { include: { guardian: true } }, appointment: true },
      });
      if (waitingEntry) {
        await tx.waitingPatient.update({
          where: { id: waitingEntry.id },
          data: { status: "CALLED", calledAt: new Date(), sessionId: created.id },
        });
      }
      return created;
    });
    return Response.json({ session }, { status: 201 });
  },
);
