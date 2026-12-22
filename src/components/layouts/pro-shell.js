"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import Pusher from "pusher-js";
import {
  Bell,
  ChevronDown,
  CircleUserRound,
  LoaderCircle,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  X,
} from "lucide-react";
import { resolveThemeClass, PALETTES } from "@/config/theme";
import { getNavigationIcon } from "@/config/navigation-icons";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Separator } from "@/components/ui/separator";
import { SignOutItem } from "@/components/layouts/sign-out-item";
import { Modal, ToastViewport, apiRequest, notifyToast } from "@/components/owner/shared";
import { cn } from "cn";

export function ProShell({ nav, title, user, clinicId, children, permissions = [] }) {
  const pathname = usePathname();
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [showPractitionerPing, setShowPractitionerPing] = useState(false);
  const [isPingSubmitting, setIsPingSubmitting] = useState(false);
  const themeClass = resolveThemeClass(PALETTES.PRO);
  const initials = (user?.name || user?.email || "OC")
    .split(/[\s@]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("");
  const visibleNav = nav.filter((item) => {
    if (!item.permission) return true;
    if (Array.isArray(item.permission)) {
      return item.permission.some((p) => permissions.includes(p));
    }
    return permissions.includes(item.permission);
  });
  const clinicSlug = pathname.split("/").filter(Boolean)[0];
  const isClinicAdmin = user?.role === "clinic_admin";

  useEffect(() => {
    if (!clinicId || isClinicAdmin) return undefined;
    const key = process.env.NEXT_PUBLIC_PUSHER_KEY;
    const cluster = process.env.NEXT_PUBLIC_PUSHER_CLUSTER;
    if (!key || !cluster) return undefined;

    const pusher = new Pusher(key, {
      cluster,
      forceTLS: true,
      enabledTransports: ["xhr_streaming", "xhr_polling"],
    });
    const channelName = `clinic-${clinicId}`;
    const channel = pusher.subscribe(channelName);
    const readySound = new Audio("/assets/sounds/sound_type_01.mp3");
    readySound.preload = "auto";
    const pingSound = new Audio("/assets/sounds/sound_type_02.mp3");
    pingSound.preload = "auto";
    const sounds = [
      { audio: readySound, label: "Ready", unlocked: false, pending: false },
      { audio: pingSound, label: "Ping", unlocked: false, pending: false },
    ];
    const playSound = (entry) => {
      entry.audio.currentTime = 0;
      entry.audio.play().then(() => {
        entry.unlocked = true;
        entry.pending = false;
      }).catch((error) => {
        entry.pending = true;
        console.warn(`${entry.label} notification sound playback failed:`, error);
      });
    };
    const unlockAudio = () => {
      for (const entry of sounds) {
        if (entry.unlocked) continue;
        entry.audio.muted = true;
        entry.audio.play().then(() => {
          entry.audio.pause();
          entry.audio.currentTime = 0;
          entry.audio.muted = false;
          entry.unlocked = true;
          if (entry.pending) playSound(entry);
        }).catch(() => {
          entry.audio.muted = false;
        });
      }
    };
    window.addEventListener("pointerdown", unlockAudio);
    window.addEventListener("keydown", unlockAudio);
    channel.bind("specialist_ping", () => {
      setShowPractitionerPing(true);
      playSound(sounds[1]);
    });
    channel.bind("specialist_ready", () => playSound(sounds[0]));
    return () => {
      window.removeEventListener("pointerdown", unlockAudio);
      window.removeEventListener("keydown", unlockAudio);
      for (const entry of sounds) entry.audio.pause();
      channel.unbind_all();
      pusher.unsubscribe(channelName);
      pusher.disconnect();
    };
  }, [clinicId, isClinicAdmin]);

  async function pingPractitioner() {
    setIsPingSubmitting(true);
    try {
      await apiRequest(`/api/clinic/${encodeURIComponent(clinicSlug)}/status/ping`, { method: "POST" });
      notifyToast("Appel envoyé à l’accueil.");
    } catch (error) {
      notifyToast(error.message, "error");
    } finally {
      setIsPingSubmitting(false);
    }
  }

  return (
    <div className={cn(themeClass, "flex min-h-screen bg-canvas text-fg")}>
      {isMobileMenuOpen && (
        <button
          type="button"
          aria-label="Fermer le menu de navigation"
          className="fixed inset-0 z-40 bg-fg/30 md:hidden"
          onClick={() => setIsMobileMenuOpen(false)}
        />
      )}
      <aside
        className={cn(
          "fixed inset-y-0 start-0 z-50 flex h-dvh w-72 flex-col border-e border-line bg-surface transition-[width] md:sticky md:top-0 md:z-10 md:h-screen",
          isMobileMenuOpen ? "flex" : "hidden md:flex",
          isCollapsed ? "md:w-20" : "md:w-64",
        )}
      >
        <div className="flex h-16 items-center justify-between gap-3 px-4">
          <Link
            href="/"
            className="flex min-w-0 items-center"
            aria-label="Accueil OrthoConnect"
            title="Accueil OrthoConnect"
            onClick={() => setIsMobileMenuOpen(false)}
          >
            {isCollapsed ? (
              <Image
                src="/assets/images/logo.png"
                alt="OrthoConnect"
                width={44}
                height={44}
              />
            ) : (
              <Image
                src="/assets/images/brand_logo.png"
                alt="OrthoConnect"
                width={220}
                height={44}
              />
            )}
          </Link>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="hidden md:inline-flex"
            aria-label={isCollapsed ? "Développer le menu" : "Réduire le menu"}
            aria-expanded={!isCollapsed}
            onClick={() => setIsCollapsed((collapsed) => !collapsed)}
          >
            {isCollapsed ? (
              <PanelLeftOpen aria-hidden="true" />
            ) : (
              <PanelLeftClose aria-hidden="true" />
            )}
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="md:hidden"
            aria-label="Fermer le menu de navigation"
            onClick={() => setIsMobileMenuOpen(false)}
          >
            <X aria-hidden="true" />
          </Button>
        </div>
        <Separator />
        <nav aria-label="Navigation principale" className="flex-1 overflow-y-auto p-3">
          <ul className="space-y-1">
            {visibleNav.map((item) => {
              const Icon = getNavigationIcon(item.icon);
              const isActive =
                pathname === item.href || pathname.startsWith(`${item.href}/`);

              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={isActive ? "page" : undefined}
                    aria-label={isCollapsed ? item.label : undefined}
                    title={item.label}
                    className={cn(
                      "flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      isActive
                        ? "bg-primary text-primary-fg hover:bg-primary-hover"
                        : "text-fg hover:bg-surface-soft",
                      isCollapsed && "md:justify-center md:px-0",
                    )}
                    onClick={() => setIsMobileMenuOpen(false)}
                  >
                    <Icon className="size-5 shrink-0" aria-hidden="true" />
                    <span className={cn(isCollapsed && "md:sr-only")}>
                      {item.label}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
        <div className={cn("p-3", isCollapsed && "md:px-2")}>
          <p
            className={cn(
              "text-xs text-muted",
              isCollapsed && "md:sr-only",
            )}
          >
            Espace propriétaire
          </p>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex min-h-16 items-center justify-between gap-3 border-b border-line bg-canvas/95 px-4 backdrop-blur sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="md:hidden"
              aria-label="Ouvrir le menu de navigation"
              aria-expanded={isMobileMenuOpen}
              onClick={() => setIsMobileMenuOpen(true)}
            >
              <Menu aria-hidden="true" />
            </Button>
            <h1 className="truncate text-lg font-semibold sm:text-xl">{title}</h1>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {isClinicAdmin && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="size-10 px-0 sm:h-10 sm:w-auto sm:px-3"
                aria-label="Appeler l’accueil"
                title="Appeler l’accueil"
                disabled={isPingSubmitting}
                onClick={pingPractitioner}
              >
                {isPingSubmitting ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : <Bell aria-hidden="true" />}
                <span className="hidden sm:inline">{isPingSubmitting ? "Envoi…" : "Appeler l’accueil"}</span>
              </Button>
            )}
            <div
              aria-label="Sélecteur de langue"
              className="hidden items-center gap-1 sm:flex"
            >
              <Button type="button" variant="ghost" size="sm" disabled>
                FR
              </Button>
              <Button type="button" variant="ghost" size="sm" disabled>
                AR
              </Button>
            </div>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  className="gap-2 px-2"
                  aria-label="Ouvrir le menu du compte"
                >
                  <Avatar>
                    <AvatarFallback>{initials}</AvatarFallback>
                  </Avatar>
                  <span className="hidden max-w-36 truncate text-start sm:inline">
                    {user?.name || user?.email || "Compte"}
                  </span>
                  <ChevronDown className="size-4" aria-hidden="true" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuLabel>
                  <span className="block text-sm font-semibold text-fg">
                    {user?.name || "Utilisateur"}
                  </span>
                  {user?.email && (
                    <span className="block max-w-60 truncate text-xs font-normal">
                      {user.email}
                    </span>
                  )}
                  {user?.role && (
                    <span className="mt-1 block text-xs font-normal">
                      {userRoleLabel(user.role)}
                    </span>
                  )}
                </DropdownMenuLabel>
                {user?.clinicId && clinicSlug && (
                  <DropdownMenuItem asChild>
                    <Link
                      href={`/${encodeURIComponent(clinicSlug)}/settings?section=account`}
                    >
                      <CircleUserRound aria-hidden="true" />
                      Mon profil
                    </Link>
                  </DropdownMenuItem>
                )}
                <SignOutItem />
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>
        <main className="w-full flex-1 bg-canvas">
          <div className="mx-auto w-full max-w-7xl px-3 py-4 sm:px-6 sm:py-6 lg:px-8">
            {children}
          </div>
        </main>
      </div>
      <ToastViewport />
      {showPractitionerPing && !isClinicAdmin && (
        <Modal title="Appel du praticien" onClose={() => setShowPractitionerPing(false)}>
          <div role="alert" aria-live="assertive" className="space-y-5 text-center">
            <div className="mx-auto flex size-20 items-center justify-center rounded-full bg-danger/10 text-danger">
              <Bell className="size-10 animate-pulse motion-reduce:animate-none" aria-hidden="true" />
            </div>
            <div>
              <p className="text-xl font-semibold">Le praticien vous appelle.</p>
              <p className="mt-2 text-base text-muted">Merci de vous présenter ou de répondre dès que possible.</p>
            </div>
            <Button type="button" size="lg" onClick={() => setShowPractitionerPing(false)}>J’ai compris</Button>
          </div>
        </Modal>
      )}
    </div>
  );
}

function userRoleLabel(role) {
  if (role === "clinic_admin") return "Administrateur du cabinet";
  return role
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}
