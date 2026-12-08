import { prisma } from "@/lib/db/prisma";
import { ApiError } from "@/lib/owner-api";
import { findActivity } from "@/lib/activities-library";
import { guardianRoute, noStoreJson } from "@/lib/guardian-auth";

export const GET = guardianRoute(async (_request, { params }, session) => {
  const { id } = await params;

  const assignment = await prisma.activityAssignment.findFirst({
    where: {
      id,
      clinicId: session.clinicId,
      deletedAt: null,
      patient: {
        is: {
          guardianId: session.guardianId,
          deletedAt: null,
        },
      },
    },
    select: {
      id: true,
      patientId: true,
      activityKey: true,
      repetitions: true,
      specificNotes: true,
      status: true,
      dueDate: true,
      assignedAt: true,
      patient: {
        select: {
          id: true,
          firstName: true,
          lastName: true,
        },
      },
      therapyGoal: {
        select: { id: true, title: true },
      },
      assignedBy: {
        select: { name: true },
      },
      attempts: {
        orderBy: { completedAt: "desc" },
        select: {
          id: true,
          status: true,
          notes: true,
          completedAt: true,
          recordedByGuardianId: true,
          recordedBy: { select: { name: true } },
        },
      },
    },
  });

  if (!assignment) {
    throw new ApiError("Activité introuvable.", 404);
  }

  const activity = findActivity(assignment.activityKey);

  return noStoreJson({
    assignment,
    activity,
  });
});
