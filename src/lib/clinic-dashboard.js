const DEFAULT_TIMEZONE = "Africa/Casablanca";

export const OPEN_ASSESSMENT_STATUSES = [
  "DRAFT",
  "IN_PROGRESS",
  "AWAITING_INFORMATION",
  "ANALYSIS",
];

export const EXCLUDED_APPOINTMENT_STATUSES = ["CANCELLED", "RESCHEDULED"];

export const SESSION_KIND_META = [
  { kind: "THERAPY", label: "Séance de rééducation", color: "var(--info)" },
  { kind: "ASSESSMENT", label: "Bilan orthophonique", color: "var(--ring)" },
  { kind: "CONSULTATION", label: "Consultation", color: "var(--warning)" },
  { kind: "OTHER", label: "Autre", color: "var(--accent-2)" },
];

export const SESSION_KIND_SHORT_LABELS = {
  THERAPY: "Rééducation",
  ASSESSMENT: "Bilan",
  CONSULTATION: "Consultation",
  OTHER: "Autre",
};

export const ASSESSMENT_PROGRESS_META = [
  { key: "DRAFT", label: "Brouillon", color: "var(--accent)" },
  { key: "IN_PROGRESS", label: "En cours", color: "var(--info)" },
  { key: "AWAITING_INFORMATION", label: "En attente", color: "var(--warning)" },
  { key: "FINALIZED", label: "Finalisés", color: "var(--success)" },
];

export const THERAPY_PLAN_META = [
  { status: "ACTIVE", label: "Actifs", color: "var(--success)" },
  { status: "PAUSED", label: "En pause", color: "var(--warning)" },
  { status: "COMPLETED", label: "Terminés", color: "var(--ring)" },
  { status: "DRAFT", label: "Brouillons", color: "var(--accent)" },
];

function resolveTimeZone(timeZone) {
  if (!timeZone || typeof timeZone !== "string") return DEFAULT_TIMEZONE;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone });
    return timeZone;
  } catch {
    return DEFAULT_TIMEZONE;
  }
}

function getZonedDateParts(date, timeZone) {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  });
  const parts = formatter.formatToParts(date);
  const values = {};
  for (const part of parts) {
    if (part.type !== "literal") {
      values[part.type] = Number(part.value);
    }
  }
  return values;
}

function getTimeZoneOffsetMs(date, timeZone) {
  const parts = getZonedDateParts(date, timeZone);
  const zonedAsUtc = Date.UTC(
    parts.year,
    parts.month - 1,
    parts.day,
    parts.hour,
    parts.minute,
    parts.second,
  );
  return zonedAsUtc - date.getTime();
}

/**
 * Converts a local midnight (year, month 1-12, day 1-31) in `timeZone` to a UTC Date.
 * Uses two passes so DST transition boundaries resolve accurately.
 */
function zonedMidnightToUtc(year, month, day, timeZone) {
  const naiveUtc = Date.UTC(year, month - 1, day, 0, 0, 0, 0);
  const firstOffset = getTimeZoneOffsetMs(new Date(naiveUtc), timeZone);
  const firstGuess = new Date(naiveUtc - firstOffset);
  const secondOffset = getTimeZoneOffsetMs(firstGuess, timeZone);
  return new Date(naiveUtc - secondOffset);
}

