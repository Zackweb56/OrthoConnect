import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { clinicRoute } from "@/lib/clinic-route";
import { readJson } from "@/lib/owner-api";
import { assertReferenceIsOwned, assertReferenceUnused } from "@/lib/clinical-references-api";

const schema = z.object({
  code: z.string().trim().min(1).max(191).optional(),
  label: z.string().trim().min(1).max(191).optional(),
  order: z.number().int().optional(),
  isActive: z.boolean().optional(),
}).strict();

export const PATCH = clinicRoute(
  "clinical_references.manage",
  async (request, { params }, { clinicId }) => {
    const { id } = await params;
    const input = await readJson(request, schema);
    await assertReferenceIsOwned(prisma.clinicalDomain, id, clinicId, "Domaine");
    if (input.isActive === false) await assertReferenceUnused(prisma, "domains", id);
    const domain = await prisma.clinicalDomain.update({ where: { id }, data: input });
    return Response.json({ domain });
  },
);

export const DELETE = clinicRoute(
  "clinical_references.manage",
  async (_request, { params }, { clinicId }) => {
    const { id } = await params;
    await assertReferenceIsOwned(prisma.clinicalDomain, id, clinicId, "Domaine");
    await assertReferenceUnused(prisma, "domains", id);
    const domain = await prisma.clinicalDomain.delete({ where: { id } });
    return Response.json({ domain });
  },
);
