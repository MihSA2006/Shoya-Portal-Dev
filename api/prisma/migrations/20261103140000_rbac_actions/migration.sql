-- CreateTable
CREATE TABLE `Role` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `code` VARCHAR(191) NOT NULL,
    `label` VARCHAR(100) NOT NULL,
    `description` TEXT NULL,
    `color` VARCHAR(191) NULL DEFAULT 'var(--accent)',
    `system` BOOLEAN NOT NULL DEFAULT false,
    `locked` BOOLEAN NOT NULL DEFAULT false,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `Role_code_key`(`code`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- Insertion des rôles système par défaut
INSERT INTO `Role` (`code`, `label`, `description`, `color`, `system`, `locked`, `updatedAt`) VALUES
('SUPER_ADMIN', 'Super Admin', 'Contrôle total du système', 'var(--role-doc)', true, true, CURRENT_TIMESTAMP(3)),
('ADMIN', 'Admin', 'Administration de l''application', 'var(--role-lead)', true, false, CURRENT_TIMESTAMP(3)),
('LEAD', 'Manager / Lead Dev', 'Gestion des équipes et des opérations', 'var(--accent)', true, false, CURRENT_TIMESTAMP(3)),
('DEV', 'Développeur', 'Opérations de développement et techniques', 'var(--role-admin)', true, false, CURRENT_TIMESTAMP(3)),
('DOC', 'Responsable documentation', 'Gestion et publication de la documentation', 'var(--role-doc)', true, false, CURRENT_TIMESTAMP(3)),
('READER', 'Lecteur', 'Accès en lecture seule', 'var(--cyan)', true, false, CURRENT_TIMESTAMP(3));

-- CreateTable
CREATE TABLE `Action` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `code` VARCHAR(191) NOT NULL,
    `label` VARCHAR(255) NOT NULL,

    UNIQUE INDEX `Action_code_key`(`code`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `RoleAction` (
    `roleId` INTEGER NOT NULL,
    `actionId` INTEGER NOT NULL,

    PRIMARY KEY (`roleId`, `actionId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AlterTable : Ajout de la colonne roleId sur User
ALTER TABLE `User` ADD COLUMN `roleId` INTEGER NULL;

-- Migration des données des rôles existants vers roleId
UPDATE `User` u
JOIN `Role` r ON r.code = u.role
SET u.roleId = r.id;

-- Suppression de l'ancienne colonne role
ALTER TABLE `User` DROP COLUMN `role`;

-- AddForeignKey
ALTER TABLE `User` ADD CONSTRAINT `User_roleId_fkey` FOREIGN KEY (`roleId`) REFERENCES `Role`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `RoleAction` ADD CONSTRAINT `RoleAction_roleId_fkey` FOREIGN KEY (`roleId`) REFERENCES `Role`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `RoleAction` ADD CONSTRAINT `RoleAction_actionId_fkey` FOREIGN KEY (`actionId`) REFERENCES `Action`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
