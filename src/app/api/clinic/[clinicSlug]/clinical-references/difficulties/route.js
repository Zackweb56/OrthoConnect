import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { clinicRoute } from "@/lib/clinic-route";
import { readJson } from "@/lib/owner-api";
import { assertDomainAvailable } from "@/lib/clinical-references-api";

const schema = z.object({
  domainId: z.string().trim().nullable().optional(),
  code: z.string().trim().min(1).max(191),
  label: z.string().trim().min(1).max(191),
}).strict();

export const POST = clinicRoute("clinical_references.manage", async (request, _context, { clinicId }) => {
  const input = await readJson(request, schema);
  await assertDomainAvailable(prisma, input.domainId, clinicId);
  const difficulty = await prisma.clinicalDifficulty.create({ data: { ...input, clinicId, isSystem: false } });
  return Response.json({ difficulty }, { status: 201 });
});
