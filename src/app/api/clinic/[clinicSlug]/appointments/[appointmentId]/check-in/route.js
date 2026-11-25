import { prisma } from "@/lib/db/prisma";
import { clinicRoute } from "@/lib/clinic-route";
import { ApiError, lockClinic } from "@/lib/owner-api";
import { findActiveAppointment } from "@/lib/appointment-api";

export const POST = clinicRoute(
  "appointments.check_in",
  async (_request, context, { clinicId }) => {
    const { appointmentId } = await context.params;
    const result = await prisma.$transaction(async (tx) => {
      await lockClinic(tx, clinicId);
      const appointment = await findActiveAppointment(clinicId, appointmentId, tx);
      const existingEntry = await tx.waitingPatient.findFirst({
        where: { clinicId, patientId: appointment.patientId, status: "WAITING", deletedAt: null },
        select: { id: true },
      });
      if (existingEntry) return { conflict: true };
      if (appointment.status !== "CONFIRMED") {
        throw new ApiError("Le rendez-vous doit être confirmé avant l’arrivée du patient.", 422);
      }
      const updated = await tx.appointment.update({
        where: { id: appointmentId },
        data: { status: "CHECKED_IN" },
        include: { patient: { include: { guardian: true } } },
      });
      const waitingEntry = await tx.waitingPatient.create({
        data: {
          clinicId,
          patientId: appointment.patientId,
          appointmentId,
          arrivedAt: new Date(),
          status: "WAITING",
        },
        include: { patient: { include: { guardian: true } }, appointment: true },
      });
      return { appointment: updated, waitingEntry };
    });
    if (result.conflict) {
      return Response.json({ message: "Ce patient est déjà en salle d'attente." }, { status: 409 });
    }
    return Response.json(result);
  },
);
