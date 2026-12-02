import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { clinicRoute } from "@/lib/clinic-route";
import { ApiError, readJson } from "@/lib/owner-api";

const paymentSchema = z.object({
  patientId: z.string().trim().min(1, "Le patient est obligatoire."),
  patientPackageId: z.string().trim().min(1).nullable().optional(),
  amount: z.coerce.number().positive("Le montant doit être supérieur à 0."),
  method: z.enum(["CASH", "CARD", "TRANSFER", "CHECK"]),
  notes: z.string().trim().max(5000).nullable().optional(),
  paidAt: z.coerce.date().optional(),
});

export const GET = clinicRoute(
  "payments.view",
  async (request, _context, { clinicId }) => {
    const { searchParams } = new URL(request.url);
    const patientId = searchParams.get("patientId");

    const payments = await prisma.patientPayment.findMany({
      where: {
        clinicId,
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
        patientPackage: {
          select: {
            id: true,
            agreedPrice: true,
            paymentStatus: true,
            package: {
              select: { name: true },
            },
          },
        },
        recordedBy: {
          select: {
            id: true,
            name: true,
          },
        },
      },
      orderBy: { paidAt: "desc" },
    });

    return Response.json({ payments });
  },
);

export const POST = clinicRoute(
  "payments.create",
  async (request, _context, { clinicId, session: authSession }) => {
    const input = await readJson(request, paymentSchema);

    const patient = await prisma.patient.findFirst({
      where: { id: input.patientId, clinicId, deletedAt: null },
      select: { id: true },
    });
    if (!patient) throw new ApiError("Patient introuvable.", 404);

    if (input.patientPackageId) {
      const pkg = await prisma.patientPackage.findFirst({
        where: {
          id: input.patientPackageId,
          clinicId,
          patientId: input.patientId,
          deletedAt: null,
        },
      });
      if (!pkg) throw new ApiError("Forfait patient introuvable pour ce patient.", 404);
    }

    // 1. Create the payment FIRST (No transaction needed for a single insert)
    const payment = await prisma.patientPayment.create({
      data: {
        clinicId,
        patientId: input.patientId,
        patientPackageId: input.patientPackageId ?? null,
        amount: input.amount,
        method: input.method,
        notes: input.notes ?? null,
        recordedById: authSession.user.id,
        paidAt: input.paidAt ?? new Date(),
      },
      include: {
        patient: true,
        patientPackage: { include: { package: true } },
        recordedBy: { select: { id: true, name: true } },
      },
    });

    // 2. Recalculate the package status AFTER the payment is saved
    if (input.patientPackageId) {
      // Run these two queries in parallel (or just sequentially) without a transaction
      const [pkg, totalPayments] = await Promise.all([
        prisma.patientPackage.findUnique({
          where: { id: input.patientPackageId },
          select: { agreedPrice: true },
        }),
        prisma.patientPayment.aggregate({
          where: {
            clinicId,
            patientPackageId: input.patientPackageId,
          },
          _sum: { amount: true },
        }),
      ]);

      if (pkg) {
        const sumPaid = Number(totalPayments._sum.amount ?? 0);
        const agreed = Number(pkg.agreedPrice);

        let nextPaymentStatus = "UNPAID";
        if (sumPaid >= agreed) {
          nextPaymentStatus = "PAID";
        } else if (sumPaid > 0) {
          nextPaymentStatus = "PARTIAL";
        }

        // Update the package status (Single query, fast)
        await prisma.patientPackage.update({
          where: { id: input.patientPackageId },
          data: { paymentStatus: nextPaymentStatus },
        });
      }
    }

    return Response.json({ payment }, { status: 201 });
  },
);
