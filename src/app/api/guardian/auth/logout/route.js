import {
  clearGuardianSessionCookie,
  guardianRoute,
  noStoreJson,
} from "@/lib/guardian-auth";

export const POST = guardianRoute(
  async () => {
    const response = noStoreJson({ ok: true });
    return clearGuardianSessionCookie(response);
  },
  { requireAuth: false },
);
