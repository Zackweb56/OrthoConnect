"use client";

import Link from "next/link";
import { useEffect, useId, useState } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  ArrowRight,
  CalendarDays,
  ChevronDown,
  ClipboardList,
  Clock,
  FileText,
  Lock,
  Play,
  Target,
  Users,
} from "lucide-react";

const APPOINTMENT_RANGES = [
  { key: "7d", label: "7 jours" },
  { key: "30d", label: "30 jours" },
  { key: "90d", label: "3 mois" },
];

const PERIOD_OPTIONS = [
  { key: "month", label: "Ce mois-ci" },
  { key: "30d", label: "30 jours" },
  { key: "90d", label: "3 mois" },
  { key: "all", label: "Tout" },
];

function useIsMounted() {
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    const id = window.requestAnimationFrame(() => setMounted(true));
    return () => window.cancelAnimationFrame(id);
  }, []);
  return mounted;
}

function AppointmentsTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const point = payload[0]?.payload;
  if (!point) return null;
  const count = Number(point.count ?? 0);

  return (
    <div className="rounded-xl border border-line/60 bg-surface px-3 py-2 shadow-[0_8px_20px_-8px_color-mix(in_srgb,var(--text)_22%,transparent)]">
      <p className="text-[11px] font-normal text-muted">{point.fullLabel}</p>
      <p className="mt-0.5 text-sm font-semibold text-fg tabular-nums">
        {count} rendez-vous
      </p>
    </div>
  );
}

function DonutTooltip({ active, payload, total }) {
  if (!active || !payload?.length) return null;
  const item = payload[0]?.payload;
  if (!item || item.isPlaceholder) return null;
  const pct =
    typeof item.percent === "number"
      ? item.percent
      : total > 0
        ? Math.round((item.count / total) * 100)
        : 0;

  return (
    <div className="rounded-xl border border-line/60 bg-surface px-3 py-2 shadow-[0_8px_20px_-8px_color-mix(in_srgb,var(--text)_22%,transparent)]">
      <div className="flex items-center gap-2">
        <span
          className="size-2 shrink-0 rounded-full"
          style={{ backgroundColor: item.color }}
        />
        <span className="text-xs font-medium text-fg">{item.label}</span>
      </div>
      <p className="mt-1 text-xs font-normal text-muted tabular-nums">
        {item.count} ({pct}%)
      </p>
    </div>
  );
}

function PeriodSelect({ id, label, value, onChange, compact = false }) {
  return (
    <div className="relative w-fit shrink-0">
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <select
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className={`appearance-none rounded-full border border-line/55 bg-surface-soft font-medium text-fg transition-colors hover:border-line focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
          compact
            ? "py-1 pe-6 ps-2.5 text-[11px]"
            : "py-1.5 pe-8 ps-3.5 text-xs"
        }`}
      >
        {PERIOD_OPTIONS.map((option) => (
          <option key={option.key} value={option.key}>
            {option.label}
          </option>
        ))}
      </select>
      <ChevronDown
        aria-hidden="true"
        className={`pointer-events-none absolute top-1/2 -translate-y-1/2 text-muted ${
          compact ? "end-2 size-3" : "end-2.5 size-3.5"
        }`}
      />
    </div>
  );
}

function RestrictedPanel({ message, heightClass = "h-[215px] sm:h-[235px]" }) {
  return (
    <div
      className={`flex ${heightClass} flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-line/50 bg-surface-soft/50 px-4 text-center`}
    >
      <Lock className="size-5 text-muted" aria-hidden="true" />
      <p className="text-sm font-medium text-fg">Accès restreint</p>
      <p className="max-w-xs text-xs text-muted">{message}</p>
    </div>
  );
}

