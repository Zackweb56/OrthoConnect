import { prisma } from "@/lib/db/prisma";
import { clinicRoute } from "@/lib/clinic-route";
import { ApiError } from "@/lib/owner-api";

export const POST = clinicRoute("clinical_documents.create", async (_request, { params }, { clinicId, session }) => {
  const { assessmentId } = await params;
  const assessment = await prisma.assessment.findFirst({
    where: { id: assessmentId, clinicId, deletedAt: null },
    include: {
      patient: true,
      clinic: true,
      createdBy: { select: { name: true } },
      sections: { orderBy: { order: "asc" } },
      tests: { orderBy: { createdAt: "asc" } },
      findings: { include: { difficulty: true, skill: true }, orderBy: { recordedAt: "asc" } },
      diagnoses: { orderBy: { recordedAt: "asc" } },
    },
  });
  if (!assessment) throw new ApiError("Bilan introuvable.", 404);

  const birthDate = assessment.patient.birthDate;
  let age = null;
  if (birthDate) {
    const today = new Date();
    const born = new Date(birthDate);
    age = today.getFullYear() - born.getFullYear();
  }
  const contentJson = {
    clinic: { name: assessment.clinic.name, address: assessment.clinic.address },
    patient: {
      firstName: assessment.patient.firstName,
      lastName: assessment.patient.lastName,
      birthDate: assessment.patient.birthDate,
    },
    age,
    motif: assessment.motif,
    sections: assessment.sections,
    tests: assessment.tests,
    findings: assessment.findings,
    diagnoses: assessment.diagnoses,
    specialistName: assessment.createdBy.name,
    generatedAt: new Date(),
  };

  const document = await prisma.$transaction(async (tx) => {
    const existing = await tx.clinicalDocument.findFirst({
      where: { assessmentId, clinicId, deletedAt: null },
    });
    if (existing) throw new ApiError("Un compte rendu existe déjà pour ce bilan.", 409);
    const created = await tx.clinicalDocument.create({
      data: {
        clinicId,
        patientId: assessment.patientId,
        assessmentId,
        title: `Compte rendu — ${assessment.title || assessment.patient.lastName}`,
        kind: "ASSESSMENT_REPORT",
        status: "DRAFT",
      },
    });
    const version = await tx.clinicalDocumentVersion.create({
      data: {
        documentId: created.id,
        versionNumber: 1,
        contentJson,
        createdById: session.user.id,
      },
    });
    return tx.clinicalDocument.update({
      where: { id: created.id },
      data: { currentVersionId: version.id },
      include: { versions: { orderBy: { versionNumber: "desc" }, take: 1 } },
    });
  });
  return Response.json({ document }, { status: 201 });
});
