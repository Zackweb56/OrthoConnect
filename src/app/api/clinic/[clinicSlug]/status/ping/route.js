import { clinicRoute } from "@/lib/clinic-route";
import { ApiError } from "@/lib/owner-api";
import { broadcastToClinic } from "@/lib/pusher";

export const POST = clinicRoute(
  null,
  async (_request, _context, { clinicId, membership }) => {
    if (membership.role !== "clinic_admin") {
      throw new ApiError("Seul l’administrateur du cabinet peut appeler le praticien.", 403);
    }
    await broadcastToClinic(clinicId, "specialist_ping", {});
    return Response.json({ ok: true });
  },
);
