"use client";

import { Info, LoaderCircle } from "lucide-react";
import { cn } from "cn";

const avatarColors = [
  "bg-primary text-primary-fg",
  "bg-accent-2 text-fg",
  "bg-info text-primary-fg",
  "bg-indigo text-primary-fg",
];

function getInitials(patient) {
  return `${patient.firstName?.[0] ?? ""}${patient.lastName?.[0] ?? ""}`.toUpperCase();
}

export function ChildSelector({ patients = [], activePatientId, onSelect }) {
  if (!patients || patients.length <= 1) return null;

  return (
    <div className="space-y-2">
      <p className="text-xs font-semibold uppercase tracking-wider text-muted">
        Mes enfants
      </p>
      <div className="flex gap-2.5 overflow-x-auto pb-1">
        {patients.map((child, idx) => {
          const isSelected = child.id === activePatientId;
          const colorClass = avatarColors[idx % avatarColors.length];
          return (
            <button
              key={child.id}
              type="button"
              onClick={() => onSelect(child.id)}
              aria-pressed={isSelected}
              className={cn(
                "flex min-h-12 shrink-0 items-center gap-2.5 rounded-full border-2 px-3 py-1.5 text-sm font-semibold transition-all",
                isSelected
                  ? "border-primary bg-surface shadow-sm ring-2 ring-primary/20"
                  : "border-line/70 bg-surface/70 text-muted hover:border-primary/50 hover:bg-surface hover:text-fg",
              )}
            >
              <span
                className={cn(
                  "flex size-8 items-center justify-center rounded-full text-xs font-bold",
                  colorClass,
                )}
              >
                {getInitials(child)}
              </span>
              <span>{child.firstName}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function GuardianInfoAlert({ children, className }) {
  return (
    <div
      className={cn(
        "flex items-start gap-3 rounded-2xl border border-primary/20 bg-primary/10 p-3.5 text-sm text-fg",
        className,
      )}
    >
      <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-primary/15 text-primary">
        <Info className="size-4" aria-hidden="true" />
      </span>
      <div className="pt-0.5 leading-relaxed">{children}</div>
    </div>
  );
}

export function GuardianEmptyState({ Icon, title, subtitle, action }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-3xl border-2 border-dashed border-line bg-surface/80 px-5 py-10 text-center">
      <div className="mb-3 flex size-14 items-center justify-center rounded-2xl bg-surface-soft text-primary">
        <Icon className="size-7" aria-hidden="true" />
      </div>
      <h3 className="text-base font-bold text-fg">{title}</h3>
      <p className="mt-1 max-w-sm text-sm text-muted">{subtitle}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function GuardianLoading({ label = "Chargement de votre espace…" }) {
  return (
    <div
      role="status"
      className="flex flex-col items-center justify-center gap-3 py-16 text-center text-sm font-medium text-muted"
    >
      <LoaderCircle className="size-8 animate-spin text-primary" aria-hidden="true" />
      <span>{label}</span>
    </div>
  );
}
