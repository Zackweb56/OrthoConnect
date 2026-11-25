import { z } from "zod";
import { ApiError } from "@/lib/owner-api";

export const appointmentTypeValues = [
  "INITIAL_CONSULTATION",
  "ASSESSMENT_SESSION",
  "THERAPY_SESSION",
  "FOLLOW_UP",
  "OTHER",
];

export const appointmentStatusValues = [
  "SCHEDULED",
  "CONFIRMED",
  "CHECKED_IN",
  "COMPLETED",
  "NO_SHOW",
  "CANCELLED",
  "RESCHEDULED",
];

export const createAppointmentSchema = z.object({
  patientId: z.string().trim().min(1),
  startAt: z.string().datetime({ offset: true }),
  durationMinutes: z.number().int().min(5).max(240),
  type: z.enum(appointmentTypeValues),
  source: z.enum(["PHONE", "REFERRAL"]).default("PHONE"),
  notes: z.string().trim().max(5000).nullable().optional(),
}).strict();

export const updateAppointmentSchema = z.object({
  startAt: z.string().datetime({ offset: true }).optional(),
  durationMinutes: z.number().int().min(5).max(240).optional(),
  type: z.enum(appointmentTypeValues).optional(),
  notes: z.string().trim().max(5000).nullable().optional(),
  status: z.enum(["SCHEDULED", "CONFIRMED"]).optional(),
}).strict().refine((value) => Object.keys(value).length > 0, {
  message: "Modifiez au moins un champ.",
});

export async function findActiveAppointment(clinicId, appointmentId, db) {
  const appointment = await db.appointment.findFirst({
    where: { id: appointmentId, clinicId, deletedAt: null },
  });
  if (!appointment) throw new ApiError("Rendez-vous introuvable.", 404);
  return appointment;
}

export async function rejectOverlap(db, clinicId, startAt, endAt, excludeId) {
  const overlap = await db.appointment.findFirst({
    where: {
      clinicId,
      deletedAt: null,
      status: { notIn: ["CANCELLED", "NO_SHOW"] },
      ...(excludeId ? { id: { not: excludeId } } : {}),
      startAt: { lt: endAt },
      endAt: { gt: startAt },
    },
    select: { id: true },
  });
  if (overlap) {
    throw new ApiError(
      "Un rendez-vous existe déjà sur ce créneau.",
      409,
      { fieldErrors: { startAt: ["Ce créneau chevauche un autre rendez-vous."] } },
    );
  }
}
