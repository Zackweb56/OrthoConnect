CREATE TABLE `activity_assignments` (
    `id` VARCHAR(191) NOT NULL,
    `clinic_id` VARCHAR(191) NOT NULL,
    `patient_id` VARCHAR(191) NOT NULL,
    `therapy_goal_id` VARCHAR(191) NULL,
    `activity_key` VARCHAR(191) NOT NULL,
    `assigned_by_id` VARCHAR(191) NOT NULL,
    `repetitions` INTEGER NULL,
    `specific_notes` TEXT NULL,
    `status` ENUM('ASSIGNED', 'COMPLETED', 'CANCELLED', 'EXPIRED') NOT NULL DEFAULT 'ASSIGNED',
    `due_date` DATETIME(3) NULL,
    `assigned_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `deleted_at` DATETIME(3) NULL,
    `deleted_by_id` VARCHAR(191) NULL,
    INDEX `activity_assignments_clinic_id_patient_id_status_deleted_at_idx`(`clinic_id`, `patient_id`, `status`, `deleted_at`),
    INDEX `activity_assignments_therapy_goal_id_deleted_at_idx`(`therapy_goal_id`, `deleted_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `activity_attempts` (
    `id` VARCHAR(191) NOT NULL,
    `assignment_id` VARCHAR(191) NOT NULL,
    `recorded_by_id` VARCHAR(191) NOT NULL,
    `status` ENUM('SUCCESS', 'PARTIAL_SUCCESS', 'FAILED') NOT NULL,
    `notes` TEXT NULL,
    `completed_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    INDEX `activity_attempts_assignment_id_completed_at_idx`(`assignment_id`, `completed_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `activity_assignments` ADD CONSTRAINT `activity_assignments_clinic_id_fkey` FOREIGN KEY (`clinic_id`) REFERENCES `clinics`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `activity_assignments` ADD CONSTRAINT `activity_assignments_patient_id_fkey` FOREIGN KEY (`patient_id`) REFERENCES `patients`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `activity_assignments` ADD CONSTRAINT `activity_assignments_therapy_goal_id_fkey` FOREIGN KEY (`therapy_goal_id`) REFERENCES `therapy_goals`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE `activity_assignments` ADD CONSTRAINT `activity_assignments_assigned_by_id_fkey` FOREIGN KEY (`assigned_by_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `activity_attempts` ADD CONSTRAINT `activity_attempts_assignment_id_fkey` FOREIGN KEY (`assignment_id`) REFERENCES `activity_assignments`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `activity_attempts` ADD CONSTRAINT `activity_attempts_recorded_by_id_fkey` FOREIGN KEY (`recorded_by_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

INSERT INTO `permissions` (`id`, `name`, `group`)
SELECT UUID(), 'activities.view', 'Activities' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `permissions` WHERE `name` = 'activities.view');
INSERT INTO `permissions` (`id`, `name`, `group`)
SELECT UUID(), 'activities.assign', 'Activities' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `permissions` WHERE `name` = 'activities.assign');
INSERT INTO `permissions` (`id`, `name`, `group`)
SELECT UUID(), 'activity_attempts.view', 'Activities' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `permissions` WHERE `name` = 'activity_attempts.view');
INSERT INTO `permissions` (`id`, `name`, `group`)
SELECT UUID(), 'activity_attempts.create', 'Activities' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `permissions` WHERE `name` = 'activity_attempts.create');

INSERT INTO `role_permissions` (`role_id`, `permission_id`)
SELECT `roles`.`id`, `permissions`.`id`
FROM `roles`
JOIN `permissions` ON `permissions`.`name` IN (
  'activities.view', 'activities.assign', 'activity_attempts.view', 'activity_attempts.create'
)
WHERE `roles`.`name` = 'clinic_admin'
  AND `roles`.`is_system` = true
  AND `roles`.`clinic_id` IS NULL
  AND NOT EXISTS (
    SELECT 1 FROM `role_permissions`
    WHERE `role_permissions`.`role_id` = `roles`.`id`
      AND `role_permissions`.`permission_id` = `permissions`.`id`
  );
