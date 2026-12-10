import { prisma } from "@/lib/db/prisma";
import { clinicRoute } from "@/lib/clinic-route";
import { ApiError } from "@/lib/owner-api";

export const DELETE = clinicRoute(
  "waiting_list.cancel",
  async (_request, context, { clinicId, session }) => {
    const { entryId } = await context.params;
    const entry = await prisma.waitingPatient.findFirst({
      where: { id: entryId, clinicId, deletedAt: null },
      select: { id: true, status: true },
    });
    if (!entry) throw new ApiError("Entrée de salle d'attente introuvable.", 404);
    if (entry.status !== "WAITING") {
      throw new ApiError("Cette entrée de salle d'attente ne peut plus être annulée.", 409);
    }
    await prisma.waitingPatient.update({
      where: { id: entryId },
      data: { deletedAt: new Date(), deletedById: session.user.id },
    });
    return Response.json({ success: true });
  },
);
