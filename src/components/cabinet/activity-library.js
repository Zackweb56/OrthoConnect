"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  FileText,
  Gamepad2,
  Image as ImageIcon,
  Info,
  Library,
  List,
  Play,
  RefreshCw,
  Search,
} from "lucide-react";
import library from "@/lib/activities-library.json";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tooltip } from "@/components/ui/tooltip";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/owner/shared";
import { flattenActivities } from "@/lib/activities-library";

const layoutIcons = {
  GUIDED_EXERCISE: Play,
  FLASHCARDS: List,
  INTERACTIVE_GAME: Gamepad2,
  DAILY_ROUTINE: ImageIcon,
  PRINTABLE_WORKSHEET: FileText,
};

const layoutDescriptions = {
  GUIDED_EXERCISE: "Exercice guidé avec vidéo",
  FLASHCARDS: "Cartes illustrées pour s’entraîner",
  INTERACTIVE_GAME: "Jeu interactif",
  DAILY_ROUTINE: "Routine quotidienne illustrée",
  PRINTABLE_WORKSHEET: "Fiche d’exercices à imprimer",
};

const layoutTabs = [
  { id: "all", label: "Toutes", icon: Library },
  { id: "GUIDED_EXERCISE", label: "Exercices guidés", icon: Play },
  { id: "FLASHCARDS", label: "Cartes illustrées", icon: List },
  { id: "INTERACTIVE_GAME", label: "Jeux interactifs", icon: Gamepad2 },
  { id: "DAILY_ROUTINE", label: "Routines quotidiennes", icon: ImageIcon },
  { id: "PRINTABLE_WORKSHEET", label: "Fiches à imprimer", icon: FileText },
];

const layoutLabels = {
  GUIDED_EXERCISE: "Exercice guidé",
  FLASHCARDS: "Cartes illustrées",
  INTERACTIVE_GAME: "Jeu interactif",
  DAILY_ROUTINE: "Routine quotidienne",
  PRINTABLE_WORKSHEET: "Fiche PDF",
};

function activitySummary(instructions = "") {
  const firstParagraph = instructions.trim().split(/\n\s*\n/)[0] ?? "";
  const summary = firstParagraph.replace(/^Objectif\s*:\s*/i, "").trim();
  if (summary.length <= 150) return summary;
  return `${summary.slice(0, 147).trimEnd()}…`;
}

