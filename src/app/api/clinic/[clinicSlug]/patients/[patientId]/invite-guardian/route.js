import crypto from "node:crypto";
import { prisma } from "@/lib/db/prisma";
import { clinicRoute } from "@/lib/clinic-route";
import { ApiError } from "@/lib/owner-api";

export const POST = clinicRoute(
  "patients.update",
  async (request, { params }, { clinicId, session }) => {
    const { patientId } = await params;

    const patient = await prisma.patient.findFirst({
      where: { id: patientId, clinicId, deletedAt: null },
      include: {
        clinic: { select: { name: true } },
        guardian: {
          include: {
            auth: {
              select: { id: true, status: true },
            },
          },
        },
      },
    });

    if (!patient || !patient.guardian || patient.guardian.deletedAt) {
      throw new ApiError("Patient ou tuteur introuvable.", 404);
    }

    if (patient.guardian.auth) {
      throw new ApiError(
        "Ce tuteur a déjà été invité au portail famille.",
        409,
      );
    }

    const phone = patient.guardian.phonePrimary?.trim();
    if (!phone) {
      throw new ApiError(
        "Le numéro de téléphone principal du tuteur est requis pour l'invitation.",
        422,
      );
    }

    const normalizedEmail = patient.guardian.email?.trim()
      ? patient.guardian.email.trim().toLowerCase()
      : null;

    if (normalizedEmail) {
      const emailTaken = await prisma.guardianAuth.findUnique({
        where: { email: normalizedEmail },
        select: { id: true },
      });
      if (emailTaken) {
        throw new ApiError(
          "Cette adresse e-mail est déjà utilisée par un autre compte portail.",
          409,
        );
      }
    }

    const token = crypto.randomBytes(32).toString("hex");
    const inviteTokenExpiry = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    const auth = await prisma.guardianAuth.create({
      data: {
        guardianId: patient.guardian.id,
        phone,
        email: normalizedEmail,
        status: "INVITED",
        inviteToken: token,
        inviteTokenExpiry,
      },
      select: {
        id: true,
        status: true,
        lastLoginAt: true,
        createdAt: true,
      },
    });

    const origin =
      process.env.NEXTAUTH_URL || new URL(request.url).origin;
    const baseUrl = origin.replace(/\/$/, "");
    const inviteUrl = `${baseUrl}/guardian/invite/${token}`;

    return Response.json(
      {
        inviteUrl,
        auth,
        phone,
        patientFirstName: patient.firstName,
        guardianName: `${patient.guardian.firstName} ${patient.guardian.lastName}`,
        clinicName: patient.clinic.name,
        inviterName: session.user?.name || patient.clinic.name,
      },
      { status: 201 },
    );
  },
);
