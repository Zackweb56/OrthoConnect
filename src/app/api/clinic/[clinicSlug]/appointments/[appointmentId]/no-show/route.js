import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { clinicRoute } from "@/lib/clinic-route";
import { ApiError, lockClinic, readJson } from "@/lib/owner-api";
import { findActiveAppointment } from "@/lib/appointment-api";

const schema = z.object({ reason: z.string().trim().max(5000).optional() }).strict();

export const POST = clinicRoute(
  "appointments.mark_no_show",
  async (request, context, { clinicId }) => {
    const { appointmentId } = await context.params;
    const input = await readJson(request, schema);
    const updated = await prisma.$transaction(async (tx) => {
      await lockClinic(tx, clinicId);
      const appointment = await findActiveAppointment(clinicId, appointmentId, tx);
      if (!["SCHEDULED", "CONFIRMED", "CHECKED_IN"].includes(appointment.status)) {
        throw new ApiError("Seul un rendez-vous prévu, confirmé ou en salle d'attente peut être marqué absent.", 422);
      }
      if (appointment.status === "CHECKED_IN") {
        await tx.waitingPatient.updateMany({
          where: {
            appointmentId,
            clinicId,
            status: "WAITING",
            deletedAt: null,
          },
          data: { status: "CANCELLED" },
        });
      }
      return tx.appointment.update({
        where: { id: appointmentId },
        data: { status: "NO_SHOW", cancellationReason: input.reason || null },
        include: { patient: { include: { guardian: true } } },
      });
    });
    return Response.json({ appointment: updated });
  },
);
