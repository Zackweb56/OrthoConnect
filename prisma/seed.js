import "dotenv/config";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "../src/lib/db/prisma.js";
import { seedClinicalReferences } from "../src/lib/clinical-references.js";

const ownerSchema = z.object({
  name: z.string().trim().min(1),
  email: z.string().trim().email(),
  password: z
    .string()
    .min(12)
    .refine((password) => Buffer.byteLength(password, "utf8") <= 72, {
      message: "Password must not exceed bcrypt's 72-byte limit.",
    }),
});

async function seedPlatformOwner() {
  const owner = ownerSchema.parse({
    name: process.env.PLATFORM_OWNER_NAME,
    email: process.env.PLATFORM_OWNER_EMAIL,
    password: process.env.PLATFORM_OWNER_PASSWORD,
  });
  const email = owner.email.toLowerCase();
  const existing = await prisma.user.findUnique({ where: { email } });

  if (existing) {
    if (!existing.isPlatformOwner) {
      await prisma.user.update({
        where: { id: existing.id },
        data: { isPlatformOwner: true },
      });
    }
    console.info(`Platform Owner is ready for ${email}.`);
    return;
  }

  await prisma.user.create({
    data: {
      name: owner.name,
      email,
      password: await bcrypt.hash(owner.password, 12),
      isPlatformOwner: true,
      emailVerifiedAt: new Date(),
    },
  });
  console.info(`Created Platform Owner ${email}.`);
}

const permissions = [
  { name: "users.view", group: "Users" },
  { name: "users.create", group: "Users" },
  { name: "users.update", group: "Users" },
  { name: "users.delete", group: "Users" },
  { name: "roles.view", group: "Roles" },
  { name: "roles.manage", group: "Roles" },
  { name: "clinic.view", group: "Clinic" },
  { name: "clinic.update", group: "Clinic" },
  { name: "patients.view", group: "Patients" },
  { name: "patients.create", group: "Patients" },
  { name: "patients.update", group: "Patients" },
  { name: "patients.delete", group: "Patients" },
  { name: "patients.documents.view", group: "Patients" },
  { name: "patients.documents.upload", group: "Patients" },
  { name: "patients.documents.delete", group: "Patients" },
  { name: "appointments.view", group: "Appointments" },
  { name: "appointments.create", group: "Appointments" },
  { name: "appointments.update", group: "Appointments" },
  { name: "appointments.cancel", group: "Appointments" },
  { name: "appointments.check_in", group: "Appointments" },
  { name: "appointments.mark_no_show", group: "Appointments" },
  { name: "sessions.view", group: "Sessions" },
  { name: "sessions.create", group: "Sessions" },
  { name: "sessions.update", group: "Sessions" },
  { name: "sessions.complete", group: "Sessions" },
  { name: "session_notes.view", group: "Session notes" },
  { name: "session_notes.create", group: "Session notes" },
  { name: "session_notes.update", group: "Session notes" },
  { name: "session_notes.delete", group: "Session notes" },
  { name: "waiting_list.view", group: "Waiting list" },
  { name: "waiting_list.create", group: "Waiting list" },
  { name: "waiting_list.call", group: "Waiting list" },
  { name: "waiting_list.cancel", group: "Waiting list" },
  { name: "assessments.view", group: "Assessments" },
  { name: "assessments.create", group: "Assessments" },
  { name: "assessments.update", group: "Assessments" },
  { name: "assessments.delete", group: "Assessments" },
  { name: "assessments.finalize", group: "Assessments" },
  { name: "clinical_references.view", group: "Clinical references" },
  { name: "clinical_references.manage", group: "Clinical references" },
  { name: "clinical_documents.view", group: "Clinical documents" },
  { name: "clinical_documents.create", group: "Clinical documents" },
  { name: "clinical_documents.finalize", group: "Clinical documents" },
  { name: "therapy_plans.view", group: "Therapy plans" },
  { name: "therapy_plans.create", group: "Therapy plans" },
  { name: "therapy_plans.update", group: "Therapy plans" },
  { name: "therapy_plans.delete", group: "Therapy plans" },
  { name: "therapy_goals.manage", group: "Therapy plans" },
  { name: "packages.view", group: "Packages" },
  { name: "packages.create", group: "Packages" },
  { name: "packages.update", group: "Packages" },
  { name: "packages.delete", group: "Packages" },
  { name: "patient_packages.view", group: "Patient packages" },
  { name: "patient_packages.create", group: "Patient packages" },
  { name: "patient_packages.update", group: "Patient packages" },
  { name: "patient_packages.delete", group: "Patient packages" },
  { name: "patient_packages.consume", group: "Patient packages" },
  { name: "payments.view", group: "Payments" },
  { name: "payments.create", group: "Payments" },
  { name: "payments.delete", group: "Payments" },
  { name: "activities.view", group: "Activities" },
  { name: "activities.assign", group: "Activities" },
  { name: "activity_attempts.view", group: "Activities" },
  { name: "activity_attempts.create", group: "Activities" },
];

async function seedClinicRolesAndPermissions() {
  const permissionsByName = new Map();
  for (const permission of permissions) {
    const savedPermission = await prisma.permission.upsert({
      where: { name: permission.name },
      update: { group: permission.group },
      create: permission,
    });
    permissionsByName.set(permission.name, savedPermission);
  }

  const roles = [
    { name: "clinic_admin", permissions: permissions.map(({ name }) => name) },
  ];

  for (const roleDefinition of roles) {
    let role = await prisma.role.findFirst({
      where: {
        name: roleDefinition.name,
        isSystem: true,
        clinicId: null,
      },
    });
    if (!role) {
      role = await prisma.role.create({
        data: {
          name: roleDefinition.name,
          isSystem: true,
          clinicId: null,
        },
      });
    }

    await prisma.rolePermission.deleteMany({ where: { roleId: role.id } });
    if (roleDefinition.permissions.length) {
      await prisma.rolePermission.createMany({
        data: roleDefinition.permissions.map((permissionName) => ({
          roleId: role.id,
          permissionId: permissionsByName.get(permissionName).id,
        })),
      });
    }
  }

  const clinicAdminRoles = await prisma.role.findMany({
    where: { name: "clinic_admin", isSystem: true },
    select: { id: true },
  });
  const patientPermissionIds = permissions
    .filter(({ name }) => name.startsWith("patients."))
    .map(({ name }) => permissionsByName.get(name).id);
  if (clinicAdminRoles.length && patientPermissionIds.length) {
    await prisma.rolePermission.createMany({
      data: clinicAdminRoles.flatMap(({ id: roleId }) =>
        patientPermissionIds.map((permissionId) => ({ roleId, permissionId })),
      ),
      skipDuplicates: true,
    });
  }

  console.info("Clinic roles and permissions are ready.");
}

Promise.all([seedPlatformOwner(), seedClinicRolesAndPermissions()])
  .then(async () => {
    await seedClinicalReferences(prisma);
  })
  .catch((error) => {
    console.error("Database seed failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
