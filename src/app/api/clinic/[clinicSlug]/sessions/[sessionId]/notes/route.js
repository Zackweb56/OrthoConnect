import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { clinicRoute } from "@/lib/clinic-route";
import { ApiError, readJson } from "@/lib/owner-api";

async function requireSession(clinicId, sessionId) {
  const session = await prisma.session.findFirst({
    where: { id: sessionId, clinicId, deletedAt: null },
    select: { id: true },
  });
  if (!session) throw new ApiError("Séance introuvable.", 404);
  return session;
}

export const GET = clinicRoute(
  "session_notes.view",
  async (_request, context, { clinicId }) => {
    const { sessionId } = await context.params;
    await requireSession(clinicId, sessionId);
    const notes = await prisma.sessionNote.findMany({
      where: { sessionId, deletedAt: null, session: { clinicId } },
      orderBy: { createdAt: "asc" },
      include: { author: { select: { id: true, name: true } } },
    });
    return Response.json({ notes });
  },
);

const createSchema = z.object({
  content: z.string().trim().min(1).max(5000),
  visibleToGuardian: z.boolean().default(false),
}).strict();

export const POST = clinicRoute(
  "session_notes.create",
  async (request, context, { clinicId, session: authSession }) => {
    const { sessionId } = await context.params;
    await requireSession(clinicId, sessionId);
    const input = await readJson(request, createSchema);
    const note = await prisma.sessionNote.create({
      data: {
        sessionId,
        authorId: authSession.user.id,
        content: input.content,
        visibleToGuardian: input.visibleToGuardian,
      },
      include: { author: { select: { id: true, name: true } } },
    });
    return Response.json({ note }, { status: 201 });
  },
);
