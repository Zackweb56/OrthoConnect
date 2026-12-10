import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { clinicRoute } from "@/lib/clinic-route";
import { ApiError, readJson } from "@/lib/owner-api";
import { hasPermission } from "@/lib/permissions";

async function findActiveSession(clinicId, sessionId) {
  const session = await prisma.session.findFirst({
    where: { id: sessionId, clinicId, deletedAt: null },
  });
  if (!session) throw new ApiError("Séance introuvable.", 404);
  return session;
}

export const GET = clinicRoute(
  "sessions.view",
  async (_request, context, { clinicId, session: authSession }) => {
    const { sessionId } = await context.params;
    await findActiveSession(clinicId, sessionId);
    const canViewSessionNotes = await hasPermission(
      authSession,
      "session_notes.view",
      prisma,
    );
    const session = await prisma.session.findFirst({
      where: { id: sessionId, clinicId, deletedAt: null },
      include: {
        patient: { include: { guardian: true } },
        appointment: { select: { id: true, startAt: true, endAt: true, type: true, status: true } },
        patientPackage: { select: { id: true, package: { select: { name: true } } } },
      },
    });
    const sessionNotes = canViewSessionNotes
      ? await prisma.sessionNote.findMany({
          where: { sessionId, deletedAt: null },
          orderBy: { createdAt: "asc" },
          include: { author: { select: { id: true, name: true } } },
        })
      : [];
    return Response.json({ session: { ...session, sessionNotes } });
  },
);

const updateSchema = z.object({
  notes: z.string().trim().max(5000).nullable().optional(),
  billable: z.boolean().optional(),
  patientPackageId: z.string().trim().min(1).nullable().optional(),
  kind: z.enum(["ASSESSMENT", "THERAPY", "CONSULTATION", "OTHER"]).optional(),
  status: z.never().optional(),
}).strict().refine((value) => Object.keys(value).length > 0, {
  message: "Modifiez au moins un champ.",
});

export const PATCH = clinicRoute(
  "sessions.update",
  async (request, context, { clinicId }) => {
    const { sessionId } = await context.params;
    await findActiveSession(clinicId, sessionId);
    const input = await readJson(request, updateSchema);
    const session = await prisma.session.update({
      where: { id: sessionId },
      data: {
        ...(input.notes !== undefined ? { notes: input.notes } : {}),
        ...(input.billable !== undefined ? { billable: input.billable } : {}),
        ...(input.patientPackageId !== undefined ? { patientPackageId: input.patientPackageId } : {}),
        ...(input.kind ? { kind: input.kind } : {}),
      },
      include: {
        patient: { include: { guardian: true } },
        appointment: true,
        patientPackage: { select: { id: true, package: { select: { name: true } } } },
      },
    });
    return Response.json({ session });
  },
);
