CREATE TABLE `appointments` (
    `id` VARCHAR(191) NOT NULL,
    `clinic_id` VARCHAR(191) NOT NULL,
    `patient_id` VARCHAR(191) NOT NULL,
    `start_at` DATETIME(3) NOT NULL,
    `end_at` DATETIME(3) NOT NULL,
    `duration_minutes` INTEGER NOT NULL,
    `status` ENUM('SCHEDULED', 'CONFIRMED', 'CHECKED_IN', 'COMPLETED', 'NO_SHOW', 'CANCELLED', 'RESCHEDULED') NOT NULL DEFAULT 'SCHEDULED',
    `type` ENUM('INITIAL_CONSULTATION', 'ASSESSMENT_SESSION', 'THERAPY_SESSION', 'FOLLOW_UP', 'OTHER') NOT NULL,
    `source` ENUM('PHONE', 'WALK_IN', 'PORTAL', 'REFERRAL', 'OTHER') NOT NULL DEFAULT 'PHONE',
    `notes` TEXT NULL,
    `cancellation_reason` TEXT NULL,
    `cancelled_by_id` VARCHAR(191) NULL,
    `reminder_sent_at` DATETIME(3) NULL,
    `created_by_id` VARCHAR(191) NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `deleted_at` DATETIME(3) NULL,
    `deleted_by_id` VARCHAR(191) NULL,
    INDEX `appointments_clinic_id_start_at_idx`(`clinic_id`, `start_at`),
    INDEX `appointments_clinic_id_status_idx`(`clinic_id`, `status`),
    INDEX `appointments_patient_id_idx`(`patient_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `sessions` (
    `id` VARCHAR(191) NOT NULL,
    `clinic_id` VARCHAR(191) NOT NULL,
    `patient_id` VARCHAR(191) NOT NULL,
    `appointment_id` VARCHAR(191) NULL,
    `started_at` DATETIME(3) NOT NULL,
    `ended_at` DATETIME(3) NULL,
    `duration_minutes` INTEGER NULL,
    `kind` ENUM('ASSESSMENT', 'THERAPY', 'CONSULTATION', 'OTHER') NOT NULL,
    `status` ENUM('IN_PROGRESS', 'COMPLETED', 'INTERRUPTED') NOT NULL DEFAULT 'IN_PROGRESS',
    `billable` BOOLEAN NOT NULL DEFAULT true,
    `notes` TEXT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `deleted_at` DATETIME(3) NULL,
    `deleted_by_id` VARCHAR(191) NULL,
    INDEX `sessions_clinic_id_started_at_idx`(`clinic_id`, `started_at`),
    INDEX `sessions_patient_id_idx`(`patient_id`),
    INDEX `sessions_appointment_id_idx`(`appointment_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `session_notes` (
    `id` VARCHAR(191) NOT NULL,
    `session_id` VARCHAR(191) NOT NULL,
    `author_id` VARCHAR(191) NOT NULL,
    `content` TEXT NOT NULL,
    `visible_to_guardian` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `deleted_at` DATETIME(3) NULL,
    `deleted_by_id` VARCHAR(191) NULL,
    INDEX `session_notes_session_id_idx`(`session_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `appointments` ADD CONSTRAINT `appointments_patient_id_fkey` FOREIGN KEY (`patient_id`) REFERENCES `patients`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `appointments` ADD CONSTRAINT `appointments_clinic_id_fkey` FOREIGN KEY (`clinic_id`) REFERENCES `clinics`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `appointments` ADD CONSTRAINT `appointments_cancelled_by_id_fkey` FOREIGN KEY (`cancelled_by_id`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE `appointments` ADD CONSTRAINT `appointments_created_by_id_fkey` FOREIGN KEY (`created_by_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `sessions` ADD CONSTRAINT `sessions_patient_id_fkey` FOREIGN KEY (`patient_id`) REFERENCES `patients`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `sessions` ADD CONSTRAINT `sessions_appointment_id_fkey` FOREIGN KEY (`appointment_id`) REFERENCES `appointments`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE `sessions` ADD CONSTRAINT `sessions_clinic_id_fkey` FOREIGN KEY (`clinic_id`) REFERENCES `clinics`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `session_notes` ADD CONSTRAINT `session_notes_session_id_fkey` FOREIGN KEY (`session_id`) REFERENCES `sessions`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `session_notes` ADD CONSTRAINT `session_notes_author_id_fkey` FOREIGN KEY (`author_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

INSERT INTO `permissions` (`id`, `name`, `group`)
SELECT UUID(), 'appointments.view', 'Appointments' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `permissions` WHERE `name` = 'appointments.view');
INSERT INTO `permissions` (`id`, `name`, `group`)
SELECT UUID(), 'appointments.create', 'Appointments' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `permissions` WHERE `name` = 'appointments.create');
INSERT INTO `permissions` (`id`, `name`, `group`)
SELECT UUID(), 'appointments.update', 'Appointments' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `permissions` WHERE `name` = 'appointments.update');
INSERT INTO `permissions` (`id`, `name`, `group`)
SELECT UUID(), 'appointments.cancel', 'Appointments' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `permissions` WHERE `name` = 'appointments.cancel');
INSERT INTO `permissions` (`id`, `name`, `group`)
SELECT UUID(), 'appointments.check_in', 'Appointments' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `permissions` WHERE `name` = 'appointments.check_in');
INSERT INTO `permissions` (`id`, `name`, `group`)
SELECT UUID(), 'appointments.mark_no_show', 'Appointments' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `permissions` WHERE `name` = 'appointments.mark_no_show');
INSERT INTO `permissions` (`id`, `name`, `group`)
SELECT UUID(), 'sessions.view', 'Sessions' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `permissions` WHERE `name` = 'sessions.view');
INSERT INTO `permissions` (`id`, `name`, `group`)
SELECT UUID(), 'sessions.create', 'Sessions' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `permissions` WHERE `name` = 'sessions.create');
INSERT INTO `permissions` (`id`, `name`, `group`)
SELECT UUID(), 'sessions.update', 'Sessions' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `permissions` WHERE `name` = 'sessions.update');
INSERT INTO `permissions` (`id`, `name`, `group`)
SELECT UUID(), 'sessions.complete', 'Sessions' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `permissions` WHERE `name` = 'sessions.complete');
INSERT INTO `permissions` (`id`, `name`, `group`)
SELECT UUID(), 'session_notes.view', 'Session notes' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `permissions` WHERE `name` = 'session_notes.view');
INSERT INTO `permissions` (`id`, `name`, `group`)
SELECT UUID(), 'session_notes.create', 'Session notes' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `permissions` WHERE `name` = 'session_notes.create');
INSERT INTO `permissions` (`id`, `name`, `group`)
SELECT UUID(), 'session_notes.update', 'Session notes' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `permissions` WHERE `name` = 'session_notes.update');
INSERT INTO `permissions` (`id`, `name`, `group`)
SELECT UUID(), 'session_notes.delete', 'Session notes' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `permissions` WHERE `name` = 'session_notes.delete');

INSERT INTO `role_permissions` (`role_id`, `permission_id`)
SELECT `roles`.`id`, `permissions`.`id`
FROM `roles`
JOIN `permissions` ON `permissions`.`name` IN (
    'appointments.view', 'appointments.create', 'appointments.update', 'appointments.cancel',
    'appointments.check_in', 'appointments.mark_no_show', 'sessions.view', 'sessions.create',
    'sessions.update', 'sessions.complete', 'session_notes.view', 'session_notes.create',
    'session_notes.update', 'session_notes.delete'
)
WHERE `roles`.`name` = 'clinic_admin'
  AND `roles`.`is_system` = true
  AND NOT EXISTS (
    SELECT 1 FROM `role_permissions`
    WHERE `role_permissions`.`role_id` = `roles`.`id`
      AND `role_permissions`.`permission_id` = `permissions`.`id`
  );
