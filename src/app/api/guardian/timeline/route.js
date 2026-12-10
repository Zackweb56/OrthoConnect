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
      sessions: [],
    });
  }

  const sessions = await prisma.session.findMany({
    where: {
      clinicId: session.clinicId,
      patientId: activePatient.id,
      deletedAt: null,
    },
    orderBy: { startedAt: "desc" },
    select: {
      id: true,
      startedAt: true,
      endedAt: true,
      durationMinutes: true,
      kind: true,
      status: true,
      sessionNotes: {
        where: {
          visibleToGuardian: true,
          deletedAt: null,
        },
        orderBy: { createdAt: "asc" },
        select: {
          id: true,
          content: true,
          createdAt: true,
          author: {
            select: { name: true },
          },
        },
      },
    },
  });

  return noStoreJson({
    patients: session.patients,
    activePatient,
    sessions,
  });
});
