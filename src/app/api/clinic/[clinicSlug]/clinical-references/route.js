import { prisma } from "@/lib/db/prisma";
import { clinicRoute } from "@/lib/clinic-route";
import { hasPermission } from "@/lib/permissions";
import { ApiError } from "@/lib/owner-api";

export const GET = clinicRoute(
  null,
  async (_request, _context, { clinicId, session }) => {
    const canViewReferences = await hasPermission(session, "clinical_references.view", prisma);
    const canManageGoals = await hasPermission(session, "therapy_goals.manage", prisma);
    if (!canViewReferences && !canManageGoals) {
      throw new ApiError("Vous n’avez pas la permission requise.", 403);
    }
    const domains = await prisma.clinicalDomain.findMany({
      where: { OR: [{ clinicId: null }, { clinicId }] },
      include: {
        difficulties: {
          where: { OR: [{ clinicId: null }, { clinicId }] },
          orderBy: { label: "asc" },
        },
        skills: {
          where: { OR: [{ clinicId: null }, { clinicId }] },
          orderBy: { label: "asc" },
        },
      },
      orderBy: [{ order: "asc" }, { label: "asc" }],
    });
    return Response.json({ domains });
  },
);
