import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { clinicRoute } from "@/lib/clinic-route";
import { ApiError, readJson } from "@/lib/owner-api";

async function findNote(clinicId, sessionId, noteId) {
  const note = await prisma.sessionNote.findFirst({
    where: {
      id: noteId,
      sessionId,
      deletedAt: null,
      session: { clinicId, deletedAt: null },
    },
  });
  if (!note) throw new ApiError("Note introuvable.", 404);
  return note;
}

const updateSchema = z.object({
  content: z.string().trim().min(1).max(5000).optional(),
  visibleToGuardian: z.boolean().optional(),
}).strict().refine((value) => Object.keys(value).length > 0, {
  message: "Modifiez au moins un champ.",
});

export const PATCH = clinicRoute(
  "session_notes.update",
  async (request, context, { clinicId }) => {
    const { sessionId, noteId } = await context.params;
    await findNote(clinicId, sessionId, noteId);
    const input = await readJson(request, updateSchema);
    const note = await prisma.sessionNote.update({
      where: { id: noteId },
      data: {
        ...(input.content !== undefined ? { content: input.content } : {}),
        ...(input.visibleToGuardian !== undefined ? { visibleToGuardian: input.visibleToGuardian } : {}),
      },
      include: { author: { select: { id: true, name: true } } },
    });
    return Response.json({ note });
  },
);

export const DELETE = clinicRoute(
  "session_notes.delete",
  async (_request, context, { clinicId, session }) => {
    const { sessionId, noteId } = await context.params;
    await findNote(clinicId, sessionId, noteId);
    await prisma.sessionNote.update({
      where: { id: noteId },
      data: { deletedAt: new Date(), deletedById: session.user.id },
    });
    return Response.json({ success: true });
  },
);
