import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getGuardianSession } from "@/lib/guardian-auth";
import { GuardianActivities } from "@/components/guardian/guardian-activities";

export const instant = false;

export default async function GuardianActivitiesPage() {
  await connection();
  const session = await getGuardianSession();
  if (!session) {
    redirect("/family-login");
  }

  return <GuardianActivities />;
}
