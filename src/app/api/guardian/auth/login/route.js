import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { ApiError, readJson } from "@/lib/owner-api";
import {
  attachGuardianSessionCookie,
  buildPhoneCandidates,
  guardianRoute,
  noStoreJson,
  normalizeDigits,
} from "@/lib/guardian-auth";

const loginSchema = z
  .object({
    identifier: z.string().trim().min(1).max(191).optional(),
    phone: z.string().trim().min(1).max(191).optional(),
    email: z.string().trim().min(1).max(191).optional(),
    password: z.string().min(1).max(128),
  })
  .strict()
  .refine((val) => Boolean(val.identifier || val.phone || val.email), {
    message: "Saisissez votre numéro de téléphone ou votre adresse e-mail.",
  });

export const POST = guardianRoute(
  async (request) => {
    const input = await readJson(request, loginSchema);
    const rawIdentifier = (
      input.identifier ||
      input.phone ||
      input.email ||
      ""
    ).trim();

    const isEmail = rawIdentifier.includes("@");
    let candidates = [];

    if (isEmail) {
      const record = await prisma.guardianAuth.findUnique({
        where: { email: rawIdentifier.toLowerCase() },
        include: {
          guardian: {
            include: {
              clinic: { select: { id: true, isActive: true, deletedAt: true } },
            },
          },
        },
      });
      if (record) candidates = [record];
    } else {
      const phoneCandidates = buildPhoneCandidates(rawIdentifier);
      const targetDigits = normalizeDigits(rawIdentifier);

      const directMatches = await prisma.guardianAuth.findMany({
        where: {
          status: "ACTIVE",
          phone: { in: phoneCandidates },
        },
        include: {
          guardian: {
            include: {
              clinic: { select: { id: true, isActive: true, deletedAt: true } },
            },
          },
        },
      });

      if (directMatches.length > 0) {
        candidates = directMatches;
      } else if (targetDigits.length >= 6) {
        // Fallback: match ignoring whitespace/formatting differences in stored phone
        const activeRecords = await prisma.guardianAuth.findMany({
          where: { status: "ACTIVE" },
          include: {
            guardian: {
              include: {
                clinic: { select: { id: true, isActive: true, deletedAt: true } },
              },
            },
          },
          take: 250,
        });
        candidates = activeRecords.filter(
          (rec) => normalizeDigits(rec.phone) === targetDigits,
        );
      }
    }

    let authenticated = null;
    for (const candidate of candidates) {
      if (
        candidate.status !== "ACTIVE" ||
        !candidate.passwordHash ||
        !candidate.guardian ||
        candidate.guardian.deletedAt !== null ||
        !candidate.guardian.clinic ||
        candidate.guardian.clinic.deletedAt !== null ||
        !candidate.guardian.clinic.isActive
      ) {
        continue;
      }
      if (await bcrypt.compare(input.password, candidate.passwordHash)) {
        authenticated = candidate;
        break;
      }
    }

    if (!authenticated) {
      throw new ApiError("Identifiants incorrects ou compte inactif.", 401);
    }

    await prisma.guardianAuth.update({
      where: { id: authenticated.id },
      data: { lastLoginAt: new Date() },
    });

    const response = noStoreJson({
      ok: true,
      guardian: {
        id: authenticated.guardian.id,
        firstName: authenticated.guardian.firstName,
        lastName: authenticated.guardian.lastName,
      },
    });

    return attachGuardianSessionCookie(response, {
      guardianAuthId: authenticated.id,
      guardianId: authenticated.guardianId,
      clinicId: authenticated.guardian.clinicId,
    });
  },
  { requireAuth: false, rateLimitScope: "guardian_login" },
);
