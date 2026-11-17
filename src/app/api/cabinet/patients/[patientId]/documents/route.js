import { randomUUID } from "node:crypto";
import { mkdir, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { cabinetRoute } from "@/lib/cabinet-api";
import { ApiError } from "@/lib/owner-api";
import { documentKindValues, findActivePatient } from "@/lib/patient-api";

const maxFileSize = 20 * 1024 * 1024;
const uploadKindSchema = z.enum(documentKindValues);
const uploadNotesSchema = z.string().trim().max(5000).optional();

export const GET = cabinetRoute(
  "patients.documents.view",
  async (_request, { params }, { clinicId }) => {
    const { patientId } = await params;
    await findActivePatient(clinicId, patientId, prisma);
    const documents = await prisma.patientDocument.findMany({
      where: { patientId, clinicId, deletedAt: null },
      select: {
        id: true,
        kind: true,
        fileName: true,
        mimeType: true,
        sizeBytes: true,
        visibleToGuardian: true,
        notes: true,
        createdAt: true,
        updatedAt: true,
      },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    });
    return Response.json({ documents });
  },
);

export const POST = cabinetRoute(
  "patients.documents.upload",
  async (request, { params }, { clinicId, session }) => {
    const { patientId } = await params;
    await findActivePatient(clinicId, patientId, prisma);
    const formData = await request.formData();
    const file = formData.get("file");
    if (!(file instanceof File) || file.size === 0) {
      throw new ApiError("Sélectionnez un fichier à téléverser.", 422, {
        fieldErrors: { file: ["Ce champ est obligatoire."] },
      });
    }
    if (file.size > maxFileSize) {
      throw new ApiError("Le fichier ne peut pas dépasser 20 Mo.", 422, {
        fieldErrors: { file: ["La taille maximale est de 20 Mo."] },
      });
    }
    const kind = uploadKindSchema.parse(formData.get("kind"));
    const notes = uploadNotesSchema.parse(formData.get("notes") ?? undefined);
    const visibleValue = formData.get("visibleToGuardian");
    if (visibleValue !== "true" && visibleValue !== "false") {
      throw new ApiError("La visibilité du document est invalide.", 422, {
        fieldErrors: {
          visibleToGuardian: ["Sélectionnez une valeur valide."],
        },
      });
    }

    const storageKey = `${patientId}/${randomUUID()}`;
    const storageRoot = path.join(process.cwd(), "storage", "patients");
    const filePath = path.join(storageRoot, storageKey);
    await mkdir(path.dirname(filePath), { recursive: true });
    await writeFile(filePath, Buffer.from(await file.arrayBuffer()), { flag: "wx" });

    try {
      const document = await prisma.patientDocument.create({
        data: {
          clinicId,
          patientId,
          uploadedById: session.user.id,
          kind,
          fileName: path.basename(file.name).slice(0, 191) || "document",
          mimeType: file.type || "application/octet-stream",
          storageKey,
          sizeBytes: file.size,
          visibleToGuardian: visibleValue === "true",
          notes: notes || null,
        },
        select: {
          id: true,
          kind: true,
          fileName: true,
          mimeType: true,
          sizeBytes: true,
          visibleToGuardian: true,
          notes: true,
          createdAt: true,
        },
      });
      return Response.json({ document }, { status: 201 });
    } catch (error) {
      try {
        await unlink(filePath);
      } catch (cleanupError) {
        console.error("Patient document storage cleanup failed:", cleanupError);
      }
      throw error;
    }
  },
);
