import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { clinicRoute } from "@/lib/clinic-route";
import { ApiError, readJson } from "@/lib/owner-api";

const updateSchema = z.object({
  dueDate: z.coerce.date().nullable().optional(),
  status: z.enum(["ASSIGNED", "COMPLETED", "CANCELLED", "EXPIRED"]).optional(),
}).strict().refine((value) => Object.keys(value).length > 0, {
  message: "Au moins un champ doit être renseigné.",
});

async function findAssignment(tx, clinicId, id) {
  const assignment = await tx.activityAssignment.findFirst({
    where: { id, clinicId, deletedAt: null },
  });
  if (!assignment) throw new ApiError("Affectation introuvable.", 404);
  return assignment;
}

export const PATCH = clinicRoute(
  "activities.assign",
  async (request, { params }, { clinicId }) => {
    const { id } = await params;
    const input = await readJson(request, updateSchema);
    await findAssignment(prisma, clinicId, id);
    const assignment = await prisma.activityAssignment.update({
      where: { id },
      data: {
        ...(input.dueDate !== undefined ? { dueDate: input.dueDate } : {}),
        ...(input.status !== undefined ? { status: input.status } : {}),
      },
      include: { attempts: true },
    });
    return Response.json({ assignment });
  },
);

export const DELETE = clinicRoute(
  "activities.assign",
  async (_request, { params }, { clinicId, session }) => {
    const { id } = await params;
    await findAssignment(prisma, clinicId, id);
    await prisma.activityAssignment.update({
      where: { id },
      data: { deletedAt: new Date(), deletedById: session.user.id, status: "CANCELLED" },
    });
    return Response.json({ success: true });
  },
);
