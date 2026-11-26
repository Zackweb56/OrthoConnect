ALTER TABLE `clinical_domains`
    MODIFY `clinic_id` VARCHAR(191) NULL;

ALTER TABLE `clinical_difficulties`
    MODIFY `clinic_id` VARCHAR(191) NULL;

ALTER TABLE `clinical_skills`
    MODIFY `clinic_id` VARCHAR(191) NULL;
