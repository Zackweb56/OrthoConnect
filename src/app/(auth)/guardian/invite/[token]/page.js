import { prisma } from "@/lib/db/prisma";
import { GuardianInviteForm } from "@/components/guardian/guardian-invite-form";

export const instant = false;

export default async function GuardianInvitePage({ params }) {
  const { token } = await params;

  const authRecord = token
    ? await prisma.guardianAuth.findUnique({
        where: { inviteToken: token },
        include: {
          guardian: {
            include: {
              clinic: { select: { name: true, isActive: true, deletedAt: true } },
            },
          },
        },
      })
    : null;

  let status = "INVALID";
  if (
    authRecord &&
    authRecord.status === "INVITED" &&
    authRecord.guardian &&
    authRecord.guardian.deletedAt === null &&
    authRecord.guardian.clinic &&
    authRecord.guardian.clinic.deletedAt === null &&
    authRecord.guardian.clinic.isActive
  ) {
    if (
      authRecord.inviteTokenExpiry &&
      authRecord.inviteTokenExpiry <= new Date()
    ) {
      status = "EXPIRED";
    } else {
      status = "VALID";
    }
  }

  return (
    <GuardianInviteForm
      token={token}
      status={status}
      phone={authRecord?.phone ?? ""}
      guardianName={
        authRecord?.guardian
          ? `${authRecord.guardian.firstName} ${authRecord.guardian.lastName}`
          : ""
      }
      clinicName={authRecord?.guardian?.clinic?.name ?? ""}
    />
  );
}
