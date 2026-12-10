CREATE TABLE `guardians` (
    `id` VARCHAR(191) NOT NULL,
    `clinic_id` VARCHAR(191) NOT NULL,
    `first_name` VARCHAR(191) NOT NULL,
    `last_name` VARCHAR(191) NOT NULL,
    `relationship` VARCHAR(191) NULL,
    `phone_primary` VARCHAR(191) NOT NULL,
    `phone_secondary` VARCHAR(191) NULL,
    `email` VARCHAR(191) NULL,
    `address` VARCHAR(191) NULL,
    `notes` TEXT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `deleted_at` DATETIME(3) NULL,
    `deleted_by_id` VARCHAR(191) NULL,
    INDEX `guardians_clinic_id_idx`(`clinic_id`),
    INDEX `guardians_clinic_id_phone_primary_idx`(`clinic_id`, `phone_primary`),
    INDEX `guardians_clinic_id_last_name_first_name_idx`(`clinic_id`, `last_name`, `first_name`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `patients` (
    `id` VARCHAR(191) NOT NULL,
    `clinic_id` VARCHAR(191) NOT NULL,
    `guardian_id` VARCHAR(191) NOT NULL,
    `patient_code` VARCHAR(191) NOT NULL,
    `first_name` VARCHAR(191) NOT NULL,
    `last_name` VARCHAR(191) NOT NULL,
    `gender` ENUM('MALE', 'FEMALE', 'OTHER') NULL,
    `birth_date` DATETIME(3) NULL,
    `birth_date_approx` BOOLEAN NOT NULL DEFAULT false,
    `status` ENUM('ACTIVE', 'INACTIVE', 'ARCHIVED') NOT NULL DEFAULT 'ACTIVE',
    `notes` TEXT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `deleted_at` DATETIME(3) NULL,
    `deleted_by_id` VARCHAR(191) NULL,
    UNIQUE INDEX `patients_clinic_id_patient_code_key`(`clinic_id`, `patient_code`),
    INDEX `patients_clinic_id_idx`(`clinic_id`),
    INDEX `patients_clinic_id_guardian_id_idx`(`clinic_id`, `guardian_id`),
    INDEX `patients_clinic_id_status_idx`(`clinic_id`, `status`),
    INDEX `patients_clinic_id_last_name_first_name_idx`(`clinic_id`, `last_name`, `first_name`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `patient_medical_profiles` (
    `id` VARCHAR(191) NOT NULL,
    `patient_id` VARCHAR(191) NOT NULL,
    `medical_history` TEXT NULL,
    `surgical_history` TEXT NULL,
    `family_history` TEXT NULL,
    `development_history` TEXT NULL,
    `current_medications` TEXT NULL,
    `allergies` TEXT NULL,
    `referral_source` VARCHAR(191) NULL,
    `referring_doctor` VARCHAR(191) NULL,
    `free_text_notes` TEXT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    UNIQUE INDEX `patient_medical_profiles_patient_id_key`(`patient_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `patient_documents` (
    `id` VARCHAR(191) NOT NULL,
    `clinic_id` VARCHAR(191) NOT NULL,
    `patient_id` VARCHAR(191) NOT NULL,
    `uploaded_by_id` VARCHAR(191) NOT NULL,
    `kind` ENUM('MEDICAL_REPORT', 'SCHOOL_REPORT', 'AUDIOGRAM', 'IMAGING', 'CONSENT', 'OTHER') NOT NULL,
    `file_name` VARCHAR(191) NOT NULL,
    `mime_type` VARCHAR(191) NOT NULL,
    `storage_key` VARCHAR(191) NOT NULL,
    `size_bytes` INTEGER NOT NULL,
    `visible_to_guardian` BOOLEAN NOT NULL DEFAULT false,
    `notes` TEXT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `deleted_at` DATETIME(3) NULL,
    `deleted_by_id` VARCHAR(191) NULL,
    INDEX `patient_documents_clinic_id_idx`(`clinic_id`),
    INDEX `patient_documents_patient_id_idx`(`patient_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `guardians` ADD CONSTRAINT `guardians_clinic_id_fkey`
    FOREIGN KEY (`clinic_id`) REFERENCES `clinics`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `patients` ADD CONSTRAINT `patients_guardian_id_fkey`
    FOREIGN KEY (`guardian_id`) REFERENCES `guardians`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `patients` ADD CONSTRAINT `patients_clinic_id_fkey`
    FOREIGN KEY (`clinic_id`) REFERENCES `clinics`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `patient_medical_profiles` ADD CONSTRAINT `patient_medical_profiles_patient_id_fkey`
    FOREIGN KEY (`patient_id`) REFERENCES `patients`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `patient_documents` ADD CONSTRAINT `patient_documents_patient_id_fkey`
    FOREIGN KEY (`patient_id`) REFERENCES `patients`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `patient_documents` ADD CONSTRAINT `patient_documents_clinic_id_fkey`
    FOREIGN KEY (`clinic_id`) REFERENCES `clinics`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `patient_documents` ADD CONSTRAINT `patient_documents_uploaded_by_id_fkey`
    FOREIGN KEY (`uploaded_by_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

INSERT INTO `permissions` (`id`, `name`, `group`)
SELECT UUID(), 'patients.view', 'Patients' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `permissions` WHERE `name` = 'patients.view');
INSERT INTO `permissions` (`id`, `name`, `group`)
SELECT UUID(), 'patients.create', 'Patients' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `permissions` WHERE `name` = 'patients.create');
INSERT INTO `permissions` (`id`, `name`, `group`)
SELECT UUID(), 'patients.update', 'Patients' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `permissions` WHERE `name` = 'patients.update');
INSERT INTO `permissions` (`id`, `name`, `group`)
SELECT UUID(), 'patients.delete', 'Patients' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `permissions` WHERE `name` = 'patients.delete');
INSERT INTO `permissions` (`id`, `name`, `group`)
SELECT UUID(), 'patients.documents.view', 'Patients' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `permissions` WHERE `name` = 'patients.documents.view');
INSERT INTO `permissions` (`id`, `name`, `group`)
SELECT UUID(), 'patients.documents.upload', 'Patients' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `permissions` WHERE `name` = 'patients.documents.upload');
INSERT INTO `permissions` (`id`, `name`, `group`)
SELECT UUID(), 'patients.documents.delete', 'Patients' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `permissions` WHERE `name` = 'patients.documents.delete');

INSERT INTO `role_permissions` (`role_id`, `permission_id`)
SELECT `roles`.`id`, `permissions`.`id`
FROM `roles`
JOIN `permissions` ON `permissions`.`name` IN (
    'patients.view',
    'patients.create',
    'patients.update',
    'patients.delete',
    'patients.documents.view',
    'patients.documents.upload',
    'patients.documents.delete'
)
WHERE `roles`.`name` = 'clinic_admin'
  AND `roles`.`is_system` = true
  AND NOT EXISTS (
    SELECT 1
    FROM `role_permissions`
    WHERE `role_permissions`.`role_id` = `roles`.`id`
      AND `role_permissions`.`permission_id` = `permissions`.`id`
  );
