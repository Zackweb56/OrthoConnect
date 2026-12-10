import crypto from "node:crypto";
import { cookies } from "next/headers";
import { unstable_rethrow } from "next/navigation";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { ApiError } from "@/lib/owner-api";
import { formatZodError } from "@/lib/validation";

const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 jours

export const GUARDIAN_SESSION_COOKIE =
  process.env.NODE_ENV === "production"
    ? "__Host-oc_guardian_session"
    : "oc_guardian_session";

const globalForSecret = globalThis;

function getJwtSecret() {
  const configured = process.env.GUARDIAN_AUTH_SECRET || process.env.AUTH_SECRET;
  if (configured && configured.length >= 16) {
    return configured;
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error("AUTH_SECRET must be configured in production.");
  }
  if (!globalForSecret.__guardianEphemeralSecret) {
    console.warn(
      "Generating ephemeral guardian auth secret for development. Instance-isolated!",
    );
    globalForSecret.__guardianEphemeralSecret = crypto
      .randomBytes(32)
      .toString("hex");
  }
  return globalForSecret.__guardianEphemeralSecret;
}

function base64UrlEncode(input) {
  return Buffer.from(input)
    .toString("base64")
    .replace(/=/g, "")
    .replace(/\+/g, "-")
    .replace(/\//g, "_");
}

function base64UrlDecode(str) {
  const normalized = str.replace(/-/g, "+").replace(/_/g, "/");
  const padding = normalized.length % 4 === 0 ? "" : "=".repeat(4 - (normalized.length % 4));
  return Buffer.from(normalized + padding, "base64").toString("utf8");
}

export function signGuardianJwt({ guardianAuthId, guardianId, clinicId }) {
  const nowSeconds = Math.floor(Date.now() / 1000);
  const header = { alg: "HS256", typ: "JWT" };
  const payload = {
    sub: guardianAuthId,
    guardianId,
    clinicId,
    role: "GUARDIAN",
    iat: nowSeconds,
    exp: nowSeconds + SESSION_TTL_SECONDS,
  };

  const encodedHeader = base64UrlEncode(JSON.stringify(header));
  const encodedPayload = base64UrlEncode(JSON.stringify(payload));
  const signingInput = `${encodedHeader}.${encodedPayload}`;

  const signature = crypto
    .createHmac("sha256", getJwtSecret())
    .update(signingInput)
    .digest();
  const encodedSignature = base64UrlEncode(signature);

  return `${signingInput}.${encodedSignature}`;
}

export function verifyGuardianJwt(token) {
  if (!token || typeof token !== "string") return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;

  const [encodedHeader, encodedPayload, encodedSignature] = parts;
  if (!encodedHeader || !encodedPayload || !encodedSignature) return null;

  let header;
  try {
    header = JSON.parse(base64UrlDecode(encodedHeader));
  } catch {
    return null;
  }

  // Strictly enforce HS256 and reject 'none' or mismatched algorithms
  if (!header || header.alg !== "HS256" || header.typ !== "JWT") {
    return null;
  }

  const signingInput = `${encodedHeader}.${encodedPayload}`;
  const expectedSig = crypto
    .createHmac("sha256", getJwtSecret())
    .update(signingInput)
    .digest();

  const normalizedSig = encodedSignature.replace(/-/g, "+").replace(/_/g, "/");
  const sigPadding =
    normalizedSig.length % 4 === 0 ? "" : "=".repeat(4 - (normalizedSig.length % 4));
  const presentedSig = Buffer.from(normalizedSig + sigPadding, "base64");

  if (presentedSig.length !== expectedSig.length) return null;
  if (!crypto.timingSafeEqual(presentedSig, expectedSig)) return null;

  let payload;
  try {
    payload = JSON.parse(base64UrlDecode(encodedPayload));
  } catch {
    return null;
  }

  const nowSeconds = Math.floor(Date.now() / 1000);
  if (
    !payload ||
    typeof payload.sub !== "string" ||
    typeof payload.guardianId !== "string" ||
    typeof payload.exp !== "number" ||
    payload.role !== "GUARDIAN" ||
    payload.exp <= nowSeconds
  ) {
    return null;
  }

  return payload;
}

export function getGuardianCookieOptions(maxAge = SESSION_TTL_SECONDS) {
  return {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge,
  };
}

export function noStoreJson(data, init = {}) {
  const headers = new Headers(init.headers);
  headers.set("Cache-Control", "no-store, no-cache, must-revalidate");
  headers.set("X-Content-Type-Options", "nosniff");
  return NextResponse.json(data, { ...init, headers });
}

export function attachGuardianSessionCookie(response, sessionPayload) {
  const token = signGuardianJwt(sessionPayload);
  response.cookies.set(
    GUARDIAN_SESSION_COOKIE,
    token,
    getGuardianCookieOptions(SESSION_TTL_SECONDS),
  );
  return response;
}

export function clearGuardianSessionCookie(response) {
  response.cookies.set(GUARDIAN_SESSION_COOKIE, "", {
    ...getGuardianCookieOptions(0),
    maxAge: 0,
  });
  return response;
}

export async function getGuardianSession() {
  const cookieStore = await cookies();
  const token = cookieStore.get(GUARDIAN_SESSION_COOKIE)?.value;
  if (!token) return null;

  const payload = verifyGuardianJwt(token);
  if (!payload) return null;

  const authRecord = await prisma.guardianAuth.findUnique({
    where: { id: payload.sub },
    include: {
      guardian: {
        include: {
          clinic: {
            select: {
              id: true,
              name: true,
              slug: true,
              phone: true,
              address: true,
              city: true,
              isActive: true,
              deletedAt: true,
            },
          },
          patients: {
            where: { deletedAt: null },
            orderBy: [{ createdAt: "asc" }, { firstName: "asc" }],
            select: {
              id: true,
              firstName: true,
              lastName: true,
              patientCode: true,
              gender: true,
              birthDate: true,
              status: true,
            },
          },
        },
      },
    },
  });

  if (
    !authRecord ||
    authRecord.status !== "ACTIVE" ||
    !authRecord.guardian ||
    authRecord.guardian.deletedAt !== null ||
    authRecord.guardian.id !== payload.guardianId ||
    !authRecord.guardian.clinic ||
    authRecord.guardian.clinic.deletedAt !== null ||
    !authRecord.guardian.clinic.isActive
  ) {
    return null;
  }

  return {
    guardianAuthId: authRecord.id,
    guardianId: authRecord.guardian.id,
    clinicId: authRecord.guardian.clinicId,
    phone: authRecord.phone,
    email: authRecord.email,
    lastLoginAt: authRecord.lastLoginAt,
    guardian: {
      id: authRecord.guardian.id,
      firstName: authRecord.guardian.firstName,
      lastName: authRecord.guardian.lastName,
      relationship: authRecord.guardian.relationship,
      phonePrimary: authRecord.guardian.phonePrimary,
      email: authRecord.guardian.email,
    },
    clinic: {
      id: authRecord.guardian.clinic.id,
      name: authRecord.guardian.clinic.name,
      phone: authRecord.guardian.clinic.phone,
      address: authRecord.guardian.clinic.address,
      city: authRecord.guardian.clinic.city,
    },
    patients: authRecord.guardian.patients,
  };
}

export function resolveGuardianPatient(session, requestedPatientId) {
  if (!session?.patients?.length) {
    return null;
  }
  if (!requestedPatientId) {
    return session.patients[0];
  }
  const match = session.patients.find((p) => p.id === requestedPatientId);
  if (!match) {
    throw new ApiError("Accès non autorisé à ce dossier patient.", 403);
  }
  return match;
}

const rateLimitStore = globalForSecret.__guardianRateLimitStore ?? new Map();
globalForSecret.__guardianRateLimitStore = rateLimitStore;

export function enforceRateLimit(request, scope, limit = 20, windowMs = 60_000) {
  const forwarded = request.headers.get("x-forwarded-for");
  const ip = forwarded ? forwarded.split(",")[0].trim() : "local";
  const key = `${scope}:${ip}`;
  const now = Date.now();
  const entry = rateLimitStore.get(key);

  if (!entry || entry.resetAt <= now) {
    rateLimitStore.set(key, { count: 1, resetAt: now + windowMs });
    return;
  }

  entry.count += 1;
  if (entry.count > limit) {
    throw new ApiError(
      "Trop de tentatives. Veuillez réessayer dans quelques instants.",
      429,
    );
  }
}

export function assertSameOrigin(request) {
  const method = request.method?.toUpperCase() ?? "GET";
  if (method === "GET" || method === "HEAD" || method === "OPTIONS") return;

  const origin = request.headers.get("origin");
  const host = request.headers.get("host");
  if (origin && host) {
    try {
      const originUrl = new URL(origin);
      if (originUrl.host !== host) {
        throw new ApiError("Origine de requête non autorisée.", 403);
      }
    } catch (error) {
      if (error instanceof ApiError) throw error;
      throw new ApiError("Origine de requête invalide.", 403);
    }
  }
}

export function buildPhoneCandidates(rawPhone) {
  const trimmed = String(rawPhone ?? "").trim();
  const digits = trimmed.replace(/[^\d]/g, "");
  const candidates = new Set([trimmed]);
  if (digits) {
    candidates.add(digits);
    candidates.add(`+${digits}`);
    if (digits.startsWith("0") && digits.length === 10) {
      candidates.add(`212${digits.slice(1)}`);
      candidates.add(`+212${digits.slice(1)}`);
    } else if (digits.startsWith("212") && digits.length === 12) {
      candidates.add(`0${digits.slice(3)}`);
    }
  }
  return Array.from(candidates).filter(Boolean);
}

export function normalizeDigits(value) {
  const digits = String(value ?? "").replace(/[^\d]/g, "");
  if (digits.startsWith("212") && digits.length === 12) {
    return `0${digits.slice(3)}`;
  }
  return digits;
}

export function guardianRoute(handler, { requireAuth = true, rateLimitScope } = {}) {
  return async (request, context) => {
    try {
      assertSameOrigin(request);
      if (rateLimitScope) {
        enforceRateLimit(request, rateLimitScope, 30, 60_000);
      }

      let session = null;
      if (requireAuth) {
        session = await getGuardianSession();
        if (!session) {
          throw new ApiError("Authentification requise.", 401);
        }
      }

      const result = await handler(request, context, session);
      if (result instanceof Response) {
        result.headers.set("Cache-Control", "no-store, no-cache, must-revalidate");
        result.headers.set("X-Content-Type-Options", "nosniff");
        return result;
      }
      return noStoreJson(result);
    } catch (error) {
      unstable_rethrow(error);
      if (error instanceof ApiError) {
        return noStoreJson(
          { error: error.message, details: error.details },
          { status: error.status },
        );
      }
      if (error?.name === "ZodError") {
        return noStoreJson(
          {
            error: "Les informations saisies sont invalides.",
            details: formatZodError(error),
          },
          { status: 422 },
        );
      }
      if (error?.code === "P2002") {
        return noStoreJson(
          { error: "Un compte existe déjà avec ces coordonnées." },
          { status: 409 },
        );
      }
      console.error("Guardian API request failed:", error);
      return noStoreJson(
        { error: "Une erreur inattendue est survenue." },
        { status: 500 },
      );
    }
  };
}
