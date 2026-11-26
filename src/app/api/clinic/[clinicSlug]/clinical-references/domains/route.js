import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { clinicRoute } from "@/lib/clinic-route";
import { readJson } from "@/lib/owner-api";

const schema = z.object({
  code: z.string().trim().min(1).max(191),
  label: z.string().trim().min(1).max(191),
  order: z.number().int().optional(),
}).strict();

export const POST = clinicRoute(
  "clinical_references.manage",
  async (request, _context, { clinicId }) => {
    const input = await readJson(request, schema);
    const domain = await prisma.clinicalDomain.create({
      data: { ...input, clinicId, isSystem: false },
    });
    return Response.json({ domain }, { status: 201 });
  },
);
