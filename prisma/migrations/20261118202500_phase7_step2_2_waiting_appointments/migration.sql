ALTER TABLE `waiting_patients` ADD COLUMN `appointment_id` VARCHAR(191) NULL;

CREATE UNIQUE INDEX `waiting_patients_appointment_id_key`
    ON `waiting_patients`(`appointment_id`);

ALTER TABLE `waiting_patients` ADD CONSTRAINT `waiting_patients_appointment_id_fkey`
    FOREIGN KEY (`appointment_id`) REFERENCES `appointments`(`id`)
    ON DELETE SET NULL ON UPDATE CASCADE;
