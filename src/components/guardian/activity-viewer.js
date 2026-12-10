"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  FileText,
  Gamepad2,
  Image as ImageIcon,
  LoaderCircle,
  Pause,
  Play,
  Repeat,
  RotateCcw,
  Smile,
  Sparkles,
  Volume2,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  ErrorBanner,
  Modal,
  apiRequest,
  formatDate,
  formatDateTime,
  notifyToast,
} from "@/components/owner/shared";
import { GuardianLoading } from "@/components/guardian/guardian-shared";

const statusMeta = {
  ASSIGNED: { label: "À faire", variant: "warning" },
  COMPLETED: { label: "Terminée", variant: "success" },
  EXPIRED: { label: "Expirée", variant: "danger" },
  CANCELLED: { label: "Annulée", variant: "secondary" },
};

const attemptOptions = [
  {
    value: "SUCCESS",
    label: "Très bien",
    subtitle: "L'enfant a réussi l'activité avec aisance.",
    activeClass: "border-success bg-success/10 text-fg ring-2 ring-success/25",
  },
  {
    value: "PARTIAL_SUCCESS",
    label: "Moyen",
    subtitle: "Réussite partielle ou besoin d'un peu d'aide.",
    activeClass: "border-warning bg-warning/10 text-fg ring-2 ring-warning/25",
  },
  {
    value: "FAILED",
    label: "Difficile",
    subtitle: "Activité difficile aujourd'hui, à réessayer.",
    activeClass: "border-danger bg-danger/10 text-fg ring-2 ring-danger/25",
  },
];

const attemptLabels = {
  SUCCESS: { label: "Très bien", variant: "success" },
  PARTIAL_SUCCESS: { label: "Moyen", variant: "warning" },
  FAILED: { label: "Difficile", variant: "danger" },
};

