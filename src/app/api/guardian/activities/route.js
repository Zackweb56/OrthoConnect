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
      patients: session.patients,
      activePatient: null,
      assignments: [],
    });
  }

  const rawAssignments = await prisma.activityAssignment.findMany({
    where: {
      clinicId: session.clinicId,
      patientId: activePatient.id,
      deletedAt: null,
    },
    orderBy: [{ assignedAt: "desc" }],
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
        select: {
          id: true,
          status: true,
          notes: true,
          completedAt: true,
          recordedByGuardianId: true,
        },
      },
    },
  });

  const assignments = rawAssignments.map((assignment) => {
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
            instructions_fr: activity.instructions_fr,
          }
        : null,
    };
  });

  return noStoreJson({
    patients: session.patients,
    activePatient,
    assignments,
  });
});
