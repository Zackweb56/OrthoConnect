"use client";

import { useEffect, useState } from "react";
import {
  Check,
  CheckCircle2,
  LoaderCircle,
  TriangleAlert,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Alert } from "@/components/ui/alert";

export {
  FieldError,
  PasswordInput,
  RequiredFieldsNotice,
  RequiredLabel,
} from "@/components/shared/form-fields";
export { LoadingState } from "@/components/shared/loading-state";

export class ApiRequestError extends Error {
  constructor(message, fieldErrors = {}) {
    super(message);
    this.name = "ApiRequestError";
    this.fieldErrors = fieldErrors;
  }
}

export async function apiRequest(url, options) {
  let response;
  try {
    const isFormData =
      typeof FormData !== "undefined" && options?.body instanceof FormData;
    response = await fetch(url, {
      ...options,
      headers: {
        ...(options?.body && !isFormData
          ? { "Content-Type": "application/json" }
          : {}),
        ...options?.headers,
      },
    });
  } catch {
    throw new Error("Impossible de joindre le serveur. Vérifiez votre connexion.");
  }
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const fieldErrors = payload.details?.fieldErrors ?? {};
    const fieldSummary = Object.entries(fieldErrors)
      .flatMap(([field, messages]) =>
        (Array.isArray(messages) ? messages : [messages]).map(
          (message) => `${validationFieldLabel(field)} : ${message}`,
        ),
      )
      .join(" ");
    throw new ApiRequestError(
      [
        payload.message ?? payload.error ?? `La requête a échoué (${response.status}).`,
        fieldSummary,
        ...(payload.details?.formErrors ?? []),
      ]
        .filter(Boolean)
        .join(" "),
      fieldErrors,
    );
  }
  return payload;
}

function validationFieldLabel(field) {
  const [baseField, detail] = field.split(".");
  const labels = {
    name: "Nom",
    email: "Adresse e-mail",
    password: "Mot de passe",
    currentPassword: "Mot de passe actuel",
    confirmPassword: "Confirmation du mot de passe",
    role: "Rôle",
    permissionIds: "Permissions",
    phone: "Téléphone",
    address: "Adresse",
    city: "Ville",
    logoPath: "Logo",
    timezone: "Fuseau horaire",
    openingHours: "Horaires d’ouverture",
    isActive: "Statut",
  };
  if (baseField === "openingHours" && detail) {
    const days = {
      monday: "lundi",
      tuesday: "mardi",
      wednesday: "mercredi",
      thursday: "jeudi",
      friday: "vendredi",
      saturday: "samedi",
      sunday: "dimanche",
    };
    return `Horaires d’ouverture (${days[detail] ?? detail})`;
  }
  return (
    labels[field] ??
    field
      .replaceAll(".", " ")
      .replace(/([a-z])([A-Z])/g, "$1 $2")
  );
}

export function notifyToast(message, type = "success") {
  window.dispatchEvent(
    new CustomEvent("orthoconnect:toast", { detail: { message, type } }),
  );
}

export function ToastViewport() {
  const [toast, setToast] = useState(null);

  useEffect(() => {
    function showToast(event) {
      setToast({ ...event.detail, id: Date.now() });
    }

    window.addEventListener("orthoconnect:toast", showToast);
    return () => window.removeEventListener("orthoconnect:toast", showToast);
  }, []);

  useEffect(() => {
    if (!toast) return undefined;
    const timeout = window.setTimeout(() => setToast(null), 4000);
    return () => window.clearTimeout(timeout);
  }, [toast]);

  if (!toast) return null;
  const Icon = toast.type === "error" ? TriangleAlert : CheckCircle2;

  return (
    <div
      role={toast.type === "error" ? "alert" : "status"}
      aria-live={toast.type === "error" ? "assertive" : "polite"}
      className="fixed bottom-4 end-4 z-[100] flex max-w-sm items-center gap-3 rounded-xl border border-line bg-surface p-4 text-fg shadow-xl"
    >
      <Icon
        className={`size-5 shrink-0 ${toast.type === "error" ? "text-danger" : "text-success"}`}
        aria-hidden="true"
      />
      <p className="flex-1 text-sm">{toast.message}</p>
      <Button
        type="button"
        size="icon"
        variant="ghost"
        aria-label="Fermer la notification"
        onClick={() => setToast(null)}
      >
        <X aria-hidden="true" />
      </Button>
    </div>
  );
}

