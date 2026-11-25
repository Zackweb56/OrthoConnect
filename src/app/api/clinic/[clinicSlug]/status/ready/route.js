import { clinicRoute } from "@/lib/clinic-route";
import { ApiError } from "@/lib/owner-api";
import { prisma } from "@/lib/db/prisma";
import { broadcastToClinic } from "@/lib/pusher";

export const POST = clinicRoute(
  "sessions.complete",
  async (_request, _context, { clinicId, membership }) => {
    if (membership.role !== "clinic_admin") {
      throw new ApiError("Seul l’administrateur du cabinet peut signaler sa disponibilité.", 403);
    }
    await prisma.clinic.update({
      where: { id: clinicId },
      data: { specialistReadyAt: new Date() },
    });
    await broadcastToClinic(clinicId, "specialist_ready", {});
    return Response.json({ ok: true });
  },
);
