import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { clinicRoute } from "@/lib/clinic-route";
import { ApiError, readJson } from "@/lib/owner-api";
import { findActiveAppointment } from "@/lib/appointment-api";

const schema = z.object({ reason: z.string().trim().max(5000).optional() }).strict();

export const POST = clinicRoute(
  "appointments.cancel",
  async (request, context, { clinicId, session }) => {
    const { appointmentId } = await context.params;
    const appointment = await findActiveAppointment(clinicId, appointmentId, prisma);
    if (["CANCELLED", "NO_SHOW", "COMPLETED"].includes(appointment.status)) {
      throw new ApiError("Ce rendez-vous ne peut pas être annulé.", 422);
    }
    const input = await readJson(request, schema);
    const updated = await prisma.appointment.update({
      where: { id: appointmentId },
      data: {
        status: "CANCELLED",
        cancelledById: session.user.id,
        cancellationReason: input.reason || null,
      },
      include: { patient: { include: { guardian: true } } },
    });
    return Response.json({ appointment: updated });
  },
);
