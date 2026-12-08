import { prisma } from "@/lib/db/prisma";
import {
  guardianRoute,
  noStoreJson,
  resolveGuardianPatient,
} from "@/lib/guardian-auth";

export const GET = guardianRoute(async (request, _context, session) => {
  const requestedPatientId =
    new URL(request.url).searchParams.get("patientId")?.trim() || null;
  const activePatient = resolveGuardianPatient(session, requestedPatientId);

  if (!activePatient) {
    return noStoreJson({
      patients: session.patients,
      activePatient: null,
      patientPackages: [],
      payments: [],
    });
  }

  const [patientPackages, payments] = await Promise.all([
    prisma.patientPackage.findMany({
      where: {
        clinicId: session.clinicId,
        patientId: activePatient.id,
        deletedAt: null,
      },
      orderBy: { purchasedAt: "desc" },
      select: {
        id: true,
        agreedPrice: true,
        discountAmount: true,
        sessionsIncluded: true,
        sessionsConsumed: true,
        status: true,
        paymentStatus: true,
        purchasedAt: true,
        expiresAt: true,
        package: {
          select: { name: true },
        },
      },
    }),
    prisma.patientPayment.findMany({
      where: {
        clinicId: session.clinicId,
        patientId: activePatient.id,
      },
      orderBy: { paidAt: "desc" },
      select: {
        id: true,
        amount: true,
        method: true,
        notes: true,
        paidAt: true,
        patientPackageId: true,
        patientPackage: {
          select: {
            id: true,
            package: { select: { name: true } },
          },
        },
      },
    }),
  ]);

  return noStoreJson({
    patients: session.patients,
    activePatient,
    patientPackages,
    payments,
  });
});