function toLocalDateKey(year, month, day) {
  const d = new Date(Date.UTC(year, month - 1, day));
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(d.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${dd}`;
}

function formatDateKeyFromDate(date, timeZone) {
  const parts = getZonedDateParts(date, timeZone);
  return `${parts.year}-${String(parts.month).padStart(2, "0")}-${String(parts.day).padStart(2, "0")}`;
}

function capitalizeWord(value) {
  if (!value) return "";
  return value.charAt(0).toLocaleUpperCase("fr-FR") + value.slice(1);
}

export function formatPatientShortName(patient) {
  if (!patient) return "Patient";
  const first = capitalizeWord((patient.firstName ?? "").trim());
  const lastInitial = (patient.lastName ?? "").trim().charAt(0).toLocaleUpperCase("fr-FR");
  if (first && lastInitial) return `${first} ${lastInitial}.`;
  return first || (patient.lastName ?? "").trim() || "Patient";
}

export function formatElapsedMinutes(fromDate, now = new Date()) {
  if (!fromDate) return "—";
  const diffMs = Math.max(0, now.getTime() - new Date(fromDate).getTime());
  const minutes = Math.floor(diffMs / 60_000);
  if (minutes < 1) return "< 1 min";
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const remMinutes = minutes % 60;
  return `${hours} h ${String(remMinutes).padStart(2, "0")}`;
}

export function getClinicDateRanges(now = new Date(), rawTimeZone = DEFAULT_TIMEZONE) {
  const timeZone = resolveTimeZone(rawTimeZone);
  const today = getZonedDateParts(now, timeZone);

  const todayStart = zonedMidnightToUtc(today.year, today.month, today.day, timeZone);
  const tomorrowStart = zonedMidnightToUtc(today.year, today.month, today.day + 1, timeZone);
  const yesterdayStart = zonedMidnightToUtc(today.year, today.month, today.day - 1, timeZone);

  const monthStart = zonedMidnightToUtc(today.year, today.month, 1, timeZone);
  const nextMonthStart = zonedMidnightToUtc(today.year, today.month + 1, 1, timeZone);
  const prevMonthStart = zonedMidnightToUtc(today.year, today.month - 1, 1, timeZone);

  const days30Start = zonedMidnightToUtc(today.year, today.month, today.day - 29, timeZone);
  const days90Start = zonedMidnightToUtc(today.year, today.month, today.day - 83, timeZone);

  return {
    timeZone,
    todayParts: today,
    todayStart,
    tomorrowStart,
    yesterdayStart,
    monthStart,
    nextMonthStart,
    prevMonthStart,
    days30Start,
    days90Start,
  };
}

export function formatGreetingDate(now = new Date(), rawTimeZone = DEFAULT_TIMEZONE) {
  const timeZone = resolveTimeZone(rawTimeZone);
  const formatted = new Intl.DateTimeFormat("fr-FR", {
    timeZone,
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(now);
  return capitalizeWord(formatted);
}

export function extractFirstName(fullName) {
  if (!fullName || typeof fullName !== "string") return "";
  const firstToken = fullName.trim().split(/\s+/)[0] ?? "";
  return capitalizeWord(firstToken);
}

export function computePatientsTrend(activeTotal, newActiveThisMonth) {
  const safeTotal = Math.max(0, Number(activeTotal) || 0);
  const safeNew = Math.max(0, Math.min(safeTotal, Number(newActiveThisMonth) || 0));
  const previousBaseline = safeTotal - safeNew;

  if (safeNew === 0) {
    return {
      direction: "flat",
      label: "0%",
      tooltip: "Aucun nouveau patient actif ce mois-ci",
    };
  }

  if (previousBaseline <= 0) {
    return {
      direction: "up",
      label: `+${safeNew}`,
      tooltip: `${safeNew} nouveau${safeNew > 1 ? "x" : ""} patient${safeNew > 1 ? "s" : ""} actif${safeNew > 1 ? "s" : ""} ce mois-ci`,
    };
  }

  const pct = Math.round((safeNew / previousBaseline) * 100);
  return {
    direction: "up",
    label: `+${pct}%`,
    tooltip: `+${safeNew} nouveau${safeNew > 1 ? "x" : ""} patient${safeNew > 1 ? "s" : ""} actif${safeNew > 1 ? "s" : ""} ce mois-ci (${previousBaseline} le mois dernier)`,
  };
}

export function computeAppointmentsTrend(todayCount, yesterdayCount) {
  const safeToday = Math.max(0, Number(todayCount) || 0);
  const safeYesterday = Math.max(0, Number(yesterdayCount) || 0);
  const delta = safeToday - safeYesterday;

  if (delta > 0) {
    return {
      direction: "up",
      label: `+${delta}`,
      tooltip: `${delta} de plus qu’hier (${safeYesterday} hier)`,
    };
  }

  if (delta < 0) {
    return {
      direction: "down",
      label: `${delta}`,
      tooltip: `${Math.abs(delta)} de moins qu’hier (${safeYesterday} hier)`,
    };
  }

  return {
    direction: "flat",
    label: "0",
    tooltip: `Identique à hier (${safeYesterday} hier)`,
  };
}

export function computeAssessmentsTrend(openCount, newOpenToday, breakdown = {}) {
  const safeNew = Math.max(0, Number(newOpenToday) || 0);
  const parts = [];
  if (breakdown.DRAFT) parts.push(`${breakdown.DRAFT} brouillon${breakdown.DRAFT > 1 ? "s" : ""}`);
  if (breakdown.IN_PROGRESS) parts.push(`${breakdown.IN_PROGRESS} en cours`);
  if (breakdown.AWAITING_INFORMATION) {
    parts.push(`${breakdown.AWAITING_INFORMATION} en attente d’infos`);
  }
  if (breakdown.ANALYSIS) parts.push(`${breakdown.ANALYSIS} en analyse`);
  const summary = parts.length ? parts.join(", ") : "Aucun bilan à finaliser";

  if (safeNew > 0) {
    return {
      direction: "up",
      label: `+${safeNew}`,
      tooltip: `${safeNew} nouveau${safeNew > 1 ? "x" : ""} aujourd’hui · ${summary}`,
    };
  }

  return {
    direction: "flat",
    label: "0",
    tooltip:
      openCount > 0
        ? `Aucun ajouté aujourd’hui · ${summary}`
        : summary,
  };
}

export function computePaymentsTrend(currentTotal, previousTotal) {
  const current = Number(currentTotal) || 0;
  const previous = Number(previousTotal) || 0;

  if (previous <= 0 && current <= 0) {
    return {
      direction: "flat",
      label: "0%",
      tooltip: "Aucun paiement enregistré ce mois-ci ni le mois dernier",
    };
  }

  if (previous <= 0 && current > 0) {
    return {
      direction: "up",
      label: "Nouveau",
      tooltip: "Aucun paiement enregistré le mois dernier",
    };
  }

  const pct = Math.round(((current - previous) / previous) * 100);
  const formattedPrev = new Intl.NumberFormat("fr-FR", {
    maximumFractionDigits: Number.isInteger(previous) ? 0 : 2,
  }).format(previous);

  if (pct > 0) {
    return {
      direction: "up",
      label: `+${pct}%`,
      tooltip: `vs ${formattedPrev} MAD le mois dernier`,
    };
  }

  if (pct < 0) {
    return {
      direction: "down",
      label: `${pct}%`,
      tooltip: `vs ${formattedPrev} MAD le mois dernier`,
    };
  }

  return {
    direction: "flat",
    label: "0%",
    tooltip: `Identique au mois dernier (${formattedPrev} MAD)`,
  };
}

export function formatMadValue(amount) {
  const numeric = Number(amount ?? 0);
  const isWhole = Math.abs(numeric - Math.round(numeric)) < 0.005;
  return new Intl.NumberFormat("fr-FR", {
    minimumFractionDigits: isWhole ? 0 : 2,
    maximumFractionDigits: isWhole ? 0 : 2,
  }).format(numeric);
}

export function formatPaddedCount(value) {
  const numeric = Math.max(0, Math.trunc(Number(value) || 0));
  return String(numeric).padStart(2, "0");
}

export function buildAppointmentsEvolution(appointments, ranges) {
  const { timeZone, todayParts } = ranges;
  const countsByDay = new Map();
  for (const row of appointments) {
    const key = formatDateKeyFromDate(new Date(row.startAt), timeZone);
    countsByDay.set(key, (countsByDay.get(key) ?? 0) + 1);
  }

  const weekdayFmt = new Intl.DateTimeFormat("fr-FR", {
    timeZone,
    weekday: "short",
  });
  const shortDayFmt = new Intl.DateTimeFormat("fr-FR", {
    timeZone,
    day: "2-digit",
    month: "short",
  });
  const fullDayFmt = new Intl.DateTimeFormat("fr-FR", {
    timeZone,
    weekday: "short",
    day: "numeric",
    month: "short",
  });

  const makeDayPoint = (offsetFromToday, shortFormatter) => {
    const dateUtc = zonedMidnightToUtc(
      todayParts.year,
      todayParts.month,
      todayParts.day + offsetFromToday,
      timeZone,
    );
    const key = toLocalDateKey(
      todayParts.year,
      todayParts.month,
      todayParts.day + offsetFromToday,
    );
    const rawShort = shortFormatter.format(dateUtc).replace(/\.$/, "");
    const rawFull = fullDayFmt.format(dateUtc);
    return {
      key,
      label: capitalizeWord(rawShort),
      fullLabel: capitalizeWord(rawFull),
      count: countsByDay.get(key) ?? 0,
    };
  };

  // Last 7 days ending today
  const range7d = [];
  for (let i = -6; i <= 0; i += 1) {
    range7d.push(makeDayPoint(i, weekdayFmt));
  }

  // Last 30 days ending today
  const range30d = [];
  for (let i = -29; i <= 0; i += 1) {
    range30d.push(makeDayPoint(i, shortDayFmt));
  }

  // Last 12 weeks (84 days) grouped into 12 weekly buckets
  const range90d = [];
  for (let w = 11; w >= 0; w -= 1) {
    const endOffset = -w * 7;
    const startOffset = endOffset - 6;
    let total = 0;
    for (let d = startOffset; d <= endOffset; d += 1) {
      const key = toLocalDateKey(
        todayParts.year,
        todayParts.month,
        todayParts.day + d,
      );
      total += countsByDay.get(key) ?? 0;
    }
    const startUtc = zonedMidnightToUtc(
      todayParts.year,
      todayParts.month,
      todayParts.day + startOffset,
      timeZone,
    );
    const endUtc = zonedMidnightToUtc(
      todayParts.year,
      todayParts.month,
      todayParts.day + endOffset,
      timeZone,
    );
    const endLabel = shortDayFmt.format(endUtc).replace(/\.$/, "");
    const startLabel = shortDayFmt.format(startUtc).replace(/\.$/, "");
    range90d.push({
      key: `w-${w}`,
      label: capitalizeWord(endLabel),
      fullLabel: `Du ${startLabel} au ${endLabel}`,
      count: total,
    });
  }

  return {
    "7d": range7d,
    "30d": range30d,
    "90d": range90d,
  };
}

export function buildSessionsDistribution(groupedRows) {
  const countsByKind = new Map();
  for (const row of groupedRows) {
    countsByKind.set(row.kind, row._count._all);
  }

  const rawItems = SESSION_KIND_META.map((meta) => ({
    ...meta,
    count: countsByKind.get(meta.kind) ?? 0,
  }));
  const total = rawItems.reduce((sum, item) => sum + item.count, 0);

  if (total === 0) {
    return {
      total: 0,
      items: rawItems.map((item) => ({ ...item, percent: 0 })),
    };
  }

  // Largest-remainder rounding so displayed percentages add up cleanly to 100%.
  const withShares = rawItems.map((item, index) => {
    const exact = (item.count / total) * 100;
    const floored = Math.floor(exact);
    return {
      ...item,
      index,
      floored,
      remainder: exact - floored,
    };
  });
  let remaining = 100 - withShares.reduce((sum, item) => sum + item.floored, 0);
  const byRemainder = [...withShares].sort((a, b) => b.remainder - a.remainder);
  for (const entry of byRemainder) {
    if (remaining <= 0) break;
    if (entry.count > 0) {
      entry.floored += 1;
      remaining -= 1;
    }
  }

  const items = withShares
    .sort((a, b) => a.index - b.index)
    .map(({ kind, label, color, count, floored }) => ({
      kind,
      label,
      color,
      count,
      percent: floored,
    }));

  return { total, items };
}

export function buildAssessmentsProgression(groupedRows) {
  const counts = {
    DRAFT: 0,
    IN_PROGRESS: 0,
    AWAITING_INFORMATION: 0,
    FINALIZED: 0,
  };

  for (const row of groupedRows) {
    if (row.status === "DRAFT") counts.DRAFT += row._count._all;
    else if (row.status === "IN_PROGRESS" || row.status === "ANALYSIS") {
      counts.IN_PROGRESS += row._count._all;
    } else if (row.status === "AWAITING_INFORMATION") {
      counts.AWAITING_INFORMATION += row._count._all;
    } else if (row.status === "FINALIZED") {
      counts.FINALIZED += row._count._all;
    }
  }

  const items = ASSESSMENT_PROGRESS_META.map((meta) => ({
    ...meta,
    count: counts[meta.key] ?? 0,
  }));
  const total = items.reduce((sum, item) => sum + item.count, 0);
  const finalizedPct =
    total > 0 ? Math.round((counts.FINALIZED / total) * 100) : 0;

  return {
    total,
    finalizedPct,
    items,
  };
}

export function buildTherapyPlansSummary(groupedRows) {
  const countsByStatus = new Map();
  for (const row of groupedRows) {
    countsByStatus.set(row.status, row._count._all);
  }

  const items = THERAPY_PLAN_META.filter(
    (meta) => meta.status !== "DRAFT" || (countsByStatus.get("DRAFT") ?? 0) > 0,
  ).map((meta) => ({
    ...meta,
    count: countsByStatus.get(meta.status) ?? 0,
  }));
  const total = items.reduce((sum, item) => sum + item.count, 0);

  return { total, items };
}

export async function getClinicDashboardStats({
  db,
  clinicId,
  timeZone,
  permissions = [],
  now = new Date(),
}) {
  const ranges = getClinicDateRanges(now, timeZone);
  const canViewPatients = permissions.includes("patients.view");
  const canViewAppointments = permissions.includes("appointments.view");
  const canViewAssessments = permissions.includes("assessments.view");
  const canViewPayments = permissions.includes("payments.view");
  const canViewSessions = permissions.includes("sessions.view");
  const canViewTherapyPlans = permissions.includes("therapy_plans.view");
  const canViewWaitingList = permissions.includes("waiting_list.view");

  const [
    patientsResult,
    appointmentsResult,
    assessmentsResult,
    paymentsResult,
    sessionsResult,
    therapyPlansResult,
    waitingResult,
    activeSessionsResult,
  ] = await Promise.all([
    canViewPatients
      ? Promise.all([
          db.patient.count({
            where: { clinicId, deletedAt: null, status: "ACTIVE" },
          }),
          db.patient.count({
            where: {
              clinicId,
              deletedAt: null,
              status: "ACTIVE",
              createdAt: { gte: ranges.monthStart, lt: ranges.nextMonthStart },
            },
          }),
        ])
      : null,
    canViewAppointments
      ? Promise.all([
          db.appointment.count({
            where: {
              clinicId,
              deletedAt: null,
              startAt: { gte: ranges.todayStart, lt: ranges.tomorrowStart },
              status: { notIn: EXCLUDED_APPOINTMENT_STATUSES },
            },
          }),
          db.appointment.count({
            where: {
              clinicId,
              deletedAt: null,
              startAt: { gte: ranges.yesterdayStart, lt: ranges.todayStart },
              status: { notIn: EXCLUDED_APPOINTMENT_STATUSES },
            },
          }),
          db.appointment.findMany({
            where: {
              clinicId,
              deletedAt: null,
              startAt: { gte: ranges.days90Start, lt: ranges.tomorrowStart },
              status: { notIn: EXCLUDED_APPOINTMENT_STATUSES },
            },
            select: { startAt: true },
          }),
        ])
      : null,
    canViewAssessments
      ? Promise.all([
          db.assessment.groupBy({
            by: ["status"],
            where: {
              clinicId,
              deletedAt: null,
              status: { in: OPEN_ASSESSMENT_STATUSES },
            },
            _count: { _all: true },
          }),
          db.assessment.count({
            where: {
              clinicId,
              deletedAt: null,
              status: { in: OPEN_ASSESSMENT_STATUSES },
              createdAt: { gte: ranges.todayStart, lt: ranges.tomorrowStart },
            },
          }),
          db.assessment.groupBy({
            by: ["status"],
            where: {
              clinicId,
              deletedAt: null,
              status: { not: "CANCELLED" },
              startedAt: { gte: ranges.monthStart, lt: ranges.nextMonthStart },
            },
            _count: { _all: true },
          }),
          db.assessment.groupBy({
            by: ["status"],
            where: {
              clinicId,
              deletedAt: null,
              status: { not: "CANCELLED" },
              startedAt: { gte: ranges.days30Start, lt: ranges.tomorrowStart },
            },
            _count: { _all: true },
          }),
          db.assessment.groupBy({
            by: ["status"],
            where: {
              clinicId,
              deletedAt: null,
              status: { not: "CANCELLED" },
              startedAt: { gte: ranges.days90Start, lt: ranges.tomorrowStart },
            },
            _count: { _all: true },
          }),
          db.assessment.groupBy({
            by: ["status"],
            where: {
              clinicId,
              deletedAt: null,
              status: { not: "CANCELLED" },
            },
            _count: { _all: true },
          }),
        ])
      : null,
    canViewPayments
      ? Promise.all([
          db.patientPayment.aggregate({
            where: {
              clinicId,
              paidAt: { gte: ranges.monthStart, lt: ranges.nextMonthStart },
            },
            _sum: { amount: true },
          }),
          db.patientPayment.aggregate({
            where: {
              clinicId,
              paidAt: { gte: ranges.prevMonthStart, lt: ranges.monthStart },
            },
            _sum: { amount: true },
          }),
        ])
      : null,
    canViewSessions
      ? Promise.all([
          db.session.groupBy({
            by: ["kind"],
            where: {
              clinicId,
              deletedAt: null,
              startedAt: { gte: ranges.monthStart, lt: ranges.nextMonthStart },
            },
            _count: { _all: true },
          }),
          db.session.groupBy({
            by: ["kind"],
            where: {
              clinicId,
              deletedAt: null,
              startedAt: { gte: ranges.days30Start, lt: ranges.tomorrowStart },
            },
            _count: { _all: true },
          }),
          db.session.groupBy({
            by: ["kind"],
            where: {
              clinicId,
              deletedAt: null,
              startedAt: { gte: ranges.days90Start, lt: ranges.tomorrowStart },
            },
            _count: { _all: true },
          }),
          db.session.groupBy({
            by: ["kind"],
            where: { clinicId, deletedAt: null },
            _count: { _all: true },
          }),
        ])
      : null,
    canViewTherapyPlans
      ? Promise.all([
          db.therapyPlan.groupBy({
            by: ["status"],
            where: {
              clinicId,
              deletedAt: null,
              status: { not: "CANCELLED" },
              createdAt: { gte: ranges.monthStart, lt: ranges.nextMonthStart },
            },
            _count: { _all: true },
          }),
          db.therapyPlan.groupBy({
            by: ["status"],
            where: {
              clinicId,
              deletedAt: null,
              status: { not: "CANCELLED" },
              createdAt: { gte: ranges.days30Start, lt: ranges.tomorrowStart },
            },
            _count: { _all: true },
          }),
          db.therapyPlan.groupBy({
            by: ["status"],
            where: {
              clinicId,
              deletedAt: null,
              status: { not: "CANCELLED" },
              createdAt: { gte: ranges.days90Start, lt: ranges.tomorrowStart },
            },
            _count: { _all: true },
          }),
          db.therapyPlan.groupBy({
            by: ["status"],
            where: {
              clinicId,
              deletedAt: null,
              status: { not: "CANCELLED" },
            },
            _count: { _all: true },
          }),
        ])
      : null,
    canViewWaitingList
      ? Promise.all([
          db.waitingPatient.count({
            where: { clinicId, deletedAt: null, status: "WAITING" },
          }),
          db.waitingPatient.findMany({
            where: { clinicId, deletedAt: null, status: "WAITING" },
            select: {
              id: true,
              patientId: true,
              arrivedAt: true,
              patient: { select: { firstName: true, lastName: true } },
            },
            orderBy: { arrivedAt: "asc" },
            take: 5,
          }),
        ])
      : null,
    canViewSessions
      ? Promise.all([
          db.session.count({
            where: { clinicId, deletedAt: null, status: "IN_PROGRESS" },
          }),
          db.session.findMany({
            where: { clinicId, deletedAt: null, status: "IN_PROGRESS" },
            select: {
              id: true,
              patientId: true,
              kind: true,
              startedAt: true,
              patient: { select: { firstName: true, lastName: true } },
            },
            orderBy: { startedAt: "asc" },
            take: 4,
          }),
        ])
      : null,
  ]);

  let activePatients = { allowed: false };
  if (patientsResult) {
    const [count, newThisMonth] = patientsResult;
    activePatients = {
      allowed: true,
      value: count,
      trend: computePatientsTrend(count, newThisMonth),
    };
  }

  let todayAppointments = { allowed: false };
  let appointmentsEvolution = { allowed: false };
  if (appointmentsResult) {
    const [todayCount, yesterdayCount, historyRows] = appointmentsResult;
    todayAppointments = {
      allowed: true,
      value: todayCount,
      trend: computeAppointmentsTrend(todayCount, yesterdayCount),
    };
    appointmentsEvolution = {
      allowed: true,
      series: buildAppointmentsEvolution(historyRows, ranges),
    };
  }

  let pendingAssessments = { allowed: false };
  let assessmentsProgression = { allowed: false };
  if (assessmentsResult) {
    const [grouped, newToday, pMonth, p30, p90, pAll] = assessmentsResult;
    const breakdown = {};
    let totalOpen = 0;
    for (const row of grouped) {
      breakdown[row.status] = row._count._all;
      totalOpen += row._count._all;
    }
    pendingAssessments = {
      allowed: true,
      value: totalOpen,
      breakdown,
      trend: computeAssessmentsTrend(totalOpen, newToday, breakdown),
    };
    assessmentsProgression = {
      allowed: true,
      periods: {
        month: buildAssessmentsProgression(pMonth),
        "30d": buildAssessmentsProgression(p30),
        "90d": buildAssessmentsProgression(p90),
        all: buildAssessmentsProgression(pAll),
      },
    };
  }

  let monthlyPayments = { allowed: false };
  if (paymentsResult) {
    const [currentAgg, previousAgg] = paymentsResult;
    const currentTotal = Number(currentAgg._sum.amount ?? 0);
    const previousTotal = Number(previousAgg._sum.amount ?? 0);
    monthlyPayments = {
      allowed: true,
      value: currentTotal,
      trend: computePaymentsTrend(currentTotal, previousTotal),
    };
  }

  let sessionsDistribution = { allowed: false };
  if (sessionsResult) {
    const [monthRows, d30Rows, d90Rows, allRows] = sessionsResult;
    sessionsDistribution = {
      allowed: true,
      periods: {
        month: buildSessionsDistribution(monthRows),
        "30d": buildSessionsDistribution(d30Rows),
        "90d": buildSessionsDistribution(d90Rows),
        all: buildSessionsDistribution(allRows),
      },
    };
  }

  let therapyPlansSummary = { allowed: false };
  if (therapyPlansResult) {
    const [tMonth, t30, t90, tAll] = therapyPlansResult;
    therapyPlansSummary = {
      allowed: true,
      periods: {
        month: buildTherapyPlansSummary(tMonth),
        "30d": buildTherapyPlansSummary(t30),
        "90d": buildTherapyPlansSummary(t90),
        all: buildTherapyPlansSummary(tAll),
      },
    };
  }

  const waitingRoom = {
    waiting: waitingResult
      ? {
          allowed: true,
          total: waitingResult[0],
          items: waitingResult[1].map((entry) => ({
            id: entry.id,
            patientId: entry.patientId,
            patientName: formatPatientShortName(entry.patient),
            waitLabel: formatElapsedMinutes(entry.arrivedAt, now),
          })),
        }
      : { allowed: false, total: 0, items: [] },
    activeSessions: activeSessionsResult
      ? {
          allowed: true,
          total: activeSessionsResult[0],
          items: activeSessionsResult[1].map((sessionRow) => ({
            id: sessionRow.id,
            patientId: sessionRow.patientId,
            patientName: formatPatientShortName(sessionRow.patient),
            kindLabel: SESSION_KIND_SHORT_LABELS[sessionRow.kind] ?? "Séance",
            elapsedLabel: formatElapsedMinutes(sessionRow.startedAt, now),
          })),
        }
      : { allowed: false, total: 0, items: [] },
    canViewPatients,
  };

  return {
    dateLabel: formatGreetingDate(now, ranges.timeZone),
    activePatients,
    todayAppointments,
    pendingAssessments,
    monthlyPayments,
    appointmentsEvolution,
    sessionsDistribution,
    assessmentsProgression,
    therapyPlansSummary,
    waitingRoom,
  };
}
