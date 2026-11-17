import { z } from "zod";
import { ApiError } from "@/lib/owner-api";

const optionalText = (max = 191) =>
  z
    .string()
    .trim()
    .max(max)
    .nullable()
    .optional()
    .transform((value) => (value === "" ? null : value));

const dateInput = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Saisissez une date valide.")
  .refine((value) => {
    const date = new Date(`${value}T00:00:00.000Z`);
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
  }, "Saisissez une date valide.")
  .transform((value) => new Date(`${value}T00:00:00.000Z`));

const birthDateSchema = z
  .union([dateInput, z.null()])
  .optional()
  .refine(
    (value) => value == null || value <= new Date(),
    "La date de naissance ne peut pas être dans le futur.",
  );

export const patientStatusValues = ["ACTIVE", "INACTIVE", "ARCHIVED"];
export const genderValues = ["MALE", "FEMALE", "OTHER"];
export const documentKindValues = [
  "MEDICAL_REPORT",
  "SCHOOL_REPORT",
  "AUDIOGRAM",
  "IMAGING",
  "CONSENT",
  "OTHER",
];

const guardianSchema = z
  .object({
    firstName: z.string().trim().min(1).max(191),
    lastName: z.string().trim().min(1).max(191),
    relationship: optionalText(100),
    phonePrimary: z.string().trim().min(1).max(50),
    phoneSecondary: optionalText(50),
    email: z.union([z.string().trim().email().max(191), z.literal("")]).optional(),
    address: optionalText(191),
    notes: optionalText(5000),
  })
  .strict()
  .transform((guardian) => ({
    ...guardian,
    email: guardian.email || null,
  }));

export const createPatientSchema = z
  .object({
    existingGuardianId: z.string().trim().min(1).nullable().optional(),
    guardian: guardianSchema.optional(),
    firstName: z.string().trim().min(1).max(191),
    lastName: z.string().trim().min(1).max(191),
    gender: z.enum(genderValues).nullable().optional(),
    birthDate: birthDateSchema,
    birthDateApprox: z.boolean().default(false),
    notes: optionalText(5000),
  })
  .strict()
  .superRefine((input, context) => {
    if (!input.existingGuardianId && !input.guardian) {
      context.addIssue({
        code: "custom",
        path: ["guardian"],
        message: "Les informations du tuteur sont obligatoires.",
      });
    }
  });

export const updatePatientSchema = z
  .object({
    firstName: z.string().trim().min(1).max(191).optional(),
    lastName: z.string().trim().min(1).max(191).optional(),
    gender: z.enum(genderValues).nullable().optional(),
    birthDate: birthDateSchema,
    birthDateApprox: z.boolean().optional(),
    status: z.enum(patientStatusValues).optional(),
    notes: optionalText(5000),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: "Modifiez au moins un champ.",
  });

export const updateGuardianSchema = z
  .object({
    firstName: z.string().trim().min(1).max(191).optional(),
    lastName: z.string().trim().min(1).max(191).optional(),
    relationship: optionalText(100),
    phonePrimary: z.string().trim().min(1).max(50).optional(),
    phoneSecondary: optionalText(50),
    email: z.union([z.string().trim().email().max(191), z.literal("")]).optional(),
    address: optionalText(191),
    notes: optionalText(5000),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: "Modifiez au moins un champ.",
  })
  .transform((guardian) => ({
    ...guardian,
    ...(guardian.email !== undefined ? { email: guardian.email || null } : {}),
  }));

export const medicalProfileSchema = z
  .object({
    medicalHistory: optionalText(10000),
    surgicalHistory: optionalText(10000),
    familyHistory: optionalText(10000),
    developmentHistory: optionalText(10000),
    currentMedications: optionalText(10000),
    allergies: optionalText(10000),
    referralSource: optionalText(191),
    referringDoctor: optionalText(191),
    freeTextNotes: optionalText(10000),
  })
  .strict();

export const updateDocumentSchema = z
  .object({
    notes: optionalText(5000),
    visibleToGuardian: z.boolean().optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: "Modifiez au moins un champ.",
  });

export async function findActivePatient(clinicId, patientId, db) {
  const patient = await db.patient.findFirst({
    where: { id: patientId, clinicId, deletedAt: null },
    select: { id: true, guardianId: true },
  });
  if (!patient) throw new ApiError("Patient introuvable.", 404);
  return patient;
}

export async function nextPatientCode(clinicId, db) {
  const patients = await db.patient.findMany({
    where: { clinicId, patientCode: { startsWith: "PAT-" } },
    select: { patientCode: true },
  });
  const highest = patients.reduce((max, { patientCode }) => {
    const suffix = /^PAT-(\d+)$/.exec(patientCode)?.[1];
    return suffix ? Math.max(max, Number(suffix)) : max;
  }, 0);
  return `PAT-${String(highest + 1).padStart(4, "0")}`;
}

export function parsePatientListQuery(searchParams) {
  const parsed = z
    .object({
      page: z.coerce.number().int().min(1).default(1),
      pageSize: z.coerce.number().int().min(1).max(100).default(10),
      search: z.string().trim().max(255).default(""),
      status: z.enum(["all", ...patientStatusValues]).default("all"),
    })
    .parse({
      page: searchParams.get("page") ?? undefined,
      pageSize: searchParams.get("pageSize") ?? undefined,
      search: searchParams.get("search") ?? undefined,
      status: searchParams.get("status") ?? undefined,
    });

  return parsed;
}

export function patientSearchWhere(search) {
  const terms = search.split(/\s+/).filter(Boolean);
  if (!terms.length) return {};
  return {
    AND: terms.map((term) => ({
      OR: [
        { firstName: { contains: term } },
        { lastName: { contains: term } },
        {
          guardian: {
            is: {
              OR: [
                { firstName: { contains: term } },
                { lastName: { contains: term } },
                { phonePrimary: { contains: term } },
                { phoneSecondary: { contains: term } },
              ],
            },
          },
        },
      ],
    })),
  };
}
