import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { clinicRoute } from "@/lib/clinic-route";
import { readJson } from "@/lib/owner-api";

const packageSchema = z.object({
  name: z.string().trim().min(1, "Le nom du forfait est obligatoire.").max(191),
  description: z.string().trim().max(1000).nullable().optional(),
  sessionCount: z.coerce.number().int().min(1, "Le forfait doit contenir au moins 1 séance.").max(1000),
  price: z.coerce.number().min(0, "Le prix ne peut pas être négatif."),
  validityDays: z.coerce.number().int().min(1).max(3650).nullable().optional(),
  isActive: z.boolean().optional(),
});

export const GET = clinicRoute(
  "packages.view",
  async (request, _context, { clinicId }) => {
    const { searchParams } = new URL(request.url);
    const activeOnly = searchParams.get("activeOnly") === "true";

    const packages = await prisma.therapyPackage.findMany({
      where: {
        clinicId,
        ...(activeOnly ? { isActive: true } : {}),
      },
      include: {
        _count: {
          select: { patientPackages: true },
        },
      },
      orderBy: [{ isActive: "desc" }, { name: "asc" }],
    });

    return Response.json({ packages });
  },
);

export const POST = clinicRoute(
  "packages.create",
  async (request, _context, { clinicId }) => {
    const input = await readJson(request, packageSchema);

    const therapyPackage = await prisma.therapyPackage.create({
      data: {
        clinicId,
        name: input.name,
        description: input.description ?? null,
        sessionCount: input.sessionCount,
        price: input.price,
        validityDays: input.validityDays ?? null,
        isActive: input.isActive ?? true,
      },
    });

    return Response.json({ package: therapyPackage }, { status: 201 });
  },
);
