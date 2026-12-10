-- AlterTable
ALTER TABLE `therapy_plans` ADD COLUMN `change_reason` TEXT NULL;

-- AlterTable
ALTER TABLE `therapy_plan_revisions` ADD COLUMN `change_reason` TEXT NULL;
