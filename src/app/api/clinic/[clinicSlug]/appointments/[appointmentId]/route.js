import { prisma } from "@/lib/db/prisma";
import { clinicRoute } from "@/lib/clinic-route";
import { readJson } from "@/lib/owner-api";
import { ApiError } from "@/lib/owner-api";
import {
  findActiveAppointment,
  rejectOverlap,
  updateAppointmentSchema,
} from "@/lib/appointment-api";

export const GET = clinicRoute(
  "appointments.view",
  async (_request, context, { clinicId }) => {
    const { appointmentId } = await context.params;
    await findActiveAppointment(clinicId, appointmentId, prisma);
    const appointment = await prisma.appointment.findFirst({
      where: { id: appointmentId, clinicId, deletedAt: null },
      include: {
        patient: { include: { guardian: true } },
        sessions: { where: { deletedAt: null }, take: 1 },
      },
    });
    return Response.json({ appointment });
  },
);

export const PATCH = clinicRoute(
  "appointments.update",
  async (request, context, { clinicId }) => {
    const { appointmentId } = await context.params;
    const current = await findActiveAppointment(clinicId, appointmentId, prisma);
    const input = await readJson(request, updateAppointmentSchema);
    if (input.status && !["SCHEDULED", "CONFIRMED"].includes(current.status)) {
      throw new ApiError("Le statut ne peut être modifié que entre À venir et Confirmé.", 422);
    }
    if (input.status && current.status === "CONFIRMED" && input.status === "SCHEDULED") {
      // Allowed SCHEDULED <-> CONFIRMED.
    }
    const startAt = input.startAt ? new Date(input.startAt) : current.startAt;
    const durationMinutes = input.durationMinutes ?? current.durationMinutes;
    const endAt = new Date(startAt.getTime() + durationMinutes * 60_000);
    if (input.startAt || input.durationMinutes) {
      await rejectOverlap(prisma, clinicId, startAt, endAt, appointmentId);
    }
    const appointment = await prisma.appointment.update({
      where: { id: appointmentId },
      data: {
        ...(input.startAt ? { startAt } : {}),
        ...(input.durationMinutes ? { durationMinutes } : {}),
        endAt,
        ...(input.type ? { type: input.type } : {}),
        ...(input.notes !== undefined ? { notes: input.notes } : {}),
        ...(input.status ? { status: input.status } : {}),
      },
      include: { patient: { include: { guardian: true } } },
    });
    return Response.json({ appointment });
  },
);
