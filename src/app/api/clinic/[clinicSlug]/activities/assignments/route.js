import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { clinicRoute } from "@/lib/clinic-route";
import { ApiError, readJson } from "@/lib/owner-api";
import { findActivity } from "@/lib/activities-library";

const assignmentSchema = z.object({
  patientId: z.string().trim().min(1),
  activityKey: z.string().trim().min(1),
  therapyGoalId: z.string().trim().min(1).nullable().optional(),
  repetitions: z.coerce.number().int().min(1).nullable().optional(),
  specificNotes: z.string().trim().max(10000).nullable().optional(),
  dueDate: z.coerce.date().nullable().optional(),
}).strict();

export const GET = clinicRoute(
  "activities.view",
  async (request, _context, { clinicId }) => {
    const patientId = new URL(request.url).searchParams.get("patientId");
    if (!patientId) throw new ApiError("patientId est requis.", 422);
    const patient = await prisma.patient.findFirst({
      where: { id: patientId, clinicId, deletedAt: null },
      select: { id: true },
    });
    if (!patient) throw new ApiError("Patient introuvable.", 404);
    const assignments = await prisma.activityAssignment.findMany({
      where: { clinicId, patientId, deletedAt: null },
      include: {
        attempts: {
          orderBy: { completedAt: "desc" },
          include: { recordedBy: { select: { id: true, name: true } } },
        },
      },
      orderBy: [{ assignedAt: "desc" }],
    });
    return Response.json({ assignments });
  },
);

export const POST = clinicRoute(
  "activities.assign",
  async (request, _context, { clinicId, session }) => {
    const input = await readJson(request, assignmentSchema);
    if (!findActivity(input.activityKey)) {
      throw new ApiError("Activité introuvable dans la bibliothèque.", 422);
    }
    const patient = await prisma.patient.findFirst({
      where: { id: input.patientId, clinicId, deletedAt: null },
      select: { id: true },
    });
    if (!patient) throw new ApiError("Patient introuvable.", 404);
    if (input.therapyGoalId) {
      const goal = await prisma.therapyGoal.findFirst({
        where: {
          id: input.therapyGoalId,
          therapyPlan: { clinicId, patientId: input.patientId, deletedAt: null },
        },
        select: { id: true },
      });
      if (!goal) throw new ApiError("Objectif thérapeutique introuvable.", 422);
    }
    const assignment = await prisma.activityAssignment.create({
      data: {
        clinicId,
        patientId: input.patientId,
        therapyGoalId: input.therapyGoalId ?? null,
        activityKey: input.activityKey,
        assignedById: session.user.id,
        repetitions: input.repetitions ?? null,
        specificNotes: input.specificNotes ?? null,
        dueDate: input.dueDate ?? null,
      },
      include: { attempts: true },
    });
    return Response.json({ assignment }, { status: 201 });
  },
);
