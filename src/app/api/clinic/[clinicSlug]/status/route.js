import { prisma } from "@/lib/db/prisma";
import { clinicRoute } from "@/lib/clinic-route";

export const GET = clinicRoute(
  "appointments.view",
  async (_request, _context, { clinicId }) => {
    const clinic = await prisma.clinic.findUnique({
      where: { id: clinicId },
      select: { specialistReadyAt: true },
    });
    return Response.json({ isReadyForNext: Boolean(clinic?.specialistReadyAt) });
  },
);
