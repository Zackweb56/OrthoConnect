"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, CheckCircle2, LoaderCircle, Phone } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { PasswordInput, RequiredLabel } from "@/components/shared/form-fields";
import { ErrorBanner, apiRequest } from "@/components/owner/shared";

export function GuardianInviteForm({
  token,
  status,
  phone,
  guardianName,
  clinicName,
}) {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (status !== "VALID") {
    return (
      <Card>
        <CardHeader className="space-y-2 text-center">
          <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-danger/15 text-danger">
            <AlertTriangle className="size-7" aria-hidden="true" />
          </div>
          <CardTitle className="text-xl font-bold">
            {status === "EXPIRED"
              ? "Invitation expirée"
              : "Lien d’invitation invalide"}
          </CardTitle>
          <CardDescription>
            {status === "EXPIRED"
              ? "Ce lien d’invitation a expiré (validité de 7 jours). Demandez un nouveau lien à votre cabinet."
              : "Ce lien d’invitation n’est plus valide ou a déjà été utilisé pour activer votre compte."}
          </CardDescription>
        </CardHeader>
        <CardContent className="flex justify-center">
          <Button asChild size="lg" className="w-full">
            <Link href="/family-login">Aller à la connexion</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");

    if (password.length < 8) {
      setError("Le mot de passe doit contenir au moins 8 caractères.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Les deux mots de passe ne correspondent pas.");
      return;
    }

    setIsSubmitting(true);
    try {
      await apiRequest("/api/guardian/auth/accept-invite", {
        method: "POST",
        body: JSON.stringify({ token, password }),
      });
      router.replace("/guardian/dashboard");
      router.refresh();
    } catch (requestError) {
      setError(requestError.message);
      setIsSubmitting(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <h1 className="text-2xl font-semibold">Bienvenue sur OrthoConnect</h1>
        <CardDescription>
          {clinicName ? (
            <>
              <strong>{clinicName}</strong> vous invite à activer votre espace
              famille
              {guardianName ? ` (${guardianName})` : ""}.
            </>
          ) : (
            "Créez votre mot de passe pour accéder au suivi de votre enfant."
          )}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-5">
          <ErrorBanner message={error} />

          <div className="space-y-2">
            <label htmlFor="invite-phone" className="text-sm font-medium">
              Numéro de téléphone
            </label>
            <div className="relative">
              <Phone
                className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted"
                aria-hidden="true"
              />
              <Input
                id="invite-phone"
                type="tel"
                readOnly
                value={phone}
                className="bg-surface-soft/70 ps-9 font-medium"
              />
            </div>
          </div>

          <div className="space-y-2">
            <RequiredLabel htmlFor="invite-password" required>
              Créer votre mot de passe (8 caractères min.)
            </RequiredLabel>
            <PasswordInput
              id="invite-password"
              autoComplete="new-password"
              placeholder="Minimum 8 caractères"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={8}
            />
          </div>

          <div className="space-y-2">
            <RequiredLabel htmlFor="invite-confirm-password" required>
              Confirmer le mot de passe
            </RequiredLabel>
            <PasswordInput
              id="invite-confirm-password"
              autoComplete="new-password"
              placeholder="Retapez votre mot de passe"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              required
              minLength={8}
            />
          </div>

          <Button
            type="submit"
            size="lg"
            disabled={isSubmitting}
            className="w-full"
          >
            {isSubmitting ? (
              <>
                <LoaderCircle className="animate-spin" aria-hidden="true" />
                Activation du compte…
              </>
            ) : (
              <>
                <CheckCircle2 aria-hidden="true" />
                Activer mon espace famille
              </>
            )}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
