import Image from "next/image";
import Link from "next/link";
import {
  ArrowDown,
  ArrowUp,
  Calendar,
  CalendarDays,
  ClipboardList,
  Lock,
  Minus,
  Users,
  Wallet,
} from "lucide-react";
import {
  formatMadValue,
  formatPaddedCount,
} from "@/lib/clinic-dashboard";
import {
  ClinicDashboardBottomRow,
  ClinicDashboardCharts,
} from "@/components/cabinet/clinic-dashboard-charts";

const integerFormatter = new Intl.NumberFormat("fr-FR");

function CardWave({ fillVar, fillOpacity = "0.09" }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 320 72"
      preserveAspectRatio="none"
      className="pointer-events-none absolute inset-x-0 bottom-0 h-14 w-full rtl:-scale-x-100"
    >
      <path
        d="M0 72 L0 60 C56 56 96 68 152 56 C212 44 242 18 320 6 L320 72 Z"
        fill={fillVar}
        fillOpacity={fillOpacity}
      />
    </svg>
  );
}

function TrendIndicator({
  trend,
  upClassName,
  upVar,
  downClassName,
  downVar,
}) {
  if (!trend) return null;

  const isUp = trend.direction === "up";
  const isDown = trend.direction === "down";
  const toneClass = isUp ? upClassName : isDown ? downClassName : "text-muted";
  const toneVar = isUp ? upVar : isDown ? downVar : "var(--text-muted)";
  const Icon = isUp ? ArrowUp : isDown ? ArrowDown : Minus;

  return (
    <span
      title={trend.tooltip}
      aria-label={trend.tooltip}
      style={{ color: toneVar }}
      className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-[13px] font-medium tabular-nums opacity-100 ${toneClass}`}
    >
      <Icon className="size-3.5 shrink-0 stroke-[2]" aria-hidden="true" />
      <span>{trend.label}</span>
    </span>
  );
}

function StatCard({
  title,
  icon: Icon,
  iconWrapClass,
  iconClass,
  waveFillVar,
  waveOpacity,
  trendUpClass,
  trendUpVar,
  trendDownClass,
  trendDownVar,
  metric,
  formatValue,
  unit,
  href,
}) {
  const isAllowed = Boolean(metric?.allowed);
  const formatted = isAllowed ? formatValue(metric.value) : "—";

  const content = (
    <>
      <CardWave fillVar={waveFillVar} fillOpacity={waveOpacity} />
      <div className="relative z-10 flex items-center gap-2.5">
        <span
          className={`flex size-9 shrink-0 items-center justify-center rounded-xl ${iconWrapClass}`}
        >
          <Icon className={`size-[18px] ${iconClass}`} aria-hidden="true" />
        </span>
        <h3 className="text-[13px] font-medium leading-tight text-fg">
          {title}
        </h3>
      </div>

      <div className="relative z-10 mt-4 flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
        {isAllowed ? (
          <>
            <p className="text-[1.9rem] font-semibold leading-none tracking-tight text-fg tabular-nums sm:text-[1.95rem]">
              {formatted}
              {unit && (
                <span className="ms-1.5 text-sm font-medium tracking-normal text-muted">
                  {unit}
                </span>
              )}
            </p>
            <TrendIndicator
              trend={metric.trend}
              upClassName={trendUpClass}
              upVar={trendUpVar}
              downClassName={trendDownClass}
              downVar={trendDownVar}
            />
          </>
        ) : (
          <div className="flex items-center gap-2 py-1 text-sm font-normal text-muted">
            <Lock className="size-4 shrink-0" aria-hidden="true" />
            <span>Accès restreint</span>
          </div>
        )}
      </div>
    </>
  );

  const cardClass =
    "relative flex min-h-[116px] flex-col justify-between overflow-hidden rounded-2xl border border-line/40 bg-surface px-4 py-3.5 shadow-[0_6px_20px_-12px_color-mix(in_srgb,var(--text)_14%,transparent)] transition-all duration-200";

  if (href && isAllowed) {
    return (
      <Link
        href={href}
        className={`${cardClass} hover:-translate-y-0.5 hover:border-line/70 hover:shadow-[0_12px_26px_-14px_color-mix(in_srgb,var(--text)_20%,transparent)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2`}
      >
        {content}
      </Link>
    );
  }

  return (
    <article
      className={cardClass}
      title={isAllowed ? metric.trend?.tooltip : "Permission requise"}
    >
      {content}
    </article>
  );
}

export function ClinicDashboard({
  clinicSlug,
  firstName,
  stats,
  accessMessage,
}) {
  const encodedSlug = encodeURIComponent(clinicSlug);
  const greeting = firstName ? `Bonjour, ${firstName}` : "Bonjour";

  const cards = [
    {
      key: "patients",
      title: "Patients actifs",
      icon: Users,
      iconWrapClass: "bg-success-soft",
      iconClass: "text-success",
      waveFillVar: "var(--success)",
      waveOpacity: "0.09",
      trendUpClass: "text-success",
      trendUpVar: "var(--success)",
      trendDownClass: "text-danger",
      trendDownVar: "var(--danger)",
      metric: stats.activePatients,
      formatValue: (value) => integerFormatter.format(value),
      href: `/${encodedSlug}/patients`,
    },
    {
      key: "appointments",
      title: "Rendez-vous aujourd’hui",
      icon: CalendarDays,
      iconWrapClass: "bg-info-soft",
      iconClass: "text-info",
      waveFillVar: "var(--info)",
      waveOpacity: "0.09",
      trendUpClass: "text-info",
      trendUpVar: "var(--info)",
      trendDownClass: "text-warning",
      trendDownVar: "var(--warning)",
      metric: stats.todayAppointments,
      formatValue: formatPaddedCount,
      href: `/${encodedSlug}/appointments`,
    },
    {
      key: "assessments",
      title: "Bilans à finaliser",
      icon: ClipboardList,
      iconWrapClass: "bg-warning-soft",
      iconClass: "text-warning",
      waveFillVar: "var(--warning)",
      waveOpacity: "0.10",
      trendUpClass: "text-warning",
      trendUpVar: "var(--warning)",
      trendDownClass: "text-success",
      trendDownVar: "var(--success)",
      metric: stats.pendingAssessments,
      formatValue: formatPaddedCount,
    },
    {
      key: "payments",
      title: "Paiements ce mois",
      icon: Wallet,
      iconWrapClass: "bg-success-soft",
      iconClass: "text-success",
      waveFillVar: "var(--success)",
      waveOpacity: "0.09",
      trendUpClass: "text-success",
      trendUpVar: "var(--success)",
      trendDownClass: "text-danger",
      trendDownVar: "var(--danger)",
      metric: stats.monthlyPayments,
      formatValue: formatMadValue,
      unit: "MAD",
      href: `/${encodedSlug}/billing`,
    },
  ];

  return (
    <section
      aria-label="Tableau de bord du cabinet"
      className="-mt-4 space-y-3 sm:-mt-6 sm:space-y-4"
    >
      {accessMessage && (
        <div className="pt-4">
          <p
            role="alert"
            className="rounded-xl border border-danger/25 bg-danger-soft p-3.5 text-sm font-normal text-danger"
          >
            {accessMessage}
          </p>
        </div>
      )}

      {/* Header + 4 Stat Cards tucked seamlessly over the illustration's bottom edge */}
      <div>
        <header className="flex flex-col gap-1 pt-3 md:flex-row md:items-end md:justify-between md:gap-4 md:pt-2">
          <div className="min-w-0 md:pb-10 md:pt-3 lg:pb-12">
            <h2 className="flex flex-wrap items-center gap-2 text-2xl font-semibold leading-tight tracking-normal text-fg sm:text-[2rem] lg:text-[2.2rem]">
              <span>{greeting}</span>
              <span aria-hidden="true" className="inline-block select-none">
                👋
              </span>
            </h2>
            <p className="mt-1.5 flex items-center gap-2 text-sm font-normal text-muted">
              <Calendar className="size-4 shrink-0 text-muted" aria-hidden="true" />
              <span>{stats.dateLabel}</span>
            </p>
          </div>

          <div className="mx-auto w-full max-w-[290px] shrink-0 sm:max-w-[340px] md:mx-0 md:max-w-[390px] lg:max-w-[460px]">
            <Image
              src="/images/dashboard_illustration.png"
              alt="Orthophoniste accompagnant un enfant avec une carte de lettre S"
              width={2103}
              height={748}
              priority
              sizes="(max-width: 640px) 290px, (max-width: 768px) 340px, (max-width: 1024px) 390px, 460px"
              className="block h-auto w-full object-contain object-bottom"
            />
          </div>
        </header>

        {/* 4 Statistics Cards overlapping the bottom cut edge of the illustration */}
        <div
          aria-label="Statistiques clés du cabinet"
          className="relative z-10 -mt-1 grid grid-cols-1 gap-3 sm:-mt-2 sm:grid-cols-2 sm:gap-3.5 md:-mt-3 lg:-mt-4 xl:grid-cols-4"
        >
          {cards.map((card) => (
            <StatCard
              key={card.key}
              title={card.title}
              icon={card.icon}
              iconWrapClass={card.iconWrapClass}
              iconClass={card.iconClass}
              waveFillVar={card.waveFillVar}
              waveOpacity={card.waveOpacity}
              trendUpClass={card.trendUpClass}
              trendUpVar={card.trendUpVar}
              trendDownClass={card.trendDownClass}
              trendDownVar={card.trendDownVar}
              metric={card.metric}
              formatValue={card.formatValue}
              unit={card.unit}
              href={card.href}
            />
          ))}
        </div>
      </div>

      {/* 6x6 Charts Row: Évolution des rendez-vous & Répartition des séances */}
      <ClinicDashboardCharts
        appointmentsEvolution={stats.appointmentsEvolution}
        sessionsDistribution={stats.sessionsDistribution}
      />

      {/* 3x3x6 Bottom Row: Progression des bilans, Plans thérapeutiques, Salle d'attente & séances */}
      <ClinicDashboardBottomRow
        clinicSlug={clinicSlug}
        assessmentsProgression={stats.assessmentsProgression}
        therapyPlansSummary={stats.therapyPlansSummary}
        waitingRoom={stats.waitingRoom}
      />
    </section>
  );
}
