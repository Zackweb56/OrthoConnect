import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { clinicRoute } from "@/lib/clinic-route";
import { ApiError, readJson } from "@/lib/owner-api";

const attemptSchema = z.object({
  status: z.enum(["SUCCESS", "PARTIAL_SUCCESS", "FAILED"]),
  notes: z.string().trim().max(10000).nullable().optional(),
}).strict();

export const POST = clinicRoute(
  "activity_attempts.create",
  async (request, { params }, { clinicId, session }) => {
    const { id } = await params;
    const input = await readJson(request, attemptSchema);
    const assignment = await prisma.activityAssignment.findFirst({
      where: { id, clinicId, deletedAt: null },
      select: { id: true },
    });
    if (!assignment) throw new ApiError("Affectation introuvable.", 404);
    const result = await prisma.$transaction(async (tx) => {
      const attempt = await tx.activityAttempt.create({
        data: {
          assignmentId: id,
          recordedById: session.user.id,
          status: input.status,
          notes: input.notes ?? null,
        },
      });
      if (input.status === "SUCCESS") {
        await tx.activityAssignment.update({
          where: { id },
          data: { status: "COMPLETED" },
        });
      }
      return attempt;
    });
    return Response.json({ attempt: result }, { status: 201 });
  },
);
