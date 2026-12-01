-- AlterTable
ALTER TABLE `Absence` ADD COLUMN `attachment` VARCHAR(255) NULL,
    ADD COLUMN `endTime` VARCHAR(10) NULL,
    ADD COLUMN `fullDay` BOOLEAN NOT NULL DEFAULT true,
    ADD COLUMN `startTime` VARCHAR(10) NULL,
    ADD COLUMN `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    ADD COLUMN `validatorId` VARCHAR(100) NULL;

-- AlterTable
ALTER TABLE `Activity` ADD COLUMN `ip` VARCHAR(45) NULL,
    ADD COLUMN `result` VARCHAR(20) NULL;

-- AlterTable
ALTER TABLE `Project` ADD COLUMN `detailedDescription` TEXT NULL,
    ADD COLUMN `shortDescription` TEXT NULL,
    ADD COLUMN `techStack` JSON NULL;

-- CreateIndex
CREATE INDEX `Activity_type_idx` ON `Activity`(`type`);
