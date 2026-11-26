import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { clinicRoute } from "@/lib/clinic-route";
import { ApiError, readJson } from "@/lib/owner-api";

export const GET = clinicRoute(
  "assessments.view",
  async (request, _context, { clinicId }) => {
    const patientId = new URL(request.url).searchParams.get("patientId");
    if (!patientId) throw new ApiError("patientId est requis.", 422);
    const assessments = await prisma.assessment.findMany({
      where: { clinicId, patientId, deletedAt: null },
      include: { _count: { select: { sections: true, tests: true, findings: true, diagnoses: true } } },
      orderBy: { startedAt: "desc" },
    });
    return Response.json({ assessments });
  },
);

export const POST = clinicRoute(
  "assessments.create",
  async (request, _context, { clinicId, session }) => {
    const schema = z.object({
      patientId: z.string().trim().min(1),
      title: z.string().trim().max(191).nullable().optional(),
      motif: z.string().trim().max(5000).nullable().optional(),
    }).strict();
    const input = await readJson(request, schema);
    const patient = await prisma.patient.findFirst({
      where: { id: input.patientId, clinicId, deletedAt: null },
      select: { id: true },
    });
    if (!patient) throw new ApiError("Patient introuvable.", 404);
    const assessment = await prisma.assessment.create({
      data: {
        clinicId,
        patientId: input.patientId,
        title: input.title ?? null,
        motif: input.motif ?? null,
        createdById: session.user.id,
        status: "DRAFT",
      },
    });
    return Response.json({ assessment }, { status: 201 });
  },
);
