import { auth } from "../../../../auth";
import { redirect } from "next/navigation";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
} from "@/components/ui/card";
import { LoginForm } from "./login-form";

export const instant = false;

export default async function LoginPage() {
  const session = await auth();
  if (session?.user?.id) redirect("/redirect");

  return (
    <Card>
      <CardHeader>
        <h1 className="text-2xl font-semibold">Connexion</h1>
        <CardDescription>
          Connectez-vous à votre espace OrthoConnect.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <LoginForm />
      </CardContent>
    </Card>
  );
}
