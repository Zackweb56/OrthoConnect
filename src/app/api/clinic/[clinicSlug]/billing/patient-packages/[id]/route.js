import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { clinicRoute } from "@/lib/clinic-route";
import { ApiError, readJson } from "@/lib/owner-api";

const updatePatientPackageSchema = z
  .object({
    agreedPrice: z.coerce.number().min(0, "Le prix ne peut pas être négatif.").optional(),
    discountAmount: z.coerce.number().min(0).nullable().optional(),
    sessionsIncluded: z.coerce.number().int().min(1).max(1000).optional(),
    status: z.enum(["ACTIVE", "EXHAUSTED", "EXPIRED", "SUSPENDED"]).optional(),
    expiresAt: z.coerce.date().nullable().optional(),
    notes: z.string().trim().max(5000).nullable().optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: "Modifiez au moins un champ.",
  });

export const PATCH = clinicRoute(
  "patient_packages.update",
  async (request, context, { clinicId }) => {
    const { id } = await context.params;
    const existing = await prisma.patientPackage.findFirst({
      where: { id, clinicId, deletedAt: null },
    });
    if (!existing) throw new ApiError("Forfait patient introuvable.", 404);

    const input = await readJson(request, updatePatientPackageSchema);
    const isSuspendOnly =
      input.status === "SUSPENDED" && Object.keys(input).length === 1;

    if (existing.sessionsConsumed > 0 && !isSuspendOnly) {
      throw new ApiError(
        "Un forfait déjà entamé ne peut pas être modifié. Vous pouvez l'ajuster ou le suspendre.",
        403,
      );
    }

    const data = {
      ...(input.agreedPrice !== undefined ? { agreedPrice: input.agreedPrice } : {}),
      ...(input.discountAmount !== undefined ? { discountAmount: input.discountAmount } : {}),
      ...(input.sessionsIncluded !== undefined ? { sessionsIncluded: input.sessionsIncluded } : {}),
      ...(input.status !== undefined ? { status: input.status } : {}),
      ...(input.expiresAt !== undefined ? { expiresAt: input.expiresAt } : {}),
      ...(input.notes !== undefined ? { notes: input.notes } : {}),
    };

    const result = await prisma.patientPackage.updateMany({
      where: {
        id,
        clinicId,
        deletedAt: null,
        ...(existing.sessionsConsumed === 0 ? { sessionsConsumed: 0 } : {}),
      },
      data,
    });
    if (result.count === 0) {
      const current = await prisma.patientPackage.findFirst({
        where: { id, clinicId, deletedAt: null },
        select: { id: true },
      });
      if (!current) throw new ApiError("Forfait patient introuvable.", 404);
      throw new ApiError(
        "Un forfait déjà entamé ne peut pas être modifié. Vous pouvez l'ajuster ou le suspendre.",
        403,
      );
    }

    const updated = await prisma.patientPackage.findFirst({
      where: { id, clinicId, deletedAt: null },
      include: { package: true, patient: true },
    });

    return Response.json({ patientPackage: updated });
  },
);

export const DELETE = clinicRoute(
  "patient_packages.delete",
  async (_request, context, { clinicId }) => {
    const { id } = await context.params;
    const existing = await prisma.patientPackage.findFirst({
      where: { id, clinicId, deletedAt: null },
    });
    if (!existing) throw new ApiError("Forfait patient introuvable.", 404);

    if (existing.sessionsConsumed > 0) {
      throw new ApiError(
        "Un forfait déjà entamé ne peut pas être supprimé. Veuillez le suspendre.",
        403,
      );
    }

    const result = await prisma.patientPackage.updateMany({
      where: { id, clinicId, deletedAt: null, sessionsConsumed: 0 },
      data: { deletedAt: new Date() },
    });
    if (result.count === 0) {
      const current = await prisma.patientPackage.findFirst({
        where: { id, clinicId, deletedAt: null },
        select: { id: true },
      });
      if (!current) throw new ApiError("Forfait patient introuvable.", 404);
      throw new ApiError(
        "Un forfait déjà entamé ne peut pas être supprimé. Veuillez le suspendre.",
        403,
      );
    }

    return Response.json({ success: true });
  },
);
