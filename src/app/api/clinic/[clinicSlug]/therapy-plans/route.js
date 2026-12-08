import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { clinicRoute } from "@/lib/clinic-route";
import { ApiError, readJson } from "@/lib/owner-api";

const planSchema = z.object({
  patientId: z.string().trim().min(1),
  assessmentId: z.string().trim().min(1).nullable().optional(),
  title: z.string().trim().min(1).max(191),
  status: z.enum(["DRAFT", "ACTIVE", "PAUSED", "COMPLETED", "CANCELLED"]).optional(),
  startDate: z.coerce.date().nullable().optional(),
  endDate: z.coerce.date().nullable().optional(),
  summary: z.string().trim().max(10000).nullable().optional(),
  changeReason: z.string().trim().max(10000).nullable().optional(),
}).strict();

export const GET = clinicRoute(
  "therapy_plans.view",
  async (request, _context, { clinicId }) => {
    const patientId = new URL(request.url).searchParams.get("patientId");
    if (!patientId) throw new ApiError("patientId est requis.", 422);
    const patient = await prisma.patient.findFirst({
      where: { id: patientId, clinicId, deletedAt: null },
      select: { id: true },
    });
    if (!patient) throw new ApiError("Patient introuvable.", 404);
    const therapyPlans = await prisma.therapyPlan.findMany({
      where: { clinicId, patientId, deletedAt: null },
      include: { goals: { select: { id: true, title: true, status: true } } },
      orderBy: [{ updatedAt: "desc" }],
    });
    return Response.json({ therapyPlans });
  },
);

export const POST = clinicRoute(
  "therapy_plans.create",
  async (request, _context, { clinicId, session }) => {
    const input = await readJson(request, planSchema);
    const patient = await prisma.patient.findFirst({
      where: { id: input.patientId, clinicId, deletedAt: null },
      select: { id: true },
    });
    if (!patient) throw new ApiError("Patient introuvable.", 404);
    if (input.assessmentId) {
      const assessment = await prisma.assessment.findFirst({
        where: {
          id: input.assessmentId,
          clinicId,
          patientId: input.patientId,
          deletedAt: null,
        },
        select: { id: true },
      });
      if (!assessment) throw new ApiError("Bilan introuvable pour ce patient.", 422);
    }
    if (input.startDate && input.endDate && input.endDate < input.startDate) {
      throw new ApiError("La date de fin doit être postérieure à la date de début.", 422);
    }
    const therapyPlan = await prisma.therapyPlan.create({
      data: {
        clinicId,
        patientId: input.patientId,
        assessmentId: input.assessmentId ?? null,
        title: input.title,
        status: input.status ?? "DRAFT",
        startDate: input.startDate ?? null,
        endDate: input.endDate ?? null,
        summary: input.summary ?? null,
        changeReason: input.changeReason ?? null,
        createdById: session.user.id,
      },
    });
    return Response.json({ therapyPlan }, { status: 201 });
  },
);
