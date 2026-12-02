import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { clinicRoute } from "@/lib/clinic-route";
import { ApiError, readJson } from "@/lib/owner-api";

const updatePackageSchema = z
  .object({
    name: z.string().trim().min(1, "Le nom du forfait est obligatoire.").max(191).optional(),
    description: z.string().trim().max(1000).nullable().optional(),
    sessionCount: z.coerce.number().int().min(1, "Le forfait doit contenir au moins 1 séance.").max(1000).optional(),
    price: z.coerce.number().min(0, "Le prix ne peut pas être négatif.").optional(),
    validityDays: z.coerce.number().int().min(1).max(3650).nullable().optional(),
    isActive: z.boolean().optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: "Modifiez au moins un champ.",
  });

export const PATCH = clinicRoute(
  "packages.update",
  async (request, context, { clinicId }) => {
    const { packageId } = await context.params;
    const existing = await prisma.therapyPackage.findFirst({
      where: { id: packageId, clinicId },
    });
    if (!existing) throw new ApiError("Forfait introuvable.", 404);

    const input = await readJson(request, updatePackageSchema);

    const updated = await prisma.therapyPackage.update({
      where: { id: packageId },
      data: {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.description !== undefined ? { description: input.description } : {}),
        ...(input.sessionCount !== undefined ? { sessionCount: input.sessionCount } : {}),
        ...(input.price !== undefined ? { price: input.price } : {}),
        ...(input.validityDays !== undefined ? { validityDays: input.validityDays } : {}),
        ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
      },
    });

    return Response.json({ package: updated });
  },
);

export const DELETE = clinicRoute(
  "packages.delete",
  async (_request, context, { clinicId }) => {
    const { packageId } = await context.params;
    const existing = await prisma.therapyPackage.findFirst({
      where: { id: packageId, clinicId },
      include: {
        _count: {
          select: { patientPackages: true },
        },
      },
    });
    if (!existing) throw new ApiError("Forfait introuvable.", 404);

    if (existing._count.patientPackages > 0) {
      throw new ApiError(
        "Ce forfait a déjà été souscrit par des patients et ne peut pas être supprimé. Vous pouvez le désactiver.",
        422,
      );
    }

    await prisma.therapyPackage.delete({
      where: { id: packageId },
    });

    return Response.json({ success: true });
  },
);
