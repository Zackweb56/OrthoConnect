import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { ApiError, readJson } from "@/lib/owner-api";
import {
  attachGuardianSessionCookie,
  guardianRoute,
  noStoreJson,
} from "@/lib/guardian-auth";

const acceptInviteSchema = z
  .object({
    token: z.string().trim().min(16).max(255),
    password: z
      .string()
      .min(8, "Le mot de passe doit contenir au moins 8 caractères.")
      .max(128)
      .refine((pw) => Buffer.byteLength(pw, "utf8") <= 72, {
        message: "Le mot de passe est trop long (72 octets maximum).",
      }),
  })
  .strict();

export const GET = guardianRoute(
  async (request) => {
    const token = new URL(request.url).searchParams.get("token")?.trim();
    if (!token || token.length < 16) {
      throw new ApiError("Lien d’invitation invalide.", 400);
    }

    const authRecord = await prisma.guardianAuth.findUnique({
      where: { inviteToken: token },
      include: {
        guardian: {
          include: {
            clinic: { select: { name: true, isActive: true, deletedAt: true } },
          },
        },
      },
    });

    if (
      !authRecord ||
      authRecord.status !== "INVITED" ||
      !authRecord.guardian ||
      authRecord.guardian.deletedAt !== null ||
      !authRecord.guardian.clinic ||
      authRecord.guardian.clinic.deletedAt !== null ||
      !authRecord.guardian.clinic.isActive
    ) {
      throw new ApiError("Ce lien d’invitation est invalide ou déjà utilisé.", 404);
    }

    if (
      authRecord.inviteTokenExpiry &&
      authRecord.inviteTokenExpiry <= new Date()
    ) {
      throw new ApiError(
        "Ce lien d’invitation a expiré. Demandez un nouveau lien à votre cabinet.",
        410,
      );
    }

    return noStoreJson({
      phone: authRecord.phone,
      guardianName: `${authRecord.guardian.firstName} ${authRecord.guardian.lastName}`,
      clinicName: authRecord.guardian.clinic.name,
    });
  },
  { requireAuth: false, rateLimitScope: "guardian_invite_check" },
);

export const POST = guardianRoute(
  async (request) => {
    const input = await readJson(request, acceptInviteSchema);

    const authRecord = await prisma.guardianAuth.findUnique({
      where: { inviteToken: input.token },
      include: {
        guardian: {
          include: {
            clinic: { select: { id: true, name: true, isActive: true, deletedAt: true } },
          },
        },
      },
    });

    if (
      !authRecord ||
      authRecord.status !== "INVITED" ||
      !authRecord.guardian ||
      authRecord.guardian.deletedAt !== null ||
      !authRecord.guardian.clinic ||
      authRecord.guardian.clinic.deletedAt !== null ||
      !authRecord.guardian.clinic.isActive
    ) {
      throw new ApiError("Ce lien d’invitation est invalide ou déjà utilisé.", 400);
    }

    if (
      authRecord.inviteTokenExpiry &&
      authRecord.inviteTokenExpiry <= new Date()
    ) {
      throw new ApiError(
        "Ce lien d’invitation a expiré. Demandez un nouveau lien à votre cabinet.",
        410,
      );
    }

    const passwordHash = await bcrypt.hash(input.password, 12);

    const updated = await prisma.guardianAuth.update({
      where: { id: authRecord.id },
      data: {
        passwordHash,
        status: "ACTIVE",
        inviteToken: null,
        inviteTokenExpiry: null,
        lastLoginAt: new Date(),
      },
      select: {
        id: true,
        guardianId: true,
      },
    });

    const response = noStoreJson({
      ok: true,
      guardian: {
        id: authRecord.guardian.id,
        firstName: authRecord.guardian.firstName,
        lastName: authRecord.guardian.lastName,
      },
    });

    return attachGuardianSessionCookie(response, {
      guardianAuthId: updated.id,
      guardianId: updated.guardianId,
      clinicId: authRecord.guardian.clinicId,
    });
  },
  { requireAuth: false, rateLimitScope: "guardian_accept_invite" },
);
