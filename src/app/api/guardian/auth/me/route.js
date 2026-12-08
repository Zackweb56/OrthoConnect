import { guardianRoute, noStoreJson } from "@/lib/guardian-auth";

export const GET = guardianRoute(async (_request, _context, session) => {
  return noStoreJson({
    guardian: session.guardian,
    clinic: session.clinic,
    patients: session.patients,
    lastLoginAt: session.lastLoginAt,
  });
});
