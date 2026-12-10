import { renderToBuffer } from "@react-pdf/renderer";
import { AssessmentReportPdf } from "@/components/pdf/AssessmentReportPdf";
import { prisma } from "@/lib/db/prisma";
import { clinicRoute } from "@/lib/clinic-route";
import { ApiError } from "@/lib/owner-api";

export const GET = clinicRoute("clinical_documents.view", async (_request, { params }, { clinicId }) => {
  const { documentId } = await params;
  const document = await prisma.clinicalDocument.findFirst({
    where: { id: documentId, clinicId, deletedAt: null },
    include: { versions: { orderBy: { versionNumber: "desc" }, take: 1 } },
  });
  if (!document) throw new ApiError("Compte rendu introuvable.", 404);
  const version = document.versions[0];
  if (!version) throw new ApiError("Aucune version du compte rendu.", 404);
  const pdf = await renderToBuffer(
    AssessmentReportPdf({
      data: version.contentJson,
      generatedAt: new Date(),
    }),
  );
  return new Response(pdf, {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="compte-rendu-${documentId}.pdf"`,
    },
  });
});
