import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { clinicRoute } from "@/lib/clinic-route";
import { ApiError, readJson } from "@/lib/owner-api";

const createPatientPackageSchema = z.object({
  patientId: z.string().trim().min(1, "Le patient est obligatoire."),
  packageId: z.string().trim().min(1).nullable().optional(),
  agreedPrice: z.coerce.number().min(0, "Le prix convenu ne peut pas être négatif."),
  discountAmount: z.coerce.number().min(0).nullable().optional(),
  sessionsIncluded: z.coerce.number().int().min(1, "Le forfait doit inclure au moins 1 séance.").max(1000),
  expiresAt: z.coerce.date().nullable().optional(),
  notes: z.string().trim().max(5000).nullable().optional(),
  initialPaymentAmount: z.coerce.number().min(0).optional(),
  initialPaymentMethod: z.enum(["CASH", "CARD", "TRANSFER", "CHECK"]).optional(),
});

export const GET = clinicRoute(
  "patient_packages.view",
  async (request, _context, { clinicId }) => {
    const { searchParams } = new URL(request.url);
    const patientId = searchParams.get("patientId");

    const patientPackages = await prisma.patientPackage.findMany({
      where: {
        clinicId,
        deletedAt: null,
        ...(patientId ? { patientId } : {}),
      },
      include: {
        patient: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            patientCode: true,
          },
        },
        package: {
          select: {
            id: true,
            name: true,
            sessionCount: true,
          },
        },
        payments: {
          select: {
            id: true,
            amount: true,
            method: true,
            paidAt: true,
            notes: true,
          },
          orderBy: { paidAt: "desc" },
        },
        transactions: {
          orderBy: { recordedAt: "desc" },
          include: {
            session: {
              select: {
                id: true,
                startedAt: true,
                kind: true,
              },
            },
            recordedBy: {
              select: {
                id: true,
                name: true,
              },
            },
          },
        },
        _count: {
          select: { sessions: true },
        },
      },
      orderBy: { purchasedAt: "desc" },
    });

    return Response.json({ patientPackages });
  },
);

export const POST = clinicRoute(
  "patient_packages.create",
  async (request, _context, { clinicId, session: authSession }) => {
    const input = await readJson(request, createPatientPackageSchema);

    const patient = await prisma.patient.findFirst({
      where: { id: input.patientId, clinicId, deletedAt: null },
      select: { id: true },
    });
    if (!patient) throw new ApiError("Patient introuvable.", 404);

    let templatePackage = null;
    if (input.packageId) {
      templatePackage = await prisma.therapyPackage.findFirst({
        where: { id: input.packageId, clinicId },
      });
      if (!templatePackage) throw new ApiError("Modèle de forfait introuvable.", 404);
    }

    let expiresAt = input.expiresAt;
    if (!expiresAt && templatePackage?.validityDays) {
      const exp = new Date();
      exp.setDate(exp.getDate() + templatePackage.validityDays);
      expiresAt = exp;
    }

    const createdPackage = await prisma.$transaction(async (tx) => {
      const patientPackage = await tx.patientPackage.create({
        data: {
          clinicId,
          patientId: input.patientId,
          packageId: input.packageId ?? null,
          agreedPrice: input.agreedPrice,
          discountAmount: input.discountAmount ?? null,
          sessionsIncluded: input.sessionsIncluded,
          sessionsConsumed: 0,
          status: "ACTIVE",
          paymentStatus: "UNPAID",
          expiresAt: expiresAt ?? null,
          notes: input.notes ?? null,
          purchasedById: authSession.user.id,
        },
      });

      // Transaction d'achat initial
      await tx.packageTransaction.create({
        data: {
          patientPackageId: patientPackage.id,
          type: "PURCHASE",
          deltaSessions: input.sessionsIncluded,
          notes: "Souscription initiale du forfait",
          recordedById: authSession.user.id,
        },
      });

      // Paiement initial éventuel
      if (input.initialPaymentAmount && input.initialPaymentAmount > 0) {
        await tx.patientPayment.create({
          data: {
            clinicId,
            patientId: input.patientId,
            patientPackageId: patientPackage.id,
            amount: input.initialPaymentAmount,
            method: input.initialPaymentMethod ?? "CASH",
            notes: "Paiement à la souscription",
            recordedById: authSession.user.id,
          },
        });

        let paymentStatus = "PARTIAL";
        if (input.initialPaymentAmount >= input.agreedPrice) {
          paymentStatus = "PAID";
        }

        return tx.patientPackage.update({
          where: { id: patientPackage.id },
          data: { paymentStatus },
          include: {
            patient: true,
            package: true,
            payments: true,
            transactions: true,
          },
        });
      }

      return tx.patientPackage.findUnique({
        where: { id: patientPackage.id },
        include: {
          patient: true,
          package: true,
          payments: true,
          transactions: true,
        },
      });
    });

    return Response.json({ patientPackage: createdPackage }, { status: 201 });
  },
);
