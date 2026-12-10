"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  FileText,
  Gamepad2,
  Image as ImageIcon,
  Info,
  Library,
  List,
  Play,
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

export function ActivityLibrary({ clinicSlug }) {
  const [search, setSearch] = useState("");
  const [domainId, setDomainId] = useState("");
  const [skillId, setSkillId] = useState("");
  const [details, setDetails] = useState(null);
  const activities = useMemo(() => flattenActivities(), []);
  const filtered = activities.filter((activity) => {
    const matchesSearch = `${activity.title_fr} ${activity.instructions_fr}`
      .toLowerCase()
      .includes(search.toLowerCase());
    return matchesSearch &&
      (!domainId || activity.domainId === domainId) &&
      (!skillId || activity.skillId === skillId);
  });
  const availableSkills = domainId
    ? library.domains.find((domain) => domain.id === domainId)?.skills ?? []
    : library.domains.flatMap((domain) => domain.skills);

  return (
    <section className="space-y-6">
      <div className="space-y-2">
        <h1 className="text-xl font-semibold sm:text-2xl">Bibliothèque d’activités</h1>
        <p className="text-muted">Des exercices cliniques à adapter aux objectifs de chaque patient.</p>
      </div>
      <div className="flex items-start gap-3 rounded-lg bg-primary/5 p-3.5 text-sm text-muted">
        <Info className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
        Découvrez notre catalogue d&apos;activités cliniques. Filtrez par domaine ou par compétence pour trouver l&apos;exercice idéal à assigner.
      </div>
      <Card>
        <CardContent className="grid grid-cols-1 gap-3 pt-6 md:grid-cols-[minmax(0,1fr)_220px_220px]">
          <div className="relative">
            <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden="true" />
            <Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Rechercher une activité" className="ps-9" />
          </div>
          <select className="h-11 rounded-lg border border-line bg-surface px-3 text-sm" value={domainId} onChange={(event) => { setDomainId(event.target.value); setSkillId(""); }}>
            <option value="">Tous les domaines</option>
            {library.domains.map((domain) => <option key={domain.id} value={domain.id}>{domain.label_fr}</option>)}
          </select>
          <select className="h-11 rounded-lg border border-line bg-surface px-3 text-sm" value={skillId} onChange={(event) => setSkillId(event.target.value)}>
            <option value="">Toutes les compétences</option>
            {availableSkills.map((skill) => <option key={skill.id} value={skill.id}>{skill.label_fr}</option>)}
          </select>
        </CardContent>
      </Card>
      {filtered.length ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((activity) => {
            const Icon = layoutIcons[activity.layoutType] ?? Library;
            return (
              <Card key={`${activity.domainId}:${activity.skillId}:${activity.id}`}>
                <CardHeader className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <Tooltip content={layoutDescriptions[activity.layoutType] ?? "Type d’activité"}>
                      <span tabIndex={0} className="flex size-10 items-center justify-center rounded-lg bg-primary/10 text-primary"><Icon className="size-5" aria-hidden="true" /></span>
                    </Tooltip>
                    <Badge variant="outline">{activity.layoutType === "PRINTABLE_WORKSHEET" ? "Fiche PDF" : "Activité clinique"}</Badge>
                  </div>
                  <CardTitle className="text-base">{activity.title_fr}</CardTitle>
                  <div className="flex flex-wrap gap-2"><Badge variant="secondary">{activity.domainLabel}</Badge><Badge variant="outline">{activity.skillLabel}</Badge></div>
                </CardHeader>
                <CardContent>
                  <Button type="button" variant="outline" className="min-h-11 w-full" onClick={() => setDetails(activity)}>Voir les détails</Button>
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
