CREATE TABLE `therapy_plans` (
    `id` VARCHAR(191) NOT NULL,
    `clinic_id` VARCHAR(191) NOT NULL,
    `patient_id` VARCHAR(191) NOT NULL,
    `assessment_id` VARCHAR(191) NULL,
    `title` VARCHAR(191) NOT NULL,
    `status` ENUM('DRAFT', 'ACTIVE', 'PAUSED', 'COMPLETED', 'CANCELLED') NOT NULL DEFAULT 'DRAFT',
    `start_date` DATETIME(3) NULL,
    `end_date` DATETIME(3) NULL,
    `summary` TEXT NULL,
    `created_by_id` VARCHAR(191) NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `deleted_at` DATETIME(3) NULL,
    `deleted_by_id` VARCHAR(191) NULL,
    INDEX `therapy_plans_clinic_id_patient_id_deleted_at_idx`(`clinic_id`, `patient_id`, `deleted_at`),
    INDEX `therapy_plans_assessment_id_idx`(`assessment_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `therapy_goals` (
    `id` VARCHAR(191) NOT NULL,
    `therapy_plan_id` VARCHAR(191) NOT NULL,
    `title` VARCHAR(191) NOT NULL,
    `description` TEXT NULL,
    `status` ENUM('NOT_STARTED', 'IN_PROGRESS', 'ACHIEVED', 'PARTIALLY_ACHIEVED', 'ABANDONED') NOT NULL DEFAULT 'NOT_STARTED',
    `target_date` DATETIME(3) NULL,
    `difficulty_id` VARCHAR(191) NULL,
    `skill_id` VARCHAR(191) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    INDEX `therapy_goals_therapy_plan_id_idx`(`therapy_plan_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `therapy_plan_revisions` (
    `id` VARCHAR(191) NOT NULL,
    `therapy_plan_id` VARCHAR(191) NOT NULL,
    `snapshot_json` JSON NOT NULL,
    `change_summary` TEXT NOT NULL,
    `created_by_id` VARCHAR(191) NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    INDEX `therapy_plan_revisions_therapy_plan_id_created_at_idx`(`therapy_plan_id`, `created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `therapy_plans` ADD CONSTRAINT `therapy_plans_clinic_id_fkey`
    FOREIGN KEY (`clinic_id`) REFERENCES `clinics`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `therapy_plans` ADD CONSTRAINT `therapy_plans_patient_id_fkey`
    FOREIGN KEY (`patient_id`) REFERENCES `patients`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `therapy_plans` ADD CONSTRAINT `therapy_plans_assessment_id_fkey`
    FOREIGN KEY (`assessment_id`) REFERENCES `assessments`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE `therapy_plans` ADD CONSTRAINT `therapy_plans_created_by_id_fkey`
    FOREIGN KEY (`created_by_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `therapy_plans` ADD CONSTRAINT `therapy_plans_deleted_by_id_fkey`
    FOREIGN KEY (`deleted_by_id`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE `therapy_goals` ADD CONSTRAINT `therapy_goals_therapy_plan_id_fkey`
    FOREIGN KEY (`therapy_plan_id`) REFERENCES `therapy_plans`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `therapy_goals` ADD CONSTRAINT `therapy_goals_difficulty_id_fkey`
    FOREIGN KEY (`difficulty_id`) REFERENCES `clinical_difficulties`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE `therapy_goals` ADD CONSTRAINT `therapy_goals_skill_id_fkey`
    FOREIGN KEY (`skill_id`) REFERENCES `clinical_skills`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE `therapy_plan_revisions` ADD CONSTRAINT `therapy_plan_revisions_therapy_plan_id_fkey`
    FOREIGN KEY (`therapy_plan_id`) REFERENCES `therapy_plans`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `therapy_plan_revisions` ADD CONSTRAINT `therapy_plan_revisions_created_by_id_fkey`
    FOREIGN KEY (`created_by_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

INSERT INTO `permissions` (`id`, `name`, `group`)
SELECT UUID(), 'therapy_plans.view', 'Therapy plans' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `permissions` WHERE `name` = 'therapy_plans.view');
INSERT INTO `permissions` (`id`, `name`, `group`)
SELECT UUID(), 'therapy_plans.create', 'Therapy plans' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `permissions` WHERE `name` = 'therapy_plans.create');
INSERT INTO `permissions` (`id`, `name`, `group`)
SELECT UUID(), 'therapy_plans.update', 'Therapy plans' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `permissions` WHERE `name` = 'therapy_plans.update');
INSERT INTO `permissions` (`id`, `name`, `group`)
SELECT UUID(), 'therapy_plans.delete', 'Therapy plans' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `permissions` WHERE `name` = 'therapy_plans.delete');
INSERT INTO `permissions` (`id`, `name`, `group`)
SELECT UUID(), 'therapy_goals.manage', 'Therapy plans' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `permissions` WHERE `name` = 'therapy_goals.manage');

INSERT INTO `role_permissions` (`role_id`, `permission_id`)
SELECT `roles`.`id`, `permissions`.`id`
FROM `roles`
JOIN `permissions` ON `permissions`.`name` IN (
    'therapy_plans.view',
    'therapy_plans.create',
    'therapy_plans.update',
    'therapy_plans.delete',
    'therapy_goals.manage'
)
WHERE `roles`.`name` = 'clinic_admin'
  AND `roles`.`is_system` = true
  AND `roles`.`clinic_id` IS NULL
  AND NOT EXISTS (
    SELECT 1
    FROM `role_permissions`
    WHERE `role_permissions`.`role_id` = `roles`.`id`
      AND `role_permissions`.`permission_id` = `permissions`.`id`
  );
