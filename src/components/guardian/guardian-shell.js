"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import {
  ChevronDown,
  Clock3,
  Home,
  LogOut,
  Play,
  Receipt,
} from "lucide-react";
import { cn } from "cn";
import { ToastViewport, apiRequest } from "@/components/owner/shared";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useEffect, useState } from "react";

const guardianNav = [
  { label: "Accueil", href: "/guardian/dashboard", icon: Home },
  { label: "Activités", href: "/guardian/activities", icon: Play },
  { label: "Suivi", href: "/guardian/timeline", icon: Clock3 },
  { label: "Forfaits", href: "/guardian/billing", icon: Receipt },
];

export function GuardianShell({ children }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [loggingOut, setLoggingOut] = useState(false);
  const [guardian, setGuardian] = useState(null);
  const [patients, setPatients] = useState([]);

  const activePatientId = searchParams.get("patientId");

  useEffect(() => {
    let isMounted = true;
    apiRequest("/api/guardian/auth/me")
      .then((data) => {
        if (isMounted) {
          setGuardian(data.guardian);
          setPatients(data.patients ?? []);
        }
      })
      .catch(() => {});
    return () => {
      isMounted = false;
    };
  }, []);

  const guardianName = [guardian?.firstName, guardian?.lastName]
    .filter(Boolean)
    .join(" ");
  const guardianInitials =
    `${guardian?.firstName?.[0] ?? "F"}${guardian?.lastName?.[0] ?? "A"}`.toUpperCase();

  function buildHref(baseHref) {
    if (!activePatientId) return baseHref;
    return `${baseHref}?patientId=${encodeURIComponent(activePatientId)}`;
  }

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await apiRequest("/api/guardian/auth/logout", { method: "POST" });
    } catch {
      // Proceed to login even if cookie already cleared
    } finally {
      window.location.href = "/family-login";
    }
  }

  return (
    <div className="family-theme flex min-h-screen flex-col bg-canvas text-fg">
      <header className="sticky top-0 z-20 border-b border-line/70 bg-surface/95 backdrop-blur">
        <div className="mx-auto flex min-h-16 max-w-3xl items-center justify-between gap-3 px-4">
          <Link
            href={buildHref("/guardian/dashboard")}
            className="flex items-center gap-2.5"
            aria-label="Accueil portail famille OrthoConnect"
          >
            <Image
              src="/assets/images/brand_logo.png"
              alt="OrthoConnect"
              width={220}
              height={48}
              className="h-auto w-[220px] max-w-[48vw]"
              style={{ width: "min(220px, 48vw)", height: "auto" }}
            />
          </Link>

          <nav
            aria-label="Navigation portail famille"
            className="hidden items-center gap-1 md:flex"
          >
            {guardianNav.map((item) => {
              const Icon = item.icon;
              const isActive =
                pathname === item.href ||
                pathname.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.href}
                  href={buildHref(item.href)}
                  aria-current={isActive ? "page" : undefined}
                  className={cn(
                    "inline-flex min-h-10 items-center gap-1.5 rounded-full px-3.5 text-sm font-semibold transition-colors",
                    isActive
                      ? "bg-primary text-primary-fg shadow-xs"
                      : "text-fg hover:bg-surface-soft",
                  )}
                >
                  <Icon className="size-4" aria-hidden="true" />
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                type="button"
                variant="outline"
                disabled={loggingOut}
                aria-label={`Ouvrir le menu du compte${guardianName ? ` de ${guardianName}` : ""}`}
                className="h-14 min-w-28 justify-between gap-2 rounded-full border-primary/20 p-1.5 text-fg hover:bg-surface-soft"
              >
                <span
                  aria-hidden="true"
                  className="grid size-10 shrink-0 place-items-center rounded-full bg-primary/10 text-sm font-bold leading-none text-primary ring-1 ring-primary/15"
                >
                  {guardianInitials}
                </span>
                <ChevronDown
                  className="me-1 size-5 shrink-0 text-fg"
                  aria-hidden="true"
                />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-64">
              <DropdownMenuLabel className="px-2 py-2">
                <span className="block truncate text-sm font-semibold text-fg">
                  {guardianName || "Compte famille"}
                </span>
                {(guardian?.email || guardian?.phonePrimary) && (
                  <span className="mt-0.5 block truncate text-xs font-normal text-muted">
                    {guardian.email || guardian.phonePrimary}
                  </span>
                )}
              </DropdownMenuLabel>
              {patients.length > 0 && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuLabel className="px-2 pt-2 pb-1 text-[11px] font-semibold uppercase tracking-wide">
                    Enfants suivis
                  </DropdownMenuLabel>
                  <div className="space-y-0.5 px-2 pb-2">
                    {patients.map((patient) => {
                      const name = [patient.firstName, patient.lastName]
                        .filter(Boolean)
                        .join(" ");
                      const isActive = patient.id === activePatientId;
                      return (
                        <div
                          key={patient.id}
                          className="flex min-h-9 items-center justify-between gap-3 rounded-md px-2 text-sm text-fg"
                        >
                          <span className="truncate">{name}</span>
                          {isActive && (
                            <span className="shrink-0 text-xs font-medium text-primary">
                              Affiché
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
              <DropdownMenuSeparator />
              <DropdownMenuItem
                variant="destructive"
                disabled={loggingOut}
                onSelect={handleLogout}
                className="min-h-10 px-2"
              >
                <LogOut aria-hidden="true" />
                {loggingOut ? "Déconnexion…" : "Se déconnecter"}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </header>

      <main className="mx-auto w-full max-w-3xl flex-1 px-4 pt-5 pb-28 md:pb-10">
        {children}
      </main>

      {/* Bottom Navigation Bar (Mobile-First) */}
      <nav
        aria-label="Navigation principale mobile"
        className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_20px_rgba(38,70,83,0.08)] backdrop-blur md:hidden"
      >
        {guardianNav.map((item) => {
          const Icon = item.icon;
          const isActive =
            pathname === item.href || pathname.startsWith(`${item.href}/`);

          return (
            <Link
              key={item.href}
              href={buildHref(item.href)}
              aria-current={isActive ? "page" : undefined}
              className={cn(
                "flex min-h-16 flex-col items-center justify-center gap-1 px-1 py-2 text-xs font-semibold transition-colors",
                isActive ? "text-primary" : "text-muted hover:text-fg",
              )}
            >
              <span
                className={cn(
                  "flex h-8 w-12 items-center justify-center rounded-full transition-colors",
                  isActive ? "bg-primary/15 text-primary" : "bg-transparent",
                )}
              >
                <Icon className="size-5" aria-hidden="true" />
              </span>
              <span className="truncate">{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <ToastViewport />
    </div>
  );
}
