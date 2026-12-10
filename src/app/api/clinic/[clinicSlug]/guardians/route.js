import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { clinicRoute } from "@/lib/clinic-route";

const searchSchema = z.string().trim().max(100).default("");

export const GET = clinicRoute(
  "patients.view",
  async (request, _context, { clinicId }) => {
    const search = searchSchema.parse(
      new URL(request.url).searchParams.get("search") ?? "",
    );
    const guardians = await prisma.guardian.findMany({
      where: {
        clinicId,
        deletedAt: null,
        ...(search
          ? {
              OR: [
                { firstName: { contains: search } },
                { lastName: { contains: search } },
                { phonePrimary: { contains: search } },
                { phoneSecondary: { contains: search } },
              ],
            }
          : {}),
      },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        relationship: true,
        phonePrimary: true,
        phoneSecondary: true,
      },
      orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
      take: 10,
    });
    return Response.json({ guardians });
  },
);