export function Modal({ title, onClose, children }) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-fg/40 p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="max-h-[90vh] w-full max-w-[95vw] overflow-y-auto rounded-xl bg-surface p-4 text-fg shadow-xl sm:max-w-xl sm:p-6"
      >
        <div className="mb-5 flex items-center justify-between gap-4">
          <h2 className="text-lg font-semibold">{title}</h2>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Fermer"
            onClick={onClose}
          >
            <X aria-hidden="true" />
          </Button>
        </div>
        {children}
      </section>
    </div>
  );
}

export function ConfirmDialog({
  title,
  description,
  confirmLabel = "Confirmer",
  variant = "default",
  onConfirm,
  onCancel,
  isLoading = false,
}) {
  const ConfirmIcon = variant === "destructive" ? TriangleAlert : variant === "success" ? CheckCircle2 : Check;
  return (
    <Modal title={title} onClose={() => !isLoading && onCancel()}>
      <div className="space-y-5">
        <p className="text-sm text-muted">{description}</p>
        <div className="flex justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={isLoading}
            onClick={onCancel}
          >
            <X aria-hidden="true" />
            Annuler
          </Button>
          <Button
            type="button"
            variant={variant}
            disabled={isLoading}
            onClick={onConfirm}
          >
            {isLoading && <LoaderCircle className="animate-spin" aria-hidden="true" />}
            {!isLoading && <ConfirmIcon aria-hidden="true" />}
            {confirmLabel}
          </Button>
        </div>
      </div>
    </Modal>
  );
}

export function StatusBadge({ status }) {
  const variant = {
    paid: "success",
    active: "success",
    trialing: "info",
    pending: "warning",
    past_due: "danger",
    cancelled: "danger",
    failed: "danger",
    canceled: "danger",
    inactive: "warning",
    suspended: "danger",
    expired: "warning",
    unpaid: "warning",
    unknown: "info",
  }[status] ?? "primary";
  const labels = {
    paid: "Payé",
    active: "Actif",
    trialing: "En essai",
    pending: "En attente",
    past_due: "En retard",
    cancelled: "Annulé",
    canceled: "Annulé",
    failed: "Échoué",
    inactive: "Inactif",
    suspended: "Suspendu",
    expired: "Expiré",
    unpaid: "Non payé",
    unknown: "Non applicable",
  };
  const descriptions = {
    paid: "Le paiement de cette période a été reçu et enregistré.",
    active: "L’abonnement est actif et sa période de validité est en cours.",
    trialing: "Le cabinet utilise actuellement sa période d’essai gratuite.",
    pending: "La facture est créée et attend encore l’enregistrement du paiement.",
    past_due: "La période est arrivée à échéance sans renouvellement confirmé.",
    cancelled: "L’abonnement a été annulé et ne sera pas renouvelé.",
    canceled: "L’abonnement a été annulé et ne sera pas renouvelé.",
    failed: "Le paiement a échoué et n’a pas été confirmé.",
    inactive: "Le compte du cabinet est désactivé.",
    suspended: "Le cabinet est suspendu et ne peut pas utiliser son espace.",
    expired: "La période de validité de l’abonnement est terminée.",
    unpaid: "Aucun paiement n’a été enregistré pour la période concernée.",
    unknown: "Le statut ne peut pas être déterminé à partir des données disponibles.",
  };
  return (
    <Badge variant={variant} title={descriptions[status] ?? status ?? "Statut inconnu"}>
      {labels[status] ?? status ?? "—"}
    </Badge>
  );
}

export function PaymentMethodBadge({ method }) {
  const methods = {
    cash: {
      label: "Espèces",
      description: "Paiement enregistré en espèces.",
      variant: "info",
    },
    bank_transfer: {
      label: "Virement bancaire",
      description: "Paiement enregistré par virement bancaire.",
      variant: "secondary",
    },
  };
  const paymentMethod = methods[method];
  return (
    <Badge
      variant={paymentMethod?.variant ?? "outline"}
      title={
        paymentMethod?.description ??
        "Aucun mode de paiement n’a encore été enregistré pour cette facture."
      }
    >
      {paymentMethod?.label ?? "Non renseigné"}
    </Badge>
  );
}

export function ErrorBanner({ message }) {
  if (!message) return null;
  return (
    <Alert variant="danger" className="rounded-lg p-3">
      {message}
    </Alert>
  );
}

export function formatMad(amount) {
  return new Intl.NumberFormat("fr-MA", {
    style: "currency",
    currency: "MAD",
  }).format(Number(amount ?? 0));
}

export function formatDate(value) {
  if (!value) return "—";
  return new Intl.DateTimeFormat("fr-FR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(new Date(value));
}

export function formatDateTime(value) {
  if (!value) return "—";
  return new Intl.DateTimeFormat("fr-FR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(new Date(value));
}
