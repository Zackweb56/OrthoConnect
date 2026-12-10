import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { clinicRoute } from "@/lib/clinic-route";
import { ApiError, readJson } from "@/lib/owner-api";
import { hasPermission } from "@/lib/permissions";

const transactionSchema = z.object({
  type: z.enum(["PURCHASE", "CONSUMPTION", "ADJUSTMENT", "EXPIRY", "REFUND"]),
  deltaSessions: z.coerce.number().int().min(-1000).max(1000).refine((val) => val !== 0, {
    message: "Le nombre de séances ne peut pas être zéro.",
  }),
  sessionId: z.string().trim().min(1).nullable().optional(),
  notes: z.string().trim().max(5000).nullable().optional(),
}).superRefine((value, context) => {
  if (value.type === "ADJUSTMENT" && !value.notes?.trim()) {
    context.addIssue({
      code: "custom",
      path: ["notes"],
      message: "Veuillez indiquer la raison de cet ajustement.",
    });
  }
});

export const POST = clinicRoute(
  null,
  async (request, context, { clinicId, session: authSession }) => {
    const { id } = await context.params;
    const input = await readJson(request, transactionSchema);

    // Vérification des permissions selon le type de transaction
    if (input.type === "CONSUMPTION") {
      const canConsume = await hasPermission(authSession, "patient_packages.consume", prisma);
      if (!canConsume) throw new ApiError("Permission refusée pour consommer un forfait.", 403);
    } else {
      const canUpdate = await hasPermission(authSession, "patient_packages.update", prisma);
      if (!canUpdate) throw new ApiError("Permission refusée pour ajuster un forfait.", 403);
    }

    const patientPackage = await prisma.patientPackage.findFirst({
      where: { id, clinicId, deletedAt: null },
    });
    if (!patientPackage) throw new ApiError("Forfait patient introuvable.", 404);

    let recordedDelta = input.deltaSessions;
    let consumedChange = 0;
    let includedChange = 0;

    if (input.type === "CONSUMPTION") {
      // Pour une consommation, chaque séance consommée incrémente sessionsConsumed
      consumedChange = Math.abs(input.deltaSessions);
      recordedDelta = -consumedChange;
    } else if (input.type === "REFUND") {
      // Pour un remboursement / annulation de consommation
      consumedChange = -Math.abs(input.deltaSessions);
      recordedDelta = Math.abs(input.deltaSessions);
    } else if (input.type === "ADJUSTMENT") {
      // Un ajustement positif ajoute des séances incluses au forfait.
      // Un ajustement négatif retire des séances encore disponibles.
      if (input.deltaSessions > 0) {
        includedChange = input.deltaSessions;
        recordedDelta = input.deltaSessions;
      } else {
        consumedChange = Math.abs(input.deltaSessions);
        recordedDelta = input.deltaSessions;
      }
    }

    const nextConsumed = Math.max(0, patientPackage.sessionsConsumed + consumedChange);
    const nextIncluded = patientPackage.sessionsIncluded + includedChange;
    if (nextIncluded > 1000) {
      throw new ApiError(
        "Le forfait ne peut pas dépasser 1 000 séances incluses.",
        422,
      );
    }
    if (nextIncluded < nextConsumed) {
      throw new ApiError(
        "Le nombre de séances incluses ne peut pas être inférieur aux séances déjà consommées.",
        422,
      );
    }
    let nextStatus = patientPackage.status;

    if (nextConsumed >= nextIncluded) {
      if (patientPackage.status === "ACTIVE") {
        nextStatus = "EXHAUSTED";
      }
    } else if (patientPackage.status === "EXHAUSTED" && nextConsumed < nextIncluded) {
      nextStatus = "ACTIVE";
    }

    const result = await prisma.$transaction(async (tx) => {
      const transaction = await tx.packageTransaction.create({
        data: {
          patientPackageId: id,
          type: input.type,
          deltaSessions: recordedDelta,
          sessionId: input.sessionId ?? null,
          notes: input.notes ?? (input.type === "CONSUMPTION" ? "Séance déduite" : null),
          recordedById: authSession.user.id,
        },
      });

      // Si une séance est liée, mettre à jour la séance
      if (input.sessionId) {
        await tx.session.update({
          where: { id: input.sessionId },
          data: {
            billable: false,
            patientPackageId: id,
          },
        });
      }

      const updatedPackage = await tx.patientPackage.update({
        where: { id },
        data: {
          sessionsConsumed: nextConsumed,
          sessionsIncluded: nextIncluded,
          status: nextStatus,
        },
        include: {
          package: true,
          patient: true,
          transactions: {
            orderBy: { recordedAt: "desc" },
            include: {
              session: true,
              recordedBy: { select: { id: true, name: true } },
            },
          },
        },
      });

      return { transaction, patientPackage: updatedPackage };
    });

    return Response.json(result, { status: 201 });
  },
);
