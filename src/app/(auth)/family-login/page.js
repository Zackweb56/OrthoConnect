import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getGuardianSession } from "@/lib/guardian-auth";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
} from "@/components/ui/card";
import { FamilyLoginForm } from "./family-login-form";

export const instant = false;

export default async function FamilyLoginPage() {
  await connection();
  const session = await getGuardianSession();
  if (session) redirect("/guardian/dashboard");

  return (
    <Card>
      <CardHeader>
        <h1 className="text-2xl font-semibold">Espace famille</h1>
        <CardDescription>
          Retrouvez les activités et le suivi de votre enfant.
        </CardDescription>
        <p className="text-sm text-muted">Bienvenue dans votre espace.</p>
      </CardHeader>
      <CardContent>
        <FamilyLoginForm />
      </CardContent>
    </Card>
  );
}
