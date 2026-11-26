import { prisma } from "@/lib/db/prisma";
import { clinicRoute } from "@/lib/clinic-route";

export const GET = clinicRoute(
  "clinical_references.view",
  async (_request, _context, { clinicId }) => {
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
