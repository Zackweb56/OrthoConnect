import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { ApiError, readJson } from "@/lib/owner-api";
import { guardianRoute, noStoreJson } from "@/lib/guardian-auth";

const attemptSchema = z
  .object({
    status: z.enum(["SUCCESS", "PARTIAL_SUCCESS", "FAILED"]),
    notes: z.string().trim().max(5000).nullable().optional(),
  })
  .strict();

export const POST = guardianRoute(
  async (request, { params }, session) => {
    const { id } = await params;
    const input = await readJson(request, attemptSchema);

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
      select: { id: true, status: true },
    });

    if (!assignment) {
      throw new ApiError("Activité introuvable.", 404);
    }

    if (assignment.status === "CANCELLED") {
      throw new ApiError("Cette activité a été annulée par le cabinet.", 400);
    }

    const result = await prisma.$transaction(async (tx) => {
      const attempt = await tx.activityAttempt.create({
        data: {
          assignmentId: id,
          recordedById: null,
          recordedByGuardianId: session.guardianAuthId,
          status: input.status,
          notes: input.notes || null,
        },
        select: {
          id: true,
          status: true,
          notes: true,
          completedAt: true,
          recordedByGuardianId: true,
        },
      });

      let nextStatus = assignment.status;
      if (input.status === "SUCCESS" && assignment.status !== "COMPLETED") {
        await tx.activityAssignment.update({
          where: { id },
          data: { status: "COMPLETED" },
        });
        nextStatus = "COMPLETED";
      }

      return { attempt, assignmentStatus: nextStatus };
    });

    return noStoreJson(result, { status: 201 });
  },
  { requireAuth: true, rateLimitScope: "guardian_attempt" },
);