function AppointmentsEvolutionChart({ data }) {
  const [range, setRange] = useState("7d");
  const isMounted = useIsMounted();
  const gradientId = useId().replace(/:/g, "");

  const isAllowed = Boolean(data?.allowed);
  const series = isAllowed ? (data.series?.[range] ?? []) : [];
  const totalCount = series.reduce((sum, item) => sum + (item.count ?? 0), 0);
  const maxVal = series.reduce((max, item) => Math.max(max, item.count ?? 0), 0);
  const yDomainMax = Math.max(4, Math.ceil(maxVal * 1.25));

  return (
    <article className="flex min-w-0 flex-col rounded-2xl border border-line/40 bg-surface p-4 shadow-[0_6px_20px_-12px_color-mix(in_srgb,var(--text)_14%,transparent)] sm:p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-info-soft">
            <CalendarDays className="size-4 text-info" aria-hidden="true" />
          </span>
          <h3 className="text-[15px] font-medium leading-tight text-fg">
            Évolution des rendez-vous
          </h3>
        </div>

        {isAllowed && (
          <div
            role="tablist"
            aria-label="Période d’évolution des rendez-vous"
            className="inline-flex w-fit max-w-full shrink-0 items-center gap-0.5 rounded-full border border-line/40 bg-surface-soft p-1"
          >
            {APPOINTMENT_RANGES.map((option) => {
              const active = range === option.key;
              return (
                <button
                  key={option.key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setRange(option.key)}
                  className={`whitespace-nowrap rounded-full px-3 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                    active
                      ? "bg-primary text-primary-fg shadow-sm"
                      : "text-muted hover:text-fg"
                  }`}
                >
                  {option.label}
                </button>
              );
            })}
          </div>
        )}
      </div>

      <div className="relative mt-4 min-w-0">
        {!isAllowed ? (
          <RestrictedPanel message="Vous n’avez pas la permission de consulter l’évolution des rendez-vous." />
        ) : !isMounted ? (
          <div
            aria-hidden="true"
            className="h-[215px] w-full animate-pulse rounded-xl bg-surface-soft/70 sm:h-[235px]"
          />
        ) : (
          <div className="relative h-[215px] w-full min-w-0 sm:h-[235px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={series}
                margin={{ top: 10, right: 10, left: -12, bottom: 0 }}
              >
                <defs>
                  <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                    <stop
                      offset="0%"
                      stopColor="var(--info)"
                      stopOpacity={0.24}
                    />
                    <stop
                      offset="100%"
                      stopColor="var(--info)"
                      stopOpacity={0.01}
                    />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  vertical={false}
                  stroke="var(--border)"
                  strokeOpacity={0.35}
                  strokeDasharray="3 3"
                />
                <XAxis
                  dataKey="label"
                  axisLine={false}
                  tickLine={false}
                  minTickGap={range === "30d" ? 20 : 12}
                  tick={{ fill: "var(--text-muted)", fontSize: 11.5 }}
                  dy={8}
                />
                <YAxis
                  allowDecimals={false}
                  domain={[0, yDomainMax]}
                  axisLine={false}
                  tickLine={false}
                  width={36}
                  tick={{ fill: "var(--text-muted)", fontSize: 11.5 }}
                />
                <Tooltip
                  cursor={{
                    stroke: "var(--info)",
                    strokeWidth: 1.5,
                    strokeDasharray: "4 4",
                    strokeOpacity: 0.65,
                  }}
                  content={<AppointmentsTooltip />}
                />
                <Area
                  type="monotone"
                  dataKey="count"
                  stroke="var(--info)"
                  strokeWidth={2.5}
                  fill={`url(#${gradientId})`}
                  dot={
                    range === "30d"
                      ? false
                      : {
                          r: 3.5,
                          fill: "var(--info)",
                          stroke: "var(--surface)",
                          strokeWidth: 2,
                        }
                  }
                  activeDot={{
                    r: 5.5,
                    fill: "var(--info)",
                    stroke: "var(--surface)",
                    strokeWidth: 2.5,
                  }}
                  animationDuration={450}
                />
              </AreaChart>
            </ResponsiveContainer>
            {totalCount === 0 && (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center pb-8">
                <span className="rounded-full border border-line/50 bg-surface/90 px-3 py-1 text-xs font-normal text-muted">
                  Aucun rendez-vous sur cette période
                </span>
              </div>
            )}
          </div>
        )}
      </div>
    </article>
  );
}

