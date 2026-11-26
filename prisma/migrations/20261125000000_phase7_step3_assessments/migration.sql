CREATE TABLE `clinical_domains` (
    `id` VARCHAR(191) NOT NULL,
    `clinic_id` VARCHAR(191) NOT NULL,
    `code` VARCHAR(191) NOT NULL,
    `label` VARCHAR(191) NOT NULL,
    `order` INTEGER NOT NULL DEFAULT 0,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_system` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    UNIQUE INDEX `clinical_domains_clinic_id_code_key`(`clinic_id`, `code`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `clinical_difficulties` (
    `id` VARCHAR(191) NOT NULL,
    `clinic_id` VARCHAR(191) NOT NULL,
    `domain_id` VARCHAR(191) NULL,
    `code` VARCHAR(191) NOT NULL,
    `label` VARCHAR(191) NOT NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_system` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    UNIQUE INDEX `clinical_difficulties_clinic_id_code_key`(`clinic_id`, `code`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `clinical_skills` (
    `id` VARCHAR(191) NOT NULL,
    `clinic_id` VARCHAR(191) NOT NULL,
    `domain_id` VARCHAR(191) NULL,
    `code` VARCHAR(191) NOT NULL,
    `label` VARCHAR(191) NOT NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_system` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    UNIQUE INDEX `clinical_skills_clinic_id_code_key`(`clinic_id`, `code`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `assessments` (
    `id` VARCHAR(191) NOT NULL,
    `clinic_id` VARCHAR(191) NOT NULL,
    `patient_id` VARCHAR(191) NOT NULL,
    `title` VARCHAR(191) NULL,
    `motif` VARCHAR(191) NULL,
    `status` ENUM('DRAFT','IN_PROGRESS','AWAITING_INFORMATION','ANALYSIS','FINALIZED','CANCELLED') NOT NULL DEFAULT 'DRAFT',
    `started_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `finalized_at` DATETIME(3) NULL,
    `cancelled_at` DATETIME(3) NULL,
    `cancel_reason` VARCHAR(191) NULL,
    `created_by_id` VARCHAR(191) NOT NULL,
    `updated_by_id` VARCHAR(191) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `deleted_at` DATETIME(3) NULL,
    `deleted_by_id` VARCHAR(191) NULL,
    INDEX `assessments_clinic_id_patient_id_idx`(`clinic_id`, `patient_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `assessment_sessions` (
    `id` VARCHAR(191) NOT NULL,
    `assessment_id` VARCHAR(191) NOT NULL,
    `session_id` VARCHAR(191) NOT NULL,
    `role` ENUM('INITIAL_INTERVIEW','TESTING','OBSERVATION','FOLLOW_UP','OTHER') NOT NULL DEFAULT 'TESTING',
    `order` INTEGER NOT NULL DEFAULT 0,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    UNIQUE INDEX `assessment_sessions_session_id_key`(`session_id`),
    UNIQUE INDEX `assessment_sessions_assessment_id_session_id_key`(`assessment_id`, `session_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `assessment_sections` (
    `id` VARCHAR(191) NOT NULL,
    `assessment_id` VARCHAR(191) NOT NULL,
    `title` VARCHAR(191) NOT NULL,
    `content` TEXT NOT NULL,
    `order` INTEGER NOT NULL DEFAULT 0,
    `type` ENUM('TEXT','TABLE','TESTS','FINDINGS','CONCLUSION') NOT NULL DEFAULT 'TEXT',
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `assessment_tests` (
    `id` VARCHAR(191) NOT NULL,
    `assessment_id` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `administered_at` DATETIME(3) NULL,
    `score` VARCHAR(191) NULL,
    `score_unit` VARCHAR(191) NULL,
    `raw_result` TEXT NULL,
    `interpretation` TEXT NULL,
    `notes` TEXT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `assessment_findings` (
    `id` VARCHAR(191) NOT NULL,
    `assessment_id` VARCHAR(191) NOT NULL,
    `section_id` VARCHAR(191) NULL,
    `findingType` ENUM('DIFFICULTY','STRENGTH','OBSERVATION') NOT NULL DEFAULT 'DIFFICULTY',
    `domain_id` VARCHAR(191) NULL,
    `difficulty_id` VARCHAR(191) NULL,
    `skill_id` VARCHAR(191) NULL,
    `free_text` TEXT NOT NULL,
    `clinicalStatus` ENUM('HYPOTHESIS','CONFIRMED','RULED_OUT','UNDETERMINED') NOT NULL DEFAULT 'HYPOTHESIS',
    `severity` ENUM('MILD','MODERATE','SEVERE','UNSPECIFIED') NULL,
    `recorded_by_id` VARCHAR(191) NOT NULL,
    `recorded_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `assessment_diagnoses` (
    `id` VARCHAR(191) NOT NULL,
    `assessment_id` VARCHAR(191) NOT NULL,
    `diagnosis_code` VARCHAR(191) NULL,
    `diagnosis_label` VARCHAR(191) NOT NULL,
    `clinical_status` ENUM('HYPOTHESIS','CONFIRMED','RULED_OUT','UNDETERMINED') NOT NULL DEFAULT 'HYPOTHESIS',
    `rationale` TEXT NULL,
    `requires_referral` BOOLEAN NOT NULL DEFAULT false,
    `referral_to` VARCHAR(191) NULL,
    `recorded_by_id` VARCHAR(191) NOT NULL,
    `recorded_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `clinical_documents` (
    `id` VARCHAR(191) NOT NULL,
    `clinic_id` VARCHAR(191) NOT NULL,
    `patient_id` VARCHAR(191) NOT NULL,
    `assessment_id` VARCHAR(191) NULL,
    `kind` ENUM('ASSESSMENT_REPORT','PROGRESS_REPORT','REFERRAL_LETTER','SCHOOL_NOTE','PRESCRIPTION','OTHER') NOT NULL DEFAULT 'ASSESSMENT_REPORT',
    `title` VARCHAR(191) NOT NULL,
    `status` ENUM('DRAFT','FINALIZED','AMENDED','SUPERSEDED') NOT NULL DEFAULT 'DRAFT',
    `current_version_id` VARCHAR(191) NULL,
    `visible_to_guardian` BOOLEAN NOT NULL DEFAULT false,
    `finalized_by_id` VARCHAR(191) NULL,
    `finalized_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `deleted_at` DATETIME(3) NULL,
    `deleted_by_id` VARCHAR(191) NULL,
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `clinical_document_versions` (
    `id` VARCHAR(191) NOT NULL,
    `document_id` VARCHAR(191) NOT NULL,
    `version_number` INTEGER NOT NULL,
    `content_json` JSON NOT NULL,
    `rendered_pdf_key` VARCHAR(191) NULL,
    `created_by_id` VARCHAR(191) NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    UNIQUE INDEX `clinical_document_versions_document_id_version_number_key`(`document_id`, `version_number`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `therapy_goals` (
    `id` VARCHAR(191) NOT NULL,
    `difficulty_id` VARCHAR(191) NULL,
    `skill_id` VARCHAR(191) NULL,
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `clinical_domains` ADD CONSTRAINT `clinical_domains_clinic_id_fkey` FOREIGN KEY (`clinic_id`) REFERENCES `clinics`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `clinical_difficulties` ADD CONSTRAINT `clinical_difficulties_clinic_id_fkey` FOREIGN KEY (`clinic_id`) REFERENCES `clinics`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `clinical_difficulties` ADD CONSTRAINT `clinical_difficulties_domain_id_fkey` FOREIGN KEY (`domain_id`) REFERENCES `clinical_domains`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE `clinical_skills` ADD CONSTRAINT `clinical_skills_clinic_id_fkey` FOREIGN KEY (`clinic_id`) REFERENCES `clinics`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `clinical_skills` ADD CONSTRAINT `clinical_skills_domain_id_fkey` FOREIGN KEY (`domain_id`) REFERENCES `clinical_domains`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE `assessments` ADD CONSTRAINT `assessments_clinic_id_fkey` FOREIGN KEY (`clinic_id`) REFERENCES `clinics`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `assessments` ADD CONSTRAINT `assessments_patient_id_fkey` FOREIGN KEY (`patient_id`) REFERENCES `patients`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `assessments` ADD CONSTRAINT `assessments_created_by_id_fkey` FOREIGN KEY (`created_by_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `assessments` ADD CONSTRAINT `assessments_updated_by_id_fkey` FOREIGN KEY (`updated_by_id`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE `assessment_sessions` ADD CONSTRAINT `assessment_sessions_assessment_id_fkey` FOREIGN KEY (`assessment_id`) REFERENCES `assessments`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `assessment_sessions` ADD CONSTRAINT `assessment_sessions_session_id_fkey` FOREIGN KEY (`session_id`) REFERENCES `sessions`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `assessment_sections` ADD CONSTRAINT `assessment_sections_assessment_id_fkey` FOREIGN KEY (`assessment_id`) REFERENCES `assessments`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `assessment_tests` ADD CONSTRAINT `assessment_tests_assessment_id_fkey` FOREIGN KEY (`assessment_id`) REFERENCES `assessments`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `assessment_findings` ADD CONSTRAINT `assessment_findings_assessment_id_fkey` FOREIGN KEY (`assessment_id`) REFERENCES `assessments`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `assessment_findings` ADD CONSTRAINT `assessment_findings_section_id_fkey` FOREIGN KEY (`section_id`) REFERENCES `assessment_sections`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE `assessment_findings` ADD CONSTRAINT `assessment_findings_domain_id_fkey` FOREIGN KEY (`domain_id`) REFERENCES `clinical_domains`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE `assessment_findings` ADD CONSTRAINT `assessment_findings_difficulty_id_fkey` FOREIGN KEY (`difficulty_id`) REFERENCES `clinical_difficulties`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE `assessment_findings` ADD CONSTRAINT `assessment_findings_skill_id_fkey` FOREIGN KEY (`skill_id`) REFERENCES `clinical_skills`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE `assessment_findings` ADD CONSTRAINT `assessment_findings_recorded_by_id_fkey` FOREIGN KEY (`recorded_by_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `assessment_diagnoses` ADD CONSTRAINT `assessment_diagnoses_assessment_id_fkey` FOREIGN KEY (`assessment_id`) REFERENCES `assessments`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `assessment_diagnoses` ADD CONSTRAINT `assessment_diagnoses_recorded_by_id_fkey` FOREIGN KEY (`recorded_by_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `clinical_documents` ADD CONSTRAINT `clinical_documents_clinic_id_fkey` FOREIGN KEY (`clinic_id`) REFERENCES `clinics`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `clinical_documents` ADD CONSTRAINT `clinical_documents_patient_id_fkey` FOREIGN KEY (`patient_id`) REFERENCES `patients`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `clinical_documents` ADD CONSTRAINT `clinical_documents_assessment_id_fkey` FOREIGN KEY (`assessment_id`) REFERENCES `assessments`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE `clinical_documents` ADD CONSTRAINT `clinical_documents_finalized_by_id_fkey` FOREIGN KEY (`finalized_by_id`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE `clinical_document_versions` ADD CONSTRAINT `clinical_document_versions_document_id_fkey` FOREIGN KEY (`document_id`) REFERENCES `clinical_documents`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `therapy_goals` ADD CONSTRAINT `therapy_goals_difficulty_id_fkey` FOREIGN KEY (`difficulty_id`) REFERENCES `clinical_difficulties`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE `therapy_goals` ADD CONSTRAINT `therapy_goals_skill_id_fkey` FOREIGN KEY (`skill_id`) REFERENCES `clinical_skills`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

INSERT INTO `permissions` (`id`, `name`, `group`)
SELECT UUID(), 'assessments.view', 'Assessments' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `permissions` WHERE `name` = 'assessments.view');
INSERT INTO `permissions` (`id`, `name`, `group`)
SELECT UUID(), 'assessments.create', 'Assessments' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `permissions` WHERE `name` = 'assessments.create');
INSERT INTO `permissions` (`id`, `name`, `group`)
SELECT UUID(), 'assessments.update', 'Assessments' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `permissions` WHERE `name` = 'assessments.update');
INSERT INTO `permissions` (`id`, `name`, `group`)
SELECT UUID(), 'assessments.delete', 'Assessments' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `permissions` WHERE `name` = 'assessments.delete');
INSERT INTO `permissions` (`id`, `name`, `group`)
SELECT UUID(), 'assessments.finalize', 'Assessments' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `permissions` WHERE `name` = 'assessments.finalize');
INSERT INTO `permissions` (`id`, `name`, `group`)
SELECT UUID(), 'clinical_references.view', 'Clinical references' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `permissions` WHERE `name` = 'clinical_references.view');
INSERT INTO `permissions` (`id`, `name`, `group`)
SELECT UUID(), 'clinical_references.manage', 'Clinical references' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `permissions` WHERE `name` = 'clinical_references.manage');
INSERT INTO `permissions` (`id`, `name`, `group`)
SELECT UUID(), 'clinical_documents.view', 'Clinical documents' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `permissions` WHERE `name` = 'clinical_documents.view');
INSERT INTO `permissions` (`id`, `name`, `group`)
SELECT UUID(), 'clinical_documents.create', 'Clinical documents' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `permissions` WHERE `name` = 'clinical_documents.create');
INSERT INTO `permissions` (`id`, `name`, `group`)
SELECT UUID(), 'clinical_documents.finalize', 'Clinical documents' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `permissions` WHERE `name` = 'clinical_documents.finalize');

INSERT INTO `role_permissions` (`role_id`, `permission_id`)
SELECT `roles`.`id`, `permissions`.`id`
FROM `roles`
JOIN `permissions` ON `permissions`.`name` IN (
    'assessments.view','assessments.create','assessments.update','assessments.delete','assessments.finalize',
    'clinical_references.view','clinical_references.manage','clinical_documents.view',
    'clinical_documents.create','clinical_documents.finalize'
)
WHERE `roles`.`name` = 'clinic_admin'
  AND `roles`.`is_system` = true
  AND NOT EXISTS (
    SELECT 1 FROM `role_permissions`
    WHERE `role_permissions`.`role_id` = `roles`.`id`
      AND `role_permissions`.`permission_id` = `permissions`.`id`
  );
