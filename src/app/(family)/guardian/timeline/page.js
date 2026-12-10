import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getGuardianSession } from "@/lib/guardian-auth";
import { GuardianTimeline } from "@/components/guardian/guardian-timeline";

export const instant = false;

export default async function GuardianTimelinePage() {
  await connection();
  const session = await getGuardianSession();
  if (!session) {
    redirect("/family-login");
  }

  return <GuardianTimeline />;
}
