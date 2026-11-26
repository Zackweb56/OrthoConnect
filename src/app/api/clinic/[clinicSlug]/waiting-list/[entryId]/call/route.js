import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { clinicRoute } from "@/lib/clinic-route";
import { ApiError, lockClinic } from "@/lib/owner-api";
import { rejectActiveClinicSession } from "@/lib/session-api";
import { broadcastToClinic } from "@/lib/pusher";

export const POST = clinicRoute(
  "waiting_list.call",
  async (request, context, { clinicId }) => {
    const { entryId } = await context.params;
    const body = await request.json().catch(() => ({}));
    const input = z.object({
      kind: z.enum(["ASSESSMENT", "THERAPY", "CONSULTATION", "OTHER"]).default("CONSULTATION"),
      billable: z.boolean().default(true),
    }).parse(body);
    const result = await prisma.$transaction(async (tx) => {
      await lockClinic(tx, clinicId);
      await rejectActiveClinicSession(tx, clinicId);
      const entry = await tx.waitingPatient.findFirst({
        where: { id: entryId, clinicId, deletedAt: null },
        include: { appointment: { select: { type: true } } },
      });
      if (!entry) throw new ApiError("Entrée de salle d'attente introuvable.", 404);
      if (entry.status !== "WAITING") {
        throw new ApiError("Cette entrée n'est plus en attente.", 409);
      }
      if (entry.appointmentId) {
        const appointment = await tx.appointment.updateMany({
          where: { id: entry.appointmentId, clinicId, deletedAt: null },
          data: { status: "CHECKED_IN" },
        });
        if (appointment.count !== 1) {
          throw new ApiError("Le rendez-vous associé à cette entrée est introuvable.", 409);
        }
      }
      const now = new Date();
      const created = await tx.session.create({
        data: {
          clinicId,
          patientId: entry.patientId,
          appointmentId: entry.appointmentId,
          startedAt: now,
          kind: entry.appointment
            ? ({
                ASSESSMENT_SESSION: "ASSESSMENT",
                THERAPY_SESSION: "THERAPY",
                INITIAL_CONSULTATION: "CONSULTATION",
                FOLLOW_UP: "CONSULTATION",
                OTHER: "OTHER",
              }[entry.appointment.type] ?? input.kind)
            : input.kind,
          status: "IN_PROGRESS",
          billable: input.billable,
          notes: entry.notes,
        },
        include: { patient: { include: { guardian: true } }, appointment: true },
      });
      const updatedEntry = await tx.waitingPatient.update({
        where: { id: entryId },
        data: { status: "CALLED", calledAt: now, sessionId: created.id },
        include: { patient: { include: { guardian: true } } },
      });
      await tx.clinic.update({
        where: { id: clinicId },
        data: { specialistReadyAt: null },
      });
      return { session: created, entry: updatedEntry };
    });
    await broadcastToClinic(clinicId, "session_started", {});
    return Response.json(result);
  },
);