export function ActivityViewer({ assignmentId }) {
  const searchParams = useSearchParams();
  const patientIdParam = searchParams.get("patientId");

  const [assignment, setAssignment] = useState(null);
  const [activity, setActivity] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshTick, setRefreshTick] = useState(0);

  const [finishModalOpen, setFinishModalOpen] = useState(false);
  const [attemptStatus, setAttemptStatus] = useState("SUCCESS");
  const [attemptNotes, setAttemptNotes] = useState("");
  const [attemptSaving, setAttemptSaving] = useState(false);
  const [attemptError, setAttemptError] = useState("");

  useEffect(() => {
    let active = true;
    apiRequest(
      `/api/guardian/activities/assignments/${encodeURIComponent(assignmentId)}`,
    )
      .then((res) => {
        if (active) {
          setAssignment(res.assignment);
          setActivity(res.activity);
          setError("");
        }
      })
      .catch((err) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [assignmentId, refreshTick]);

  async function submitAttempt(event) {
    event.preventDefault();
    setAttemptSaving(true);
    setAttemptError("");
    try {
      await apiRequest(
        `/api/guardian/activities/assignments/${encodeURIComponent(assignmentId)}/attempts`,
        {
          method: "POST",
          body: JSON.stringify({
            status: attemptStatus,
            notes: attemptNotes.trim() || null,
          }),
        },
      );
      notifyToast("Bravo ! Votre retour a bien été enregistré.");
      setFinishModalOpen(false);
      setAttemptNotes("");
      setRefreshTick((t) => t + 1);
    } catch (err) {
      setAttemptError(err.message);
    } finally {
      setAttemptSaving(false);
    }
  }

  if (loading && !assignment) {
    return <GuardianLoading label="Chargement de l'activité…" />;
  }

  if (error || !assignment) {
    return (
      <div className="space-y-4">
        <ErrorBanner message={error || "Activité introuvable."} />
        <Button asChild variant="outline" className="rounded-full">
          <Link href="/guardian/activities">
            <ArrowLeft className="size-4" aria-hidden="true" />
            Retour aux activités
          </Link>
        </Button>
      </div>
    );
  }

  const backHref = patientIdParam
    ? `/guardian/activities?patientId=${encodeURIComponent(patientIdParam)}`
    : assignment.patient?.id
      ? `/guardian/activities?patientId=${encodeURIComponent(assignment.patient.id)}`
      : "/guardian/activities";

  const st = statusMeta[assignment.status] ?? {
    label: assignment.status,
    variant: "secondary",
  };

  return (
    <section className="space-y-5">
      <div className="flex items-center justify-between gap-2">
        <Button
          asChild
          variant="ghost"
          size="sm"
          className="-ms-2 rounded-full text-muted hover:text-fg"
        >
          <Link href={backHref}>
            <ArrowLeft className="size-4" aria-hidden="true" />
            Retour aux activités
          </Link>
        </Button>
        <Badge variant={st.variant}>{st.label}</Badge>
      </div>

      {/* En-tête de l'activité */}
      <div className="space-y-2">
        {activity && (
          <div className="flex flex-wrap gap-1.5">
            <Badge variant="secondary">{activity.domainLabel}</Badge>
            <Badge variant="outline">{activity.skillLabel}</Badge>
          </div>
        )}
        <h1 className="text-2xl font-bold text-fg">
          {activity?.title_fr || assignment.activityKey}
        </h1>
        <div className="flex flex-wrap items-center gap-3 text-xs text-muted">
          {assignment.patient && (
            <span>
              Pour <strong className="text-fg">{assignment.patient.firstName}</strong>
            </span>
          )}
          {assignment.dueDate && (
            <span className="inline-flex items-center gap-1">
              <CalendarDays className="size-3.5" aria-hidden="true" />
              Pour le {formatDate(assignment.dueDate)}
            </span>
          )}
          {assignment.repetitions > 0 && (
            <span className="inline-flex items-center gap-1 font-semibold text-primary">
              <Repeat className="size-3.5" aria-hidden="true" />
              {assignment.repetitions} répétitions conseillées
            </span>
          )}
        </div>
      </div>

      {/* Notes du praticien */}
      {assignment.specificNotes && (
        <div className="rounded-2xl border border-accent-2 bg-accent-2/25 p-4 text-sm">
          <p className="font-bold text-fg">Conseil de votre orthophoniste :</p>
          <p className="mt-1 whitespace-pre-wrap text-fg">
            {assignment.specificNotes}
          </p>
        </div>
      )}

      {/* Consignes de l'activité */}
      {activity?.instructions_fr && (
        <Card className="rounded-3xl border-line bg-surface shadow-xs">
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-bold">Consignes</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="whitespace-pre-wrap text-sm leading-relaxed text-fg">
              {activity.instructions_fr}
            </p>
          </CardContent>
        </Card>
      )}

      {/* Contenu interactif selon layoutType */}
      {activity ? (
        <ActivityInteractiveStage activity={activity} />
      ) : (
        <Card className="rounded-3xl border-line bg-surface">
          <CardContent className="p-6 text-center text-sm text-muted">
            Le contenu détaillé de cette activité n&apos;est pas disponible dans la bibliothèque locale.
          </CardContent>
        </Card>
      )}

      {/* Bouton principal "J'ai terminé" */}
      {assignment.status !== "CANCELLED" && (
        <div className="pt-2">
          <Button
            type="button"
            size="lg"
            onClick={() => {
              setAttemptError("");
              setAttemptStatus("SUCCESS");
              setAttemptNotes("");
              setFinishModalOpen(true);
            }}
            className="min-h-14 w-full rounded-2xl text-base font-bold shadow-md"
          >
            <CheckCircle2 className="size-5" aria-hidden="true" />
            J&apos;ai terminé
          </Button>
        </div>
      )}

      {/* Historique des essais */}
      {assignment.attempts?.length > 0 && (
        <Card className="rounded-3xl border-line bg-surface shadow-xs">
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-bold">
              Essais enregistrés ({assignment.attempts.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {assignment.attempts.map((attempt) => {
              const meta = attemptLabels[attempt.status] ?? {
                label: attempt.status,
                variant: "secondary",
              };
              return (
                <div
                  key={attempt.id}
                  className="rounded-2xl border border-line/70 bg-surface-soft/40 p-3 text-sm"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Badge variant={meta.variant}>{meta.label}</Badge>
                    <span className="text-xs text-muted">
                      {formatDateTime(attempt.completedAt)}
                    </span>
                  </div>
                  {attempt.notes && (
                    <p className="mt-1.5 text-xs text-fg">{attempt.notes}</p>
                  )}
                </div>
              );
            })}
          </CardContent>
        </Card>
      )}

      {/* Modal: Valider la réalisation */}
      {finishModalOpen && (
        <Modal
          title="Comment s'est passée l'activité ?"
          onClose={() => !attemptSaving && setFinishModalOpen(false)}
        >
          <form onSubmit={submitAttempt} className="space-y-4">
            <ErrorBanner message={attemptError} />

            <div className="space-y-2">
              {attemptOptions.map((opt) => {
                const selected = attemptStatus === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setAttemptStatus(opt.value)}
                    aria-pressed={selected}
                    className={`flex w-full items-start gap-3 rounded-2xl border-2 p-3.5 text-start transition-all ${
                      selected
                        ? opt.activeClass
                        : "border-line bg-surface hover:bg-surface-soft/40"
                    }`}
                  >
                    <Smile className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
                    <div>
                      <p className="font-bold text-fg">{opt.label}</p>
                      <p className="text-xs text-muted">{opt.subtitle}</p>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="space-y-1.5">
              <label htmlFor="guardian-attempt-notes" className="text-sm font-semibold">
                Remarques pour l&apos;orthophoniste (optionnel)
              </label>
              <textarea
                id="guardian-attempt-notes"
                rows={3}
                className="w-full rounded-2xl border border-line bg-surface p-3 text-base text-fg md:text-sm"
                placeholder="Ex. Il a réussi 4 fois sur 5, un peu fatigué à la fin..."
                value={attemptNotes}
                onChange={(e) => setAttemptNotes(e.target.value)}
              />
            </div>

            <div className="flex justify-end gap-2 border-t border-line pt-3">
              <Button
                type="button"
                variant="outline"
                disabled={attemptSaving}
                onClick={() => setFinishModalOpen(false)}
                className="rounded-xl"
              >
                Annuler
              </Button>
              <Button
                type="submit"
                disabled={attemptSaving}
                className="rounded-xl"
              >
                {attemptSaving ? (
                  <>
                    <LoaderCircle className="animate-spin" aria-hidden="true" />
                    Enregistrement…
                  </>
                ) : (
                  "Valider"
                )}
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </section>
  );
}

function SafeMediaImage({ src, alt, className }) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-line bg-surface-soft/50 p-6 text-center text-muted ${className || ""}`}
      >
        <ImageIcon className="size-8 text-primary/60" aria-hidden="true" />
        <span className="text-xs font-medium">{alt || "Illustration de l'activité"}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt || ""}
      onError={() => setFailed(true)}
      className={className}
    />
  );
}

function ActivityInteractiveStage({ activity }) {
  if (
    activity.layoutType === "GUIDED_EXERCISE" ||
    activity.layoutType === "DAILY_ROUTINE"
  ) {
    return (
      <Card className="rounded-3xl border-line bg-surface shadow-xs">
        <CardContent className="space-y-4 p-4 sm:p-6">
          {activity.media?.type === "VIDEO" && (
            <video
              controls
              playsInline
              className="w-full overflow-hidden rounded-2xl border border-line bg-black/5"
            >
              <source src={activity.media.url} />
              Votre navigateur ne supporte pas la lecture vidéo.
            </video>
          )}
          {activity.media?.type === "AUDIO" && (
            <div className="flex items-center gap-3 rounded-2xl border border-line bg-surface-soft/50 p-4">
              <Volume2 className="size-6 shrink-0 text-primary" aria-hidden="true" />
              <audio controls className="w-full">
                <source src={activity.media.url} />
              </audio>
            </div>
          )}
          {activity.media?.type === "IMAGE" && (
            <SafeMediaImage
              src={activity.media.url}
              alt={activity.title_fr}
              className="max-h-96 w-full rounded-2xl border border-line object-contain bg-surface-soft/25"
            />
          )}
        </CardContent>
      </Card>
    );
  }

  if (activity.layoutType === "FLASHCARDS") {
    return <FlashcardsDeck cards={activity.flashcards || []} />;
  }

  if (activity.layoutType === "PRINTABLE_WORKSHEET") {
    return (
      <Card className="rounded-3xl border-line bg-surface shadow-xs">
        <CardContent className="flex flex-col items-center gap-4 p-6 text-center">
          <div className="flex size-16 items-center justify-center rounded-3xl bg-primary/10 text-primary">
            <FileText className="size-8" aria-hidden="true" />
          </div>
          <div className="space-y-1">
            <h2 className="text-lg font-bold text-fg">Fiche d&apos;exercice à imprimer</h2>
            <p className="text-sm text-muted">
              Téléchargez le document PDF pour l&apos;imprimer ou l&apos;afficher sur tablette.
            </p>
          </div>
          {activity.pdfUrl && (
            <Button asChild size="lg" className="min-h-12 w-full rounded-2xl sm:w-auto">
              <a
                href={activity.pdfUrl}
                target="_blank"
                rel="noopener noreferrer"
                download
              >
                <Download className="size-5" aria-hidden="true" />
                Télécharger le PDF
              </a>
            </Button>
          )}
        </CardContent>
      </Card>
    );
  }

  if (activity.layoutType === "INTERACTIVE_GAME") {
    return <InteractiveGameStage activity={activity} />;
  }

  return null;
}

function FlashcardsDeck({ cards }) {
  const [index, setIndex] = useState(0);
  const touchStartX = useRef(null);

  if (!cards.length) {
    return null;
  }

  const safeIndex = Math.min(index, cards.length - 1);
  const card = cards[safeIndex];

  function prev() {
    setIndex((i) => (i > 0 ? i - 1 : cards.length - 1));
  }

  function next() {
    setIndex((i) => (i < cards.length - 1 ? i + 1 : 0));
  }

  return (
    <Card className="overflow-hidden rounded-3xl border-2 border-primary/20 bg-surface shadow-sm">
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <CardTitle className="text-base font-bold text-primary">
          Cartes illustrées
        </CardTitle>
        <Badge variant="primary">
          {safeIndex + 1} / {cards.length}
        </Badge>
      </CardHeader>
      <CardContent className="space-y-4 p-4 sm:p-6">
        <div
          onTouchStart={(e) => {
            touchStartX.current = e.touches[0]?.clientX ?? null;
          }}
          onTouchEnd={(e) => {
            if (touchStartX.current == null) return;
            const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
            const diff = endX - touchStartX.current;
            if (diff > 40) prev();
            else if (diff < -40) next();
            touchStartX.current = null;
          }}
          className="flex min-h-64 select-none flex-col items-center justify-center gap-4 rounded-3xl border border-line bg-surface-soft/45 p-5 text-center"
        >
          <SafeMediaImage
            src={card.imageUrl}
            alt={card.word_fr}
            className="h-44 w-44 rounded-2xl border border-line bg-surface object-cover shadow-xs"
          />
          <p className="text-3xl font-extrabold tracking-wide text-fg">
            {card.word_fr}
          </p>
        </div>

        <div className="flex items-center justify-between gap-3">
          <Button
            type="button"
            variant="outline"
            size="lg"
            onClick={prev}
            className="min-h-12 flex-1 rounded-2xl"
          >
            <ChevronLeft className="size-5" aria-hidden="true" />
            Précédent
          </Button>
          <Button
            type="button"
            size="lg"
            onClick={next}
            className="min-h-12 flex-1 rounded-2xl"
          >
            Suivant
            <ChevronRight className="size-5" aria-hidden="true" />
          </Button>
        </div>

        <div className="flex justify-center gap-1.5 pt-1">
          {cards.map((c, idx) => (
            <button
              key={`${c.word_fr}-${idx}`}
              type="button"
              aria-label={`Carte ${idx + 1}`}
              onClick={() => setIndex(idx)}
              className={`h-2.5 rounded-full transition-all ${
                idx === safeIndex ? "w-6 bg-primary" : "w-2.5 bg-line"
              }`}
            />
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

function buildShuffledMemoryDeck(words) {
  const deck = words.flatMap((word, i) => [
    { uid: `${i}-a`, word },
    { uid: `${i}-b`, word },
  ]);
  for (let i = deck.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

function InteractiveGameStage({ activity }) {
  const cfg = activity.gameConfig || {};

  // 1. Memory game (words_fr is array of strings and no bpm)
  if (
    Array.isArray(cfg.words_fr) &&
    typeof cfg.words_fr[0] === "string" &&
    !cfg.bpm
  ) {
    return (
      <MemoryGame
        words={cfg.words_fr}
        pdfFallbackUrl={activity.pdfFallbackUrl}
      />
    );
  }

  // 2. Metronome pacing game
  if (cfg.bpm && Array.isArray(cfg.words_fr)) {
    return <MetronomeGame bpm={cfg.bpm} words={cfg.words_fr} />;
  }

  // 3. Syllable counting or first sound quiz
  if (
    Array.isArray(cfg.words_fr) &&
    typeof cfg.words_fr[0] === "object"
  ) {
    return <WordQuizGame items={cfg.words_fr} />;
  }

  // 4. Category sorting
  if (Array.isArray(cfg.categories) && Array.isArray(cfg.items)) {
    return (
      <CategorySortingGame categories={cfg.categories} items={cfg.items} />
    );
  }

  // 5. Sentence builder
  if (Array.isArray(cfg.sentences)) {
    return <SentenceBuilderGame sentences={cfg.sentences} />;
  }

  // 6. Syllable blending pairs
  if (Array.isArray(cfg.pairs)) {
    return <SyllableBlendingGame pairs={cfg.pairs} />;
  }

  return (
    <Card className="rounded-3xl border-line bg-surface">
      <CardContent className="p-6 text-center text-sm text-muted">
        Suivez les consignes ci-dessus avec votre enfant pour réaliser ce jeu.
      </CardContent>
    </Card>
  );
}

function MemoryGame({ words, pdfFallbackUrl }) {
  const [cards, setCards] = useState(() => buildShuffledMemoryDeck(words));
  const [flipped, setFlipped] = useState([]);
  const [matched, setMatched] = useState([]);
  const [moves, setMoves] = useState(0);
  const [locked, setLocked] = useState(false);

  const allMatched = matched.length === words.length && words.length > 0;

  function resetGame() {
    setCards(buildShuffledMemoryDeck(words));
    setFlipped([]);
    setMatched([]);
    setMoves(0);
    setLocked(false);
  }

  function handleCardClick(index) {
    if (locked) return;
    const card = cards[index];
    if (!card || flipped.includes(index) || matched.includes(card.word)) {
      return;
    }

    const nextFlipped = [...flipped, index];
    setFlipped(nextFlipped);

    if (nextFlipped.length === 2) {
      setMoves((m) => m + 1);
      const [firstIdx, secondIdx] = nextFlipped;
      const firstCard = cards[firstIdx];
      const secondCard = cards[secondIdx];

      if (firstCard.word === secondCard.word) {
        setMatched((prev) => [...prev, firstCard.word]);
        setFlipped([]);
      } else {
        setLocked(true);
        window.setTimeout(() => {
          setFlipped([]);
          setLocked(false);
        }, 850);
      }
    }
  }

  return (
    <Card className="rounded-3xl border-2 border-primary/20 bg-surface shadow-sm">
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <CardTitle className="flex items-center gap-2 text-base font-bold text-primary">
          <Gamepad2 className="size-5" aria-hidden="true" />
          Jeu de Memory
        </CardTitle>
        <div className="flex items-center gap-2">
          <Badge variant="secondary">{moves} essai{moves > 1 ? "s" : ""}</Badge>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={resetGame}
            title="Recommencer le jeu"
            className="rounded-full"
          >
            <RotateCcw className="size-4" aria-hidden="true" />
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-4 p-4">
        {allMatched && (
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-success/40 bg-success/10 p-3.5 text-sm font-bold text-success">
            <span className="flex items-center gap-2">
              <Sparkles className="size-5" aria-hidden="true" />
              Bravo ! Toutes les paires ont été trouvées en {moves} essais !
            </span>
            <Button type="button" size="sm" variant="outline" onClick={resetGame}>
              Rejouer
            </Button>
          </div>
        )}

        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {cards.map((card, idx) => {
            const isRevealed =
              flipped.includes(idx) || matched.includes(card.word);
            const isMatched = matched.includes(card.word);

            return (
              <button
                key={card.uid}
                type="button"
                onClick={() => handleCardClick(idx)}
                aria-label={isRevealed ? card.word : "Retourner la carte"}
                className={`flex min-h-24 items-center justify-center rounded-2xl border-2 p-3 text-center text-base font-extrabold transition-all active:scale-95 ${
                  isMatched
                    ? "border-success bg-success/15 text-success"
                    : isRevealed
                      ? "border-primary bg-surface text-fg shadow-sm"
                      : "border-primary/30 bg-primary text-primary-fg hover:bg-primary-hover"
                }`}
              >
                {isRevealed ? card.word : "?"}
              </button>
            );
          })}
        </div>

        {pdfFallbackUrl && (
          <div className="flex justify-center pt-2">
            <Button asChild variant="link" size="sm">
              <a href={pdfFallbackUrl} target="_blank" rel="noopener noreferrer">
                <ExternalLink className="size-3.5" aria-hidden="true" />
                Télécharger la version imprimable (PDF)
              </a>
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function MetronomeGame({ bpm, words }) {
  const [running, setRunning] = useState(false);
  const [beatIndex, setBeatIndex] = useState(0);

  useEffect(() => {
    if (!running) return undefined;
    const intervalMs = Math.max(300, Math.round((60 / bpm) * 1000));
    const timer = window.setInterval(() => {
      setBeatIndex((prev) => (prev + 1) % Math.max(1, words.length));
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [running, bpm, words.length]);

  return (
    <Card className="rounded-3xl border-2 border-primary/20 bg-surface shadow-sm">
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <CardTitle className="text-base font-bold text-primary">
          Métronome ({bpm} BPM)
        </CardTitle>
        <Button
          type="button"
          size="sm"
          onClick={() => setRunning((r) => !r)}
          className="rounded-full"
        >
          {running ? <Pause className="size-4" aria-hidden="true" /> : <Play className="size-4" aria-hidden="true" />}
          {running ? "Pause" : "Démarrer"}
        </Button>
      </CardHeader>
      <CardContent className="grid grid-cols-2 gap-2.5 p-4">
        {words.map((word, idx) => {
          const active = running && idx === beatIndex;
          return (
            <div
              key={`${word}-${idx}`}
              className={`rounded-2xl border-2 p-4 text-center text-lg font-bold transition-all ${
                active
                  ? "scale-105 border-accent bg-accent/15 text-fg shadow-sm"
                  : "border-line bg-surface-soft/40 text-muted"
              }`}
            >
              {word}
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}

function WordQuizGame({ items }) {
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState(null);

  const item = items[index];
  const isSyllableQuiz = typeof item?.syllables === "number";
  const choices = useMemo(() => {
    if (isSyllableQuiz) return [1, 2, 3];
    return Array.from(new Set(items.map((i) => i.firstSound).filter(Boolean)));
  }, [isSyllableQuiz, items]);

  if (!item) return null;

  const correctAnswer = isSyllableQuiz ? item.syllables : item.firstSound;

  return (
    <Card className="rounded-3xl border-2 border-primary/20 bg-surface shadow-sm">
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <CardTitle className="text-base font-bold text-primary">
          Question {index + 1} / {items.length}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4 p-4 text-center">
        <div className="rounded-2xl border border-line bg-surface-soft/50 p-6">
          <p className="text-3xl font-extrabold text-fg">{item.word}</p>
        </div>

        <div className="flex flex-wrap justify-center gap-2.5">
          {choices.map((choice) => {
            const isPicked = selected === choice;
            const isCorrect = choice === correctAnswer;
            return (
              <Button
                key={String(choice)}
                type="button"
                size="lg"
                variant={
                  isPicked
                    ? isCorrect
                      ? "success"
                      : "destructive"
                    : "outline"
                }
                onClick={() => setSelected(choice)}
                className="min-h-12 min-w-16 rounded-2xl text-lg font-bold"
              >
                {choice}
              </Button>
            );
          })}
        </div>

        {selected !== null && (
          <p
            className={`text-sm font-bold ${
              selected === correctAnswer ? "text-success" : "text-danger"
            }`}
          >
            {selected === correctAnswer
              ? "Bravo, bonne réponse !"
              : "Essaie encore !"}
          </p>
        )}

        <div className="flex justify-end">
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              setSelected(null);
              setIndex((i) => (i + 1) % items.length);
            }}
            className="rounded-xl"
          >
            Mot suivant
            <ChevronRight className="size-4" aria-hidden="true" />
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

function CategorySortingGame({ categories, items }) {
  const [answers, setAnswers] = useState({});

  return (
    <Card className="rounded-3xl border-2 border-primary/20 bg-surface shadow-sm">
      <CardHeader className="pb-2">
        <CardTitle className="text-base font-bold text-primary">
          Trier par catégorie
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 p-4">
        {items.map((item) => {
          const picked = answers[item.name];
          const isCorrect = picked === item.category;
          return (
            <div
              key={item.name}
              className="flex flex-col gap-2 rounded-2xl border border-line bg-surface-soft/35 p-3 sm:flex-row sm:items-center sm:justify-between"
            >
              <span className="text-base font-bold text-fg">{item.name}</span>
              <div className="flex flex-wrap gap-2">
                {categories.map((cat) => (
                  <Button
                    key={cat}
                    type="button"
                    size="sm"
                    variant={
                      picked === cat
                        ? isCorrect
                          ? "success"
                          : "destructive"
                        : "outline"
                    }
                    onClick={() =>
                      setAnswers((prev) => ({ ...prev, [item.name]: cat }))
                    }
                    className="rounded-xl"
                  >
                    {cat}
                  </Button>
                ))}
              </div>
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}

function SentenceBuilderGame({ sentences }) {
  const [index, setIndex] = useState(0);
  const [pickedIndices, setPickedIndices] = useState([]);

  const current = sentences[index];
  if (!current) return null;

  const built = pickedIndices.map((i) => current.scrambled[i]).join(" ");
  const isComplete = pickedIndices.length === current.scrambled.length;

  return (
    <Card className="rounded-3xl border-2 border-primary/20 bg-surface shadow-sm">
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <CardTitle className="text-base font-bold text-primary">
          Phrase {index + 1} / {sentences.length}
        </CardTitle>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => setPickedIndices([])}
        >
          <RotateCcw className="size-4" aria-hidden="true" />
        </Button>
      </CardHeader>
      <CardContent className="space-y-4 p-4">
        <div className="min-h-14 rounded-2xl border border-line bg-surface-soft/50 p-3 text-center text-base font-bold text-fg">
          {built || "Appuyez sur les mots dans le bon ordre…"}
        </div>

        <div className="flex flex-wrap justify-center gap-2">
          {current.scrambled.map((word, idx) => {
            const used = pickedIndices.includes(idx);
            return (
              <Button
                key={`${word}-${idx}`}
                type="button"
                variant={used ? "secondary" : "outline"}
                disabled={used}
                onClick={() => setPickedIndices((prev) => [...prev, idx])}
                className="rounded-xl font-semibold"
              >
                {word}
              </Button>
            );
          })}
        </div>

        {isComplete && (
          <p className="text-center text-sm font-bold text-primary">
            Modèle attendu : « {current.correct} »
          </p>
        )}

        <div className="flex justify-end">
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              setPickedIndices([]);
              setIndex((i) => (i + 1) % sentences.length);
            }}
          >
            Phrase suivante
            <ChevronRight className="size-4" aria-hidden="true" />
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

function SyllableBlendingGame({ pairs }) {
  const [revealed, setRevealed] = useState({});

  return (
    <Card className="rounded-3xl border-2 border-primary/20 bg-surface shadow-sm">
      <CardHeader className="pb-2">
        <CardTitle className="text-base font-bold text-primary">
          Fusionner les syllabes
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 p-4">
        {pairs.map((pair) => {
          const isOpen = Boolean(revealed[pair.word]);
          return (
            <button
              key={pair.word}
              type="button"
              onClick={() =>
                setRevealed((prev) => ({ ...prev, [pair.word]: !isOpen }))
              }
              className="flex w-full items-center justify-between rounded-2xl border border-line bg-surface-soft/40 p-4 text-start transition-colors hover:border-primary"
            >
              <span className="text-base font-bold text-fg">
                {pair.part1} + {pair.part2}
              </span>
              <Badge variant={isOpen ? "success" : "secondary"}>
                {isOpen ? pair.word : "Voir le mot"}
              </Badge>
            </button>
          );
        })}
      </CardContent>
    </Card>
  );
}
