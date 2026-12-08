import { prisma } from "@/lib/db/prisma";
import { findActivity } from "@/lib/activities-library";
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
      guardian: session.guardian,
      clinic: session.clinic,
      patients: session.patients,
      activePatient: null,
      waitingTicket: null,
      nextAppointment: null,
      pendingAssignments: [],
    });
  }

  const now = new Date();
  const recentWindow = new Date(now.getTime() - 30 * 60_000);

  const [waitingEntry, nextAppointment, rawPendingAssignments] =
    await Promise.all([
      prisma.waitingPatient.findFirst({
        where: {
          clinicId: session.clinicId,
          patientId: activePatient.id,
          status: "WAITING",
          deletedAt: null,
        },
        orderBy: { arrivedAt: "asc" },
        select: {
          id: true,
          arrivedAt: true,
          status: true,
        },
      }),
      prisma.appointment.findFirst({
        where: {
          clinicId: session.clinicId,
          patientId: activePatient.id,
          deletedAt: null,
          status: { in: ["SCHEDULED", "CONFIRMED", "CHECKED_IN"] },
          startAt: { gte: recentWindow },
        },
        orderBy: { startAt: "asc" },
        select: {
          id: true,
          startAt: true,
          endAt: true,
          durationMinutes: true,
          type: true,
          status: true,
        },
      }),
      prisma.activityAssignment.findMany({
        where: {
          clinicId: session.clinicId,
          patientId: activePatient.id,
          status: "ASSIGNED",
          deletedAt: null,
        },
        orderBy: { assignedAt: "desc" },
        select: {
          id: true,
          activityKey: true,
          repetitions: true,
          specificNotes: true,
          status: true,
          dueDate: true,
          assignedAt: true,
          therapyGoal: {
            select: { id: true, title: true },
          },
          attempts: {
            orderBy: { completedAt: "desc" },
            take: 1,
            select: { id: true, status: true, completedAt: true },
          },
        },
      }),
    ]);

  let waitingTicket = null;
  if (waitingEntry) {
    const position = await prisma.waitingPatient.count({
      where: {
        clinicId: session.clinicId,
        status: "WAITING",
        deletedAt: null,
        arrivedAt: { lte: waitingEntry.arrivedAt },
      },
    });
    waitingTicket = {
      id: waitingEntry.id,
      arrivedAt: waitingEntry.arrivedAt,
      position: Math.max(1, position),
    };
  }

  const pendingAssignments = rawPendingAssignments.map((assignment) => {
    const activity = findActivity(assignment.activityKey);
    return {
      ...assignment,
      activity: activity
        ? {
            id: activity.id,
            title_fr: activity.title_fr,
            layoutType: activity.layoutType,
            domainLabel: activity.domainLabel,
            skillLabel: activity.skillLabel,
          }
        : null,
    };
  });

  return noStoreJson({
    guardian: session.guardian,
    clinic: session.clinic,
    patients: session.patients,
    activePatient,
    waitingTicket,
    nextAppointment,
    pendingAssignments,
  });
});
