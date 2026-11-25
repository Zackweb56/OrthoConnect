import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { clinicRoute } from "@/lib/clinic-route";
import { ApiError, readJson } from "@/lib/owner-api";
import { findActivePatient, patientSearchWhere } from "@/lib/patient-api";
import {
  createAppointmentSchema,
  rejectOverlap,
  appointmentStatusValues,
  appointmentTypeValues,
} from "@/lib/appointment-api";

export const GET = clinicRoute(
  "appointments.view",
  async (request, _context, { clinicId }) => {
    const params = new URL(request.url).searchParams;
    const now = new Date();
    const today = new Date(now);
    today.setHours(0, 0, 0, 0);
    const defaultTo = new Date(today);
    defaultTo.setDate(defaultTo.getDate() + 7);
    const query = z.object({
      from: z.string().datetime({ offset: true }).optional(),
      to: z.string().datetime({ offset: true }).optional(),
      status: z.enum(["all", ...appointmentStatusValues]).default("all"),
      type: z.enum(["all", ...appointmentTypeValues]).default("all"),
      source: z.enum(["all", "PHONE", "WALK_IN", "PORTAL", "REFERRAL", "OTHER"]).default("all"),
      patientId: z.string().trim().optional(),
      search: z.string().trim().max(255).default(""),
      page: z.coerce.number().int().min(1).default(1),
      pageSize: z.coerce.number().int().min(1).max(100).default(50),
    }).parse(Object.fromEntries(params));

    const from = query.from ? new Date(query.from) : today;
    const to = query.to ? new Date(query.to) : defaultTo;
    const where = {
      clinicId,
      deletedAt: null,
      startAt: { gte: from, lte: to },
      ...(query.status !== "all" ? { status: query.status } : {}),
      ...(query.type !== "all" ? { type: query.type } : {}),
      ...(query.source !== "all" ? { source: query.source } : {}),
      ...(query.patientId ? { patientId: query.patientId } : {}),
      ...(query.search
        ? {
            patient: {
              is: {
                OR: [
                  { firstName: { contains: query.search } },
                  { lastName: { contains: query.search } },
                  { patientCode: { contains: query.search } },
                  { guardian: { is: { OR: [
                    { firstName: { contains: query.search } },
                    { lastName: { contains: query.search } },
                    { phonePrimary: { contains: query.search } },
                  ] } } },
                ],
              },
            },
          }
        : {}),
    };
    const [appointments, total] = await Promise.all([
      prisma.appointment.findMany({
        where,
        include: {
          patient: { include: { guardian: true } },
          sessions: { where: { deletedAt: null }, take: 1 },
        },
        orderBy: { startAt: "asc" },
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      prisma.appointment.count({ where }),
    ]);
    return Response.json({ appointments, page: query.page, pageSize: query.pageSize, total });
  },
);

export const POST = clinicRoute(
  "appointments.create",
  async (request, _context, { clinicId, session }) => {
    const input = await readJson(request, createAppointmentSchema);
    await findActivePatient(clinicId, input.patientId, prisma);
    const startAt = new Date(input.startAt);
    const endAt = new Date(startAt.getTime() + input.durationMinutes * 60_000);
    await rejectOverlap(prisma, clinicId, startAt, endAt);
    const appointment = await prisma.appointment.create({
      data: {
        clinicId,
        patientId: input.patientId,
        startAt,
        endAt,
        durationMinutes: input.durationMinutes,
        status: "SCHEDULED",
        type: input.type,
        source: input.source,
        notes: input.notes ?? null,
        createdById: session.user.id,
      },
      include: { patient: { include: { guardian: true } } },
    });
    return Response.json({ appointment }, { status: 201 });
  },
);