export function ActivityLibrary({ clinicSlug }) {
  const [search, setSearch] = useState("");
  const [domainId, setDomainId] = useState("");
  const [skillId, setSkillId] = useState("");
  const [layoutFilter, setLayoutFilter] = useState("all");
  const [details, setDetails] = useState(null);
  const activities = useMemo(() => flattenActivities(), []);
  const filtered = activities.filter((activity) => {
    const matchesSearch = `${activity.title_fr} ${activity.instructions_fr}`
      .toLowerCase()
      .includes(search.toLowerCase());
    return matchesSearch &&
      (!domainId || activity.domainId === domainId) &&
      (!skillId || activity.skillId === skillId) &&
      (layoutFilter === "all" || activity.layoutType === layoutFilter);
  });
  const availableSkills = domainId
    ? library.domains.find((domain) => domain.id === domainId)?.skills ?? []
    : library.domains.flatMap((domain) => domain.skills);

  return (
    <section className="space-y-6">
      <header className="grid grid-cols-[minmax(0,1fr)_5rem] gap-4 rounded-2xl border border-line bg-gradient-to-br from-surface via-surface to-surface-soft p-5 sm:grid-cols-[minmax(0,1fr)_minmax(10rem,16rem)] sm:p-6">
        <div className="flex min-w-0 items-center gap-4">
          <span className="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary sm:size-16">
            <Library className="size-7 sm:size-8" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h1 className="text-xl font-semibold sm:text-2xl">Bibliothèque d’activités</h1>
            <p className="mt-1 text-sm text-muted sm:text-base">
              Des exercices cliniques à adapter aux objectifs de chaque patient.
            </p>
          </div>
        </div>
        <div className="flex items-center justify-center">
          <Image
            src="/images/session-in-progress.png"
            alt=""
            aria-hidden="true"
            width={480}
            height={360}
            priority
            className="h-auto max-h-24 w-full object-contain sm:max-h-36 lg:max-h-44"
          />
        </div>
        <div className="col-span-full flex items-start gap-3 rounded-xl bg-primary/5 p-3.5 text-sm text-muted">
          <Info className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
          <p>
            Découvrez notre catalogue d&apos;activités cliniques. Filtrez par domaine ou par compétence pour trouver l&apos;exercice idéal à assigner.
          </p>
        </div>
      </header>

      <div className="space-y-4 rounded-2xl border border-line bg-surface p-4 sm:p-5">
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-[minmax(0,1.4fr)_minmax(12rem,1fr)_minmax(12rem,1fr)_auto]">
          <div className="space-y-1.5">
            <label htmlFor="activity-search" className="text-xs font-medium text-muted">
              Rechercher
            </label>
            <div className="relative">
              <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden="true" />
              <Input id="activity-search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Rechercher une activité…" className="ps-9" />
            </div>
          </div>
          <div className="space-y-1.5">
            <label htmlFor="activity-domain" className="text-xs font-medium text-muted">
              Domaine
            </label>
            <select id="activity-domain" className="h-11 w-full rounded-lg border border-line bg-surface px-3 text-sm" value={domainId} onChange={(event) => { setDomainId(event.target.value); setSkillId(""); }}>
              <option value="">Tous les domaines</option>
              {library.domains.map((domain) => <option key={domain.id} value={domain.id}>{domain.label_fr}</option>)}
            </select>
          </div>
          <div className="space-y-1.5">
            <label htmlFor="activity-skill" className="text-xs font-medium text-muted">
              Compétence
            </label>
            <select id="activity-skill" className="h-11 w-full rounded-lg border border-line bg-surface px-3 text-sm" value={skillId} onChange={(event) => setSkillId(event.target.value)}>
              <option value="">Toutes les compétences</option>
              {availableSkills.map((skill) => <option key={skill.id} value={skill.id}>{skill.label_fr}</option>)}
            </select>
          </div>
          <Button
            type="button"
            variant="default"
            className="self-end"
            onClick={() => window.location.reload()}
          >
            <RefreshCw aria-hidden="true" />
            Actualiser
          </Button>
        </div>

        <div className="-mx-1 overflow-x-auto pb-1">
          <div className="flex min-w-max gap-2 px-1" role="group" aria-label="Filtrer par type d’activité">
            {layoutTabs.map((tab) => {
              const Icon = tab.icon;
              const selected = layoutFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => setLayoutFilter(tab.id)}
                  className={`inline-flex min-h-10 items-center gap-2 rounded-full border px-3.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${
                    selected
                      ? "border-primary bg-primary text-primary-fg"
                      : "border-line bg-surface-soft text-fg hover:bg-surface"
                  }`}
                >
                  <Icon className="size-4" aria-hidden="true" />
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-fg">Activités disponibles</h2>
        <p className="text-sm text-muted" aria-live="polite">
          {filtered.length} activité{filtered.length === 1 ? "" : "s"} trouvée{filtered.length === 1 ? "" : "s"}
        </p>
      </div>

      {filtered.length ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((activity) => {
            const Icon = layoutIcons[activity.layoutType] ?? Library;
            return (
              <Card key={`${activity.domainId}:${activity.skillId}:${activity.id}`} className="h-full border border-line/70 ring-0 transition-shadow hover:shadow-md">
                <CardHeader className="flex-1 space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <Tooltip content={layoutDescriptions[activity.layoutType] ?? "Type d’activité"}>
                      <span tabIndex={0} className="flex size-11 items-center justify-center rounded-xl bg-primary/10 text-primary"><Icon className="size-5" aria-hidden="true" /></span>
                    </Tooltip>
                    <Badge variant="outline">{layoutLabels[activity.layoutType] ?? "Activité"}</Badge>
                  </div>
                  <CardTitle className="text-base font-semibold">{activity.title_fr}</CardTitle>
                  <div className="flex flex-wrap gap-2">
                    <Badge variant="secondary">{activity.domainLabel}</Badge>
                    <Badge variant="secondary">{activity.skillLabel}</Badge>
                  </div>
                  <p className="text-sm leading-relaxed text-muted">
                    {activitySummary(activity.instructions_fr)}
                  </p>
                </CardHeader>
                <CardContent className="flex flex-wrap gap-2 pt-0">
                  <Button type="button" variant="outline" className="min-h-10 flex-1" onClick={() => setDetails(activity)}>Voir les détails</Button>
                  <Button asChild className="min-h-10 flex-1">
                    <Link href={`/${encodeURIComponent(clinicSlug)}/patients`}>Assigner</Link>
                  </Button>
                </CardContent>
              </Card>
            );
          })}
        </div>
      ) : (
        <div className="flex flex-col items-center rounded-xl border border-dashed border-line px-5 py-12 text-center">
          <Library className="mb-3 size-10 text-muted" aria-hidden="true" />
          <h2 className="font-semibold">Aucune activité trouvée</h2>
          <p className="mt-1 text-sm text-muted">Modifiez les filtres ou votre recherche.</p>
          <Button
            type="button"
            variant="outline"
            className="mt-4"
            onClick={() => {
              setSearch("");
              setDomainId("");
              setSkillId("");
              setLayoutFilter("all");
            }}
          >
            Effacer les filtres
          </Button>
        </div>
      )}
      {details && (
        <Modal title={details.title_fr} onClose={() => setDetails(null)}>
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2"><Badge variant="secondary">{details.domainLabel}</Badge><Badge variant="outline">{details.skillLabel}</Badge></div>
            <div className="flex items-center gap-2 text-sm text-muted">
              {(() => { const Icon = layoutIcons[details.layoutType] ?? Library; return <Icon className="size-4" aria-hidden="true" />; })()}
              {layoutDescriptions[details.layoutType] ?? "Type d’activité"}
            </div>
            <p className="whitespace-pre-wrap text-sm text-fg">{details.instructions_fr}</p>
            {details.media?.type === "VIDEO" && <video controls className="w-full rounded-lg border border-line"><source src={details.media.url} /></video>}
            {details.media?.type === "IMAGE" && <img src={details.media.url} alt={details.title_fr} className="w-full rounded-lg border border-line" />}
            {details.flashcards && <div className="grid gap-3 sm:grid-cols-3">{details.flashcards.map((card) => <div key={card.word_fr} className="rounded-lg border border-line p-3 text-center"><img src={card.imageUrl} alt="" className="mb-2 aspect-square w-full rounded-md object-cover" /><strong>{card.word_fr}</strong></div>)}</div>}
            {details.pdfUrl && <a className="inline-flex text-sm font-medium text-primary underline" href={details.pdfUrl} target="_blank" rel="noreferrer">Ouvrir la fiche PDF</a>}
            {details.pdfFallbackUrl && <a className="inline-flex text-sm font-medium text-primary underline" href={details.pdfFallbackUrl} target="_blank" rel="noreferrer">Ouvrir la version imprimable</a>}
            <Button asChild className="min-h-11 w-full">
              <Link href={`/${encodeURIComponent(clinicSlug)}/patients`}>Assigner à un patient</Link>
            </Button>
          </div>
        </Modal>
      )}
    </section>
  );
}
