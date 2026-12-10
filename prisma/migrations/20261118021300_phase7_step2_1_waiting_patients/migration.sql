CREATE TABLE `waiting_patients` (
    `id` VARCHAR(191) NOT NULL,
    `clinic_id` VARCHAR(191) NOT NULL,
    `patient_id` VARCHAR(191) NOT NULL,
    `arrived_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `status` ENUM('WAITING', 'CALLED', 'DONE', 'CANCELLED') NOT NULL DEFAULT 'WAITING',
    `notes` TEXT NULL,
    `called_at` DATETIME(3) NULL,
    `session_id` VARCHAR(191) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `deleted_at` DATETIME(3) NULL,
    `deleted_by_id` VARCHAR(191) NULL,
    UNIQUE INDEX `waiting_patients_session_id_key`(`session_id`),
    INDEX `waiting_patients_clinic_id_status_arrived_at_idx`(`clinic_id`, `status`, `arrived_at`),
    INDEX `waiting_patients_patient_id_idx`(`patient_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `waiting_patients` ADD CONSTRAINT `waiting_patients_patient_id_fkey`
    FOREIGN KEY (`patient_id`) REFERENCES `patients`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `waiting_patients` ADD CONSTRAINT `waiting_patients_clinic_id_fkey`
    FOREIGN KEY (`clinic_id`) REFERENCES `clinics`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `waiting_patients` ADD CONSTRAINT `waiting_patients_session_id_fkey`
    FOREIGN KEY (`session_id`) REFERENCES `sessions`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

INSERT INTO `permissions` (`id`, `name`, `group`)
SELECT UUID(), 'waiting_list.view', 'Waiting list' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `permissions` WHERE `name` = 'waiting_list.view');
INSERT INTO `permissions` (`id`, `name`, `group`)
SELECT UUID(), 'waiting_list.create', 'Waiting list' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `permissions` WHERE `name` = 'waiting_list.create');
INSERT INTO `permissions` (`id`, `name`, `group`)
SELECT UUID(), 'waiting_list.call', 'Waiting list' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `permissions` WHERE `name` = 'waiting_list.call');
INSERT INTO `permissions` (`id`, `name`, `group`)
SELECT UUID(), 'waiting_list.cancel', 'Waiting list' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `permissions` WHERE `name` = 'waiting_list.cancel');

INSERT INTO `role_permissions` (`role_id`, `permission_id`)
SELECT `roles`.`id`, `permissions`.`id`
FROM `roles`
JOIN `permissions` ON `permissions`.`name` IN (
    'waiting_list.view', 'waiting_list.create', 'waiting_list.call', 'waiting_list.cancel'
)
WHERE `roles`.`name` = 'clinic_admin'
  AND `roles`.`is_system` = true
  AND NOT EXISTS (
    SELECT 1 FROM `role_permissions`
    WHERE `role_permissions`.`role_id` = `roles`.`id`
      AND `role_permissions`.`permission_id` = `permissions`.`id`
  );
