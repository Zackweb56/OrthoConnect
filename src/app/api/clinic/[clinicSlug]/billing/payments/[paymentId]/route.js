import { prisma } from "@/lib/db/prisma";
import { clinicRoute } from "@/lib/clinic-route";
import { ApiError } from "@/lib/owner-api";

export const DELETE = clinicRoute(
  "payments.delete",
  async (_request, context, { clinicId }) => {
    const { paymentId } = await context.params;

    const payment = await prisma.patientPayment.findFirst({
      where: { id: paymentId, clinicId },
    });
    if (!payment) throw new ApiError("Paiement introuvable.", 404);

    await prisma.$transaction(async (tx) => {
      await tx.patientPayment.delete({
        where: { id: paymentId },
      });

      if (payment.patientPackageId) {
        const pkg = await tx.patientPackage.findUnique({
          where: { id: payment.patientPackageId },
          select: { agreedPrice: true },
        });

        if (pkg) {
          const totalPayments = await tx.patientPayment.aggregate({
            where: {
              clinicId,
              patientPackageId: payment.patientPackageId,
            },
            _sum: { amount: true },
          });

          const sumPaid = Number(totalPayments._sum.amount ?? 0);
          const agreed = Number(pkg.agreedPrice);

          let nextPaymentStatus = "UNPAID";
          if (sumPaid >= agreed) {
            nextPaymentStatus = "PAID";
          } else if (sumPaid > 0) {
            nextPaymentStatus = "PARTIAL";
          }

          await tx.patientPackage.update({
            where: { id: payment.patientPackageId },
            data: { paymentStatus: nextPaymentStatus },
          });
        }
      }
    });

    return Response.json({ success: true });
  },
);
