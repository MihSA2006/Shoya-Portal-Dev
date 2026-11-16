CREATE TABLE `TaskSubtask` (
    `id` VARCHAR(191) NOT NULL,
    `taskId` INTEGER NOT NULL,
    `text` VARCHAR(255) NOT NULL,
    `description` TEXT NULL,
    `done` BOOLEAN NOT NULL DEFAULT false,
    `autoChecked` BOOLEAN NOT NULL DEFAULT false,
    `order` INTEGER NOT NULL DEFAULT 0,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `TaskSubtask_taskId_order_idx`(`taskId`, `order`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `TaskSubtask`
ADD CONSTRAINT `TaskSubtask_taskId_fkey`
FOREIGN KEY (`taskId`) REFERENCES `Task`(`id`)
ON DELETE CASCADE ON UPDATE CASCADE;
