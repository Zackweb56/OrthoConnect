import { prisma } from "@/lib/db/prisma";
import { clinicRoute } from "@/lib/clinic-route";
import { ApiError, lockClinic } from "@/lib/owner-api";

export const POST = clinicRoute(
  "waiting_list.cancel",
  async (_request, context, { clinicId }) => {
    const { entryId } = await context.params;
    const updated = await prisma.$transaction(async (tx) => {
      await lockClinic(tx, clinicId);
      const entry = await tx.waitingPatient.findFirst({
        where: { id: entryId, clinicId, deletedAt: null },
      });
      if (!entry) throw new ApiError("Entrée de salle d'attente introuvable.", 404);
      if (entry.status !== "WAITING") {
        throw new ApiError("Cette entrée de salle d'attente ne peut plus être annulée.", 409);
      }
      if (entry.appointmentId) {
        const appointment = await tx.appointment.updateMany({
          where: { id: entry.appointmentId, clinicId, deletedAt: null },
          data: { status: "CANCELLED" },
        });
        if (appointment.count !== 1) {
          throw new ApiError("Le rendez-vous associé à cette entrée est introuvable.", 409);
        }
      }
      return tx.waitingPatient.update({
        where: { id: entryId },
        data: { status: "CANCELLED" },
        include: { patient: { include: { guardian: true } } },
      });
    });
    return Response.json({ entry: updated });
  },
);
