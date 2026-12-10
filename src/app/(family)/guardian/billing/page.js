import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getGuardianSession } from "@/lib/guardian-auth";
import { GuardianBilling } from "@/components/guardian/guardian-billing";

export const instant = false;

export default async function GuardianBillingPage() {
  await connection();
  const session = await getGuardianSession();
  if (!session) {
    redirect("/family-login");
  }

  return <GuardianBilling />;
}
