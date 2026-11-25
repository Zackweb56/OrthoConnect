import { prisma } from "@/lib/db/prisma";
import { clinicRoute } from "@/lib/clinic-route";
import { ApiError, lockClinic } from "@/lib/owner-api";
import { broadcastToClinic } from "@/lib/pusher";

export const POST = clinicRoute(
  "sessions.complete",
  async (_request, context, { clinicId }) => {
    const { sessionId } = await context.params;
    const updated = await prisma.$transaction(async (tx) => {
      await lockClinic(tx, clinicId);
      const session = await tx.session.findFirst({
        where: { id: sessionId, clinicId, deletedAt: null },
      });
      if (!session) throw new ApiError("Séance introuvable.", 404);
      if (session.status !== "IN_PROGRESS") {
        throw new ApiError("Seule une séance en cours peut être terminée.", 422);
      }
      const endedAt = new Date();
      const durationMinutes = Math.round((endedAt.getTime() - session.startedAt.getTime()) / 60_000);
      const completed = await tx.session.update({
        where: { id: sessionId },
        data: { status: "COMPLETED", endedAt, durationMinutes },
        include: { patient: { include: { guardian: true } }, appointment: true },
      });
      if (session.appointmentId) {
        await tx.appointment.updateMany({
          where: { id: session.appointmentId, clinicId, deletedAt: null },
          data: { status: "COMPLETED" },
        });
      }
      await tx.waitingPatient.updateMany({
        where: { sessionId, clinicId, deletedAt: null, status: "CALLED" },
        data: { status: "DONE" },
      });
      await tx.clinic.update({
        where: { id: clinicId },
        data: { specialistReadyAt: null },
      });
      return completed;
    });
    await broadcastToClinic(clinicId, "session_completed", {});
    return Response.json({ session: updated });
  },
);