function SessionsDistributionChart({ data }) {
  const [period, setPeriod] = useState("month");
  const isMounted = useIsMounted();
  const selectId = useId();

  const isAllowed = Boolean(data?.allowed);
  const current = isAllowed
    ? (data.periods?.[period] ?? { total: 0, items: [] })
    : { total: 0, items: [] };
  const nonZeroItems = current.items.filter((item) => item.count > 0);
  const pieData =
    nonZeroItems.length > 0
      ? nonZeroItems
      : [{ kind: "EMPTY", label: "Aucune séance", count: 1, isPlaceholder: true }];

  return (
    <article className="flex min-w-0 flex-col rounded-2xl border border-line/40 bg-surface p-4 shadow-[0_6px_20px_-12px_color-mix(in_srgb,var(--text)_14%,transparent)] sm:p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-ring-soft">
            <ClipboardList className="size-4 text-ring" aria-hidden="true" />
          </span>
          <h3 className="text-[15px] font-medium leading-tight text-fg">
            Répartition des séances
          </h3>
        </div>

        {isAllowed && (
          <PeriodSelect
            id={selectId}
            label="Période de répartition des séances"
            value={period}
            onChange={setPeriod}
          />
        )}
      </div>

      <div className="mt-4 flex flex-1 flex-col justify-center">
        {!isAllowed ? (
          <RestrictedPanel message="Vous n’avez pas la permission de consulter la répartition des séances." />
        ) : (
          <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-center sm:gap-6">
            <div className="relative h-[185px] w-[185px] shrink-0 sm:h-[205px] sm:w-[205px]">
              {!isMounted ? (
                <div
                  aria-hidden="true"
                  className="h-full w-full animate-pulse rounded-full bg-surface-soft/70"
                />
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={pieData}
                      dataKey="count"
                      nameKey="label"
                      cx="50%"
                      cy="50%"
                      innerRadius="66%"
                      outerRadius="88%"
                      startAngle={90}
                      endAngle={-270}
                      paddingAngle={nonZeroItems.length > 1 ? 2.5 : 0}
                      cornerRadius={nonZeroItems.length > 0 ? 5 : 0}
                      stroke="none"
                      isAnimationActive={nonZeroItems.length > 0}
                      animationDuration={450}
                    >
                      {pieData.map((entry) => (
                        <Cell
                          key={entry.kind}
                          fill={
                            entry.isPlaceholder ? "var(--border)" : entry.color
                          }
                          fillOpacity={entry.isPlaceholder ? 0.35 : 1}
                        />
                      ))}
                    </Pie>
                    {nonZeroItems.length > 0 && (
                      <Tooltip content={<DonutTooltip total={current.total} />} />
                    )}
                  </PieChart>
                </ResponsiveContainer>
              )}
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="text-[1.75rem] font-semibold leading-none text-fg tabular-nums">
                  {current.total}
                </span>
                <span className="mt-1 text-xs font-normal text-muted">
                  Total
                </span>
              </div>
            </div>

            <div className="w-full min-w-0 flex-1">
              <ul className="space-y-3">
                {current.items.map((item) => {
                  const sessionWord = item.count > 1 ? "séances" : "séance";
                  return (
                    <li
                      key={item.kind}
                      title={`${item.label} : ${item.count} ${sessionWord}`}
                      className="flex items-center justify-between gap-3"
                    >
                      <span className="flex min-w-0 items-center gap-2.5">
                        <span
                          aria-hidden="true"
                          className="size-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: item.color }}
                        />
                        <span className="truncate text-[13.5px] font-normal text-fg">
                          {item.label}
                        </span>
                      </span>
                      <span className="shrink-0 text-[13.5px] font-medium text-fg tabular-nums">
                        {item.percent}%
                      </span>
                    </li>
                  );
                })}
              </ul>
              {current.total === 0 && (
                <p className="mt-3 text-xs font-normal text-muted">
                  Aucune séance enregistrée sur cette période.
                </p>
              )}
            </div>
          </div>
        )}
      </div>
    </article>
  );
}

