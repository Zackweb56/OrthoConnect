-- CreateTable
CREATE TABLE `guardian_auths` (
    `id` VARCHAR(191) NOT NULL,
    `guardian_id` VARCHAR(191) NOT NULL,
    `phone` VARCHAR(191) NOT NULL,
    `email` VARCHAR(191) NULL,
    `password_hash` VARCHAR(191) NULL,
    `status` ENUM('INVITED', 'ACTIVE', 'DISABLED') NOT NULL DEFAULT 'INVITED',
    `invite_token` VARCHAR(191) NULL,
    `invite_token_expiry` DATETIME(3) NULL,
    `last_login_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `guardian_auths_guardian_id_key`(`guardian_id`),
    UNIQUE INDEX `guardian_auths_email_key`(`email`),
    UNIQUE INDEX `guardian_auths_invite_token_key`(`invite_token`),
    INDEX `guardian_auths_phone_idx`(`phone`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AlterTable
ALTER TABLE `activity_attempts` MODIFY `recorded_by_id` VARCHAR(191) NULL,
    ADD COLUMN `recorded_by_guardian_id` VARCHAR(191) NULL;

-- AddForeignKey
ALTER TABLE `activity_attempts` ADD CONSTRAINT `activity_attempts_recorded_by_guardian_id_fkey` FOREIGN KEY (`recorded_by_guardian_id`) REFERENCES `guardian_auths`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `guardian_auths` ADD CONSTRAINT `guardian_auths_guardian_id_fkey` FOREIGN KEY (`guardian_id`) REFERENCES `guardians`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
