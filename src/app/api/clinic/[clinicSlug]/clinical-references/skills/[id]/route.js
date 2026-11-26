import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { clinicRoute } from "@/lib/clinic-route";
import { readJson } from "@/lib/owner-api";
import { assertReferenceIsOwned, assertDomainAvailable, assertReferenceUnused } from "@/lib/clinical-references-api";

const schema = z.object({
  domainId: z.string().trim().nullable().optional(),
  code: z.string().trim().min(1).max(191).optional(),
  label: z.string().trim().min(1).max(191).optional(),
  isActive: z.boolean().optional(),
}).strict();

export const PATCH = clinicRoute("clinical_references.manage", async (request, { params }, { clinicId }) => {
  const { id } = await params;
  const input = await readJson(request, schema);
  await assertReferenceIsOwned(prisma.clinicalSkill, id, clinicId, "Compétence");
  if (input.isActive === false) await assertReferenceUnused(prisma, "skills", id);
  if (Object.hasOwn(input, "domainId")) await assertDomainAvailable(prisma, input.domainId, clinicId);
  const skill = await prisma.clinicalSkill.update({ where: { id }, data: input });
  return Response.json({ skill });
});

export const DELETE = clinicRoute("clinical_references.manage", async (_request, { params }, { clinicId }) => {
  const { id } = await params;
  await assertReferenceIsOwned(prisma.clinicalSkill, id, clinicId, "Compétence");
  await assertReferenceUnused(prisma, "skills", id);
  const skill = await prisma.clinicalSkill.delete({ where: { id } });
  return Response.json({ skill });
});
