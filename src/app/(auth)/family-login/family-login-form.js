"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LoaderCircle, LogIn } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PasswordInput, RequiredLabel } from "@/components/shared/form-fields";
import { apiRequest } from "@/components/owner/shared";

export function FamilyLoginForm() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setIsSubmitting(true);

    try {
      await apiRequest("/api/guardian/auth/login", {
        method: "POST",
        body: JSON.stringify({
          identifier: event.currentTarget.phone.value,
          password: event.currentTarget.password.value,
        }),
      });
      router.replace("/guardian/dashboard");
      router.refresh();
    } catch (requestError) {
      setError(
        requestError.message || "La connexion a échoué. Veuillez réessayer.",
      );
      setIsSubmitting(false);
    }
  }

  return (
    <form className="space-y-5" onSubmit={handleSubmit}>
      <div className="space-y-2">
        <RequiredLabel htmlFor="phone" required>
          Téléphone ou e-mail
        </RequiredLabel>
        <Input
          id="phone"
          name="phone"
          type="text"
          autoComplete="username"
          placeholder="+212 6 00 00 00 00"
          required
        />
      </div>
      <div className="space-y-2">
        <RequiredLabel htmlFor="family-password" required>
          Mot de passe
        </RequiredLabel>
        <PasswordInput
          id="family-password"
          name="password"
          autoComplete="current-password"
          placeholder="Votre mot de passe"
          required
        />
      </div>
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
      <Button
        type="submit"
        className="w-full"
        size="lg"
        disabled={isSubmitting}
      >
        {isSubmitting ? (
          <LoaderCircle className="animate-spin" aria-hidden="true" />
        ) : (
          <LogIn aria-hidden="true" />
        )}
        {isSubmitting ? "Connexion…" : "Se connecter"}
      </Button>
    </form>
  );
}
