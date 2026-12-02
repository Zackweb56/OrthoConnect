-- AlterTable
ALTER TABLE `sessions` ADD COLUMN `patient_package_id` VARCHAR(191) NULL;
CREATE INDEX `sessions_patient_package_id_idx` ON `sessions`(`patient_package_id`);

-- CreateTable
CREATE TABLE `therapy_packages` (
    `id` VARCHAR(191) NOT NULL,
    `clinic_id` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `description` VARCHAR(191) NULL,
    `session_count` INTEGER NOT NULL,
    `price` DECIMAL(10, 2) NOT NULL,
    `validity_days` INTEGER NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `therapy_packages_clinic_id_is_active_idx`(`clinic_id`, `is_active`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `patient_packages` (
    `id` VARCHAR(191) NOT NULL,
    `clinic_id` VARCHAR(191) NOT NULL,
    `patient_id` VARCHAR(191) NOT NULL,
    `package_id` VARCHAR(191) NULL,
    `agreed_price` DECIMAL(10, 2) NOT NULL,
    `discount_amount` DECIMAL(10, 2) NULL,
    `sessions_included` INTEGER NOT NULL,
    `sessions_consumed` INTEGER NOT NULL DEFAULT 0,
    `status` ENUM('ACTIVE', 'EXHAUSTED', 'EXPIRED', 'SUSPENDED') NOT NULL DEFAULT 'ACTIVE',
    `payment_status` ENUM('UNPAID', 'PARTIAL', 'PAID') NOT NULL DEFAULT 'UNPAID',
    `purchased_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `expires_at` DATETIME(3) NULL,
    `notes` TEXT NULL,
    `purchased_by_id` VARCHAR(191) NOT NULL,

    INDEX `patient_packages_clinic_id_patient_id_idx`(`clinic_id`, `patient_id`),
    INDEX `patient_packages_patient_id_status_idx`(`patient_id`, `status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `package_transactions` (
    `id` VARCHAR(191) NOT NULL,
    `patient_package_id` VARCHAR(191) NOT NULL,
    `type` ENUM('PURCHASE', 'CONSUMPTION', 'ADJUSTMENT', 'EXPIRY', 'REFUND') NOT NULL,
    `delta_sessions` INTEGER NOT NULL,
    `session_id` VARCHAR(191) NULL,
    `notes` TEXT NULL,
    `recorded_by_id` VARCHAR(191) NOT NULL,
    `recorded_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `package_transactions_patient_package_id_recorded_at_idx`(`patient_package_id`, `recorded_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `patient_payments` (
    `id` VARCHAR(191) NOT NULL,
    `clinic_id` VARCHAR(191) NOT NULL,
    `patient_id` VARCHAR(191) NOT NULL,
    `patient_package_id` VARCHAR(191) NULL,
    `amount` DECIMAL(10, 2) NOT NULL,
    `method` ENUM('CASH', 'CARD', 'TRANSFER', 'CHECK') NOT NULL,
    `notes` TEXT NULL,
    `recorded_by_id` VARCHAR(191) NOT NULL,
    `paid_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `patient_payments_clinic_id_patient_id_idx`(`clinic_id`, `patient_id`),
    INDEX `patient_payments_patient_package_id_idx`(`patient_package_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `sessions` ADD CONSTRAINT `sessions_patient_package_id_fkey` FOREIGN KEY (`patient_package_id`) REFERENCES `patient_packages`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `therapy_packages` ADD CONSTRAINT `therapy_packages_clinic_id_fkey` FOREIGN KEY (`clinic_id`) REFERENCES `clinics`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `patient_packages` ADD CONSTRAINT `patient_packages_clinic_id_fkey` FOREIGN KEY (`clinic_id`) REFERENCES `clinics`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `patient_packages` ADD CONSTRAINT `patient_packages_patient_id_fkey` FOREIGN KEY (`patient_id`) REFERENCES `patients`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `patient_packages` ADD CONSTRAINT `patient_packages_package_id_fkey` FOREIGN KEY (`package_id`) REFERENCES `therapy_packages`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `patient_packages` ADD CONSTRAINT `patient_packages_purchased_by_id_fkey` FOREIGN KEY (`purchased_by_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `package_transactions` ADD CONSTRAINT `package_transactions_patient_package_id_fkey` FOREIGN KEY (`patient_package_id`) REFERENCES `patient_packages`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `package_transactions` ADD CONSTRAINT `package_transactions_session_id_fkey` FOREIGN KEY (`session_id`) REFERENCES `sessions`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `package_transactions` ADD CONSTRAINT `package_transactions_recorded_by_id_fkey` FOREIGN KEY (`recorded_by_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `patient_payments` ADD CONSTRAINT `patient_payments_clinic_id_fkey` FOREIGN KEY (`clinic_id`) REFERENCES `clinics`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `patient_payments` ADD CONSTRAINT `patient_payments_patient_id_fkey` FOREIGN KEY (`patient_id`) REFERENCES `patients`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `patient_payments` ADD CONSTRAINT `patient_payments_patient_package_id_fkey` FOREIGN KEY (`patient_package_id`) REFERENCES `patient_packages`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `patient_payments` ADD CONSTRAINT `patient_payments_recorded_by_id_fkey` FOREIGN KEY (`recorded_by_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