function CompactDonutCard({
  title,
  icon: Icon,
  iconWrapClass,
  iconClass,
  data,
  restrictedMessage,
  centerValue,
  centerLabel,
  emptyLabel,
  className = "",
}) {
  const [period, setPeriod] = useState("month");
  const isMounted = useIsMounted();
  const selectId = useId();

  const isAllowed = Boolean(data?.allowed);
  const current = isAllowed
    ? (data.periods?.[period] ?? { total: 0, items: [] })
    : { total: 0, items: [] };
  const nonZeroItems = current.items.filter((item) => item.count > 0);
  const pieData =
    nonZeroItems.length > 0
      ? nonZeroItems
      : [{ key: "EMPTY", label: emptyLabel, count: 1, isPlaceholder: true }];

  return (
    <article
      className={`flex min-w-0 flex-col rounded-2xl border border-line/40 bg-surface p-4 shadow-[0_6px_20px_-12px_color-mix(in_srgb,var(--text)_14%,transparent)] ${className}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <span
            className={`flex size-8 shrink-0 items-center justify-center rounded-lg ${iconWrapClass}`}
          >
            <Icon className={`size-4 ${iconClass}`} aria-hidden="true" />
          </span>
          <h3 className="text-[14px] font-medium leading-tight text-fg">
            {title}
          </h3>
        </div>

        {isAllowed && (
          <PeriodSelect
            id={selectId}
            label={`Période — ${title}`}
            value={period}
            onChange={setPeriod}
            compact
          />
        )}
      </div>

      <div className="mt-4 flex flex-1 flex-col justify-center">
        {!isAllowed ? (
          <RestrictedPanel
            message={restrictedMessage}
            heightClass="h-[170px]"
          />
        ) : (
          <div className="flex flex-col items-center gap-4">
            <div className="relative h-[132px] w-[132px] shrink-0">
              {!isMounted ? (
                <div
                  aria-hidden="true"
                  className="h-full w-full animate-pulse rounded-full bg-surface-soft/70"
                />
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={pieData}
                      dataKey="count"
                      nameKey="label"
                      cx="50%"
                      cy="50%"
                      innerRadius="68%"
                      outerRadius="90%"
                      startAngle={90}
                      endAngle={-270}
                      paddingAngle={nonZeroItems.length > 1 ? 2.5 : 0}
                      cornerRadius={nonZeroItems.length > 0 ? 5 : 0}
                      stroke="none"
                      isAnimationActive={nonZeroItems.length > 0}
                      animationDuration={450}
                    >
                      {pieData.map((entry) => (
                        <Cell
                          key={entry.key ?? entry.status}
                          fill={
                            entry.isPlaceholder ? "var(--border)" : entry.color
                          }
                          fillOpacity={entry.isPlaceholder ? 0.35 : 1}
                        />
                      ))}
                    </Pie>
                    {nonZeroItems.length > 0 && (
                      <Tooltip content={<DonutTooltip total={current.total} />} />
                    )}
                  </PieChart>
                </ResponsiveContainer>
              )}
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="text-[1.4rem] font-semibold leading-none text-fg tabular-nums">
                  {centerValue(current)}
                </span>
                <span className="mt-1 text-[11px] font-normal text-muted">
                  {centerLabel}
                </span>
              </div>
            </div>

            <ul className="w-full space-y-2">
              {current.items.map((item) => (
                <li
                  key={item.key ?? item.status}
                  className="flex items-center justify-between gap-2"
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <span
                      aria-hidden="true"
                      className="size-2 shrink-0 rounded-full"
                      style={{ backgroundColor: item.color }}
                    />
                    <span className="truncate text-[13px] font-normal text-fg">
                      {item.label}
                    </span>
                  </span>
                  <span className="shrink-0 text-[13px] font-medium text-fg tabular-nums">
                    {item.count}
                  </span>
                </li>
              ))}
            </ul>
            {current.total === 0 && (
              <p className="w-full text-center text-[11.5px] font-normal text-muted">
                {emptyLabel}
              </p>
            )}
          </div>
        )}
      </div>
    </article>
  );
}

function PatientNameCell({ name, patientId, clinicSlug, canViewPatients }) {
  if (canViewPatients && patientId) {
    return (
      <Link
        href={`/${encodeURIComponent(clinicSlug)}/patients/${encodeURIComponent(patientId)}`}
        className="truncate text-[13.5px] font-medium text-fg transition-colors hover:text-info hover:underline"
      >
        {name}
      </Link>
    );
  }
  return (
    <span className="truncate text-[13.5px] font-medium text-fg">{name}</span>
  );
}

function WaitingRoomCard({ data, clinicSlug, className = "" }) {
  const waiting = data?.waiting ?? { allowed: false, total: 0, items: [] };
  const activeSessions = data?.activeSessions ?? {
    allowed: false,
    total: 0,
    items: [],
  };
  const canViewPatients = Boolean(data?.canViewPatients);
  const appointmentsHref = `/${encodeURIComponent(clinicSlug)}/appointments`;

  return (
    <article
      className={`flex min-w-0 flex-col rounded-2xl border border-line/40 bg-surface p-4 shadow-[0_6px_20px_-12px_color-mix(in_srgb,var(--text)_14%,transparent)] sm:p-5 ${className}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-warning-soft">
            <Users className="size-4 text-warning" aria-hidden="true" />
          </span>
          <h3 className="text-[15px] font-medium leading-tight text-fg">
            Salle d’attente &amp; séances
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {waiting.allowed && (
            <span className="inline-flex items-center gap-1 rounded-full bg-warning-soft px-2.5 py-1 text-[11px] font-medium text-warning tabular-nums">
              <Clock className="size-3 shrink-0" aria-hidden="true" />
              {waiting.total} en attente
            </span>
          )}
          {activeSessions.allowed && (
            <span className="inline-flex items-center gap-1 rounded-full bg-success-soft px-2.5 py-1 text-[11px] font-medium text-success tabular-nums">
              <Play className="size-3 shrink-0" aria-hidden="true" />
              {activeSessions.total} en cours
            </span>
          )}
        </div>
      </div>

      {!waiting.allowed && !activeSessions.allowed ? (
        <div className="mt-4">
          <RestrictedPanel
            message="Vous n’avez pas la permission de consulter la salle d’attente ou les séances en cours."
            heightClass="h-[190px]"
          />
        </div>
      ) : (
        <div className="mt-4 flex flex-1 flex-col gap-4">
          {/* Salle d'attente */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-muted">
                Patients en attente
              </p>
              {waiting.allowed && (
                <Link
                  href={appointmentsHref}
                  className="inline-flex items-center gap-1 text-xs font-medium text-info transition-colors hover:underline"
                >
                  <span>Gérer</span>
                  <ArrowRight className="size-3 rtl:rotate-180" aria-hidden="true" />
                </Link>
              )}
            </div>

            {!waiting.allowed ? (
              <p className="rounded-xl border border-dashed border-line/50 bg-surface-soft/50 px-3 py-2.5 text-xs text-muted">
                Permission requise pour voir la liste d’attente.
              </p>
            ) : waiting.items.length === 0 ? (
              <div className="rounded-xl border border-dashed border-line/50 bg-surface-soft/45 px-3 py-3 text-center text-xs text-muted">
                Aucun patient en salle d’attente actuellement.
              </div>
            ) : (
              <ul className="divide-y divide-line/35 rounded-xl border border-line/35 bg-surface-soft/35">
                {waiting.items.map((entry) => (
                  <li
                    key={entry.id}
                    className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 px-3 py-2.5"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span
                        aria-hidden="true"
                        className="size-2 shrink-0 rounded-full bg-warning"
                      />
                      <PatientNameCell
                        name={entry.patientName}
                        patientId={entry.patientId}
                        clinicSlug={clinicSlug}
                        canViewPatients={canViewPatients}
                      />
                    </div>
                    <div className="flex shrink-0 items-center gap-2.5">
                      <span className="text-xs font-normal text-muted tabular-nums">
                        {entry.waitLabel}
                      </span>
                      <span className="rounded-full bg-warning-soft px-2.5 py-0.5 text-[11px] font-medium text-warning">
                        En attente
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Séances en cours */}
          <div className="space-y-2 border-t border-line/35 pt-3.5">
            <p className="text-xs font-medium text-muted">Séances en cours</p>

            {!activeSessions.allowed ? (
              <p className="rounded-xl border border-dashed border-line/50 bg-surface-soft/50 px-3 py-2.5 text-xs text-muted">
                Permission requise pour voir les séances en cours.
              </p>
            ) : activeSessions.items.length === 0 ? (
              <div className="rounded-xl border border-dashed border-line/50 bg-surface-soft/45 px-3 py-3 text-center text-xs text-muted">
                Aucune séance en cours pour le moment.
              </div>
            ) : (
              <ul className="space-y-2">
                {activeSessions.items.map((sessionItem) => (
                  <li
                    key={sessionItem.id}
                    className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 rounded-xl border border-success/20 bg-success-soft/55 px-3 py-2.5"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-surface text-success shadow-sm">
                        <Play className="size-3.5 fill-current" aria-hidden="true" />
                      </span>
                      <div className="min-w-0">
                        <PatientNameCell
                          name={sessionItem.patientName}
                          patientId={sessionItem.patientId}
                          clinicSlug={clinicSlug}
                          canViewPatients={canViewPatients}
                        />
                        <p className="truncate text-[11.5px] font-normal text-muted">
                          {sessionItem.kindLabel}
                        </p>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-2.5">
                      <span className="text-xs font-normal text-muted tabular-nums">
                        {sessionItem.elapsedLabel}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full bg-success-soft px-2.5 py-0.5 text-[11px] font-medium text-success">
                        <span
                          aria-hidden="true"
                          className="size-1.5 rounded-full bg-success"
                        />
                        En cours
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </article>
  );
}

export function ClinicDashboardCharts({
  appointmentsEvolution,
  sessionsDistribution,
}) {
  return (
    <div
      aria-label="Graphiques d’activité du cabinet"
      className="grid grid-cols-1 gap-4 lg:grid-cols-2"
    >
      <AppointmentsEvolutionChart data={appointmentsEvolution} />
      <SessionsDistributionChart data={sessionsDistribution} />
    </div>
  );
}

export function ClinicDashboardBottomRow({
  clinicSlug,
  assessmentsProgression,
  therapyPlansSummary,
  waitingRoom,
}) {
  return (
    <div
      aria-label="Suivi clinique et salle d’attente"
      className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-12"
    >
      <CompactDonutCard
        title="Progression des bilans"
        icon={FileText}
        iconWrapClass="bg-success-soft"
        iconClass="text-success"
        data={assessmentsProgression}
        restrictedMessage="Permission requise pour consulter les bilans."
        centerValue={(current) => `${current.finalizedPct ?? 0}%`}
        centerLabel="Finalisés"
        emptyLabel="Aucun bilan sur cette période."
        className="xl:col-span-3"
      />
      <CompactDonutCard
        title="Plans thérapeutiques"
        icon={Target}
        iconWrapClass="bg-ring-soft"
        iconClass="text-ring"
        data={therapyPlansSummary}
        restrictedMessage="Permission requise pour consulter les plans."
        centerValue={(current) => current.total ?? 0}
        centerLabel="Total"
        emptyLabel="Aucun plan sur cette période."
        className="xl:col-span-3"
      />
      <WaitingRoomCard
        data={waitingRoom}
        clinicSlug={clinicSlug}
        className="md:col-span-2 xl:col-span-6"
      />
    </div>
  );
}
