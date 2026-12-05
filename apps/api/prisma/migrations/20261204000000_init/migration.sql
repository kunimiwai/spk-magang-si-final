-- Initial schema for SPK Magang SI (MySQL 8.4)
CREATE TABLE `users` (
  `id` VARCHAR(30) NOT NULL,
  `name` VARCHAR(150) NOT NULL,
  `email` VARCHAR(190) NOT NULL,
  `password_hash` VARCHAR(255) NOT NULL,
  `role` ENUM('ADMIN','MAHASISWA','DPM') NOT NULL,
  `is_active` BOOLEAN NOT NULL DEFAULT true,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` DATETIME(3) NOT NULL,
  UNIQUE INDEX `users_email_key`(`email`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `student_profiles` (
  `id` VARCHAR(30) NOT NULL,
  `user_id` VARCHAR(30) NOT NULL,
  `nim` VARCHAR(30) NOT NULL,
  `interest` VARCHAR(10) NOT NULL,
  `entry_year` INTEGER NOT NULL,
  `relevant_grades` JSON NULL,
  `transcript_path` VARCHAR(500) NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` DATETIME(3) NOT NULL,
  UNIQUE INDEX `student_profiles_user_id_key`(`user_id`),
  UNIQUE INDEX `student_profiles_nim_key`(`nim`),
  PRIMARY KEY (`id`),
  CONSTRAINT `student_profiles_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `dpm_profiles` (
  `id` VARCHAR(30) NOT NULL,
  `user_id` VARCHAR(30) NOT NULL,
  `nidn` VARCHAR(30) NULL,
  `is_active` BOOLEAN NOT NULL DEFAULT true,
  UNIQUE INDEX `dpm_profiles_user_id_key`(`user_id`),
  UNIQUE INDEX `dpm_profiles_nidn_key`(`nidn`),
  PRIMARY KEY (`id`),
  CONSTRAINT `dpm_profiles_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `partners` (
  `id` VARCHAR(30) NOT NULL,
  `name` VARCHAR(200) NOT NULL,
  `category` VARCHAR(100) NULL,
  `address` VARCHAR(500) NULL,
  `distance_km` DECIMAL(8,2) NULL,
  `minimum_grade` DECIMAL(5,2) NULL,
  `availability` ENUM('TERSEDIA','TIDAK_TERSEDIA','PERLU_KONFIRMASI') NOT NULL DEFAULT 'PERLU_KONFIRMASI',
  `verification` ENUM('RESMI','SEKUNDER','BELUM_ADA') NOT NULL DEFAULT 'BELUM_ADA',
  `source_description` VARCHAR(500) NULL,
  `source_checked_at` DATETIME(3) NULL,
  `score_dta` DECIMAL(5,2) NULL,
  `score_psi` DECIMAL(5,2) NULL,
  `score_sia` DECIMAL(5,2) NULL,
  `is_active` BOOLEAN NOT NULL DEFAULT true,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` DATETIME(3) NOT NULL,
  UNIQUE INDEX `partners_name_key`(`name`),
  INDEX `partners_availability_is_active_idx`(`availability`,`is_active`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `criteria` (
  `id` VARCHAR(30) NOT NULL,
  `code` VARCHAR(30) NOT NULL,
  `name` VARCHAR(150) NOT NULL,
  `type` ENUM('BENEFIT','COST') NOT NULL,
  `is_active` BOOLEAN NOT NULL DEFAULT true,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` DATETIME(3) NOT NULL,
  UNIQUE INDEX `criteria_code_key`(`code`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `weight_versions` (
  `id` VARCHAR(30) NOT NULL,
  `version` INTEGER NOT NULL,
  `description` VARCHAR(255) NULL,
  `created_by_id` VARCHAR(30) NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  UNIQUE INDEX `weight_versions_version_key`(`version`),
  INDEX `weight_versions_created_by_id_idx`(`created_by_id`),
  PRIMARY KEY (`id`),
  CONSTRAINT `weight_versions_created_by_id_fkey` FOREIGN KEY (`created_by_id`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `criterion_weights` (
  `id` VARCHAR(30) NOT NULL,
  `criterion_id` VARCHAR(30) NOT NULL,
  `weight_version_id` VARCHAR(30) NOT NULL,
  `weight` DECIMAL(8,6) NOT NULL,
  UNIQUE INDEX `criterion_weights_criterion_id_weight_version_id_key`(`criterion_id`,`weight_version_id`),
  PRIMARY KEY (`id`),
  CONSTRAINT `criterion_weights_criterion_id_fkey` FOREIGN KEY (`criterion_id`) REFERENCES `criteria`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `criterion_weights_weight_version_id_fkey` FOREIGN KEY (`weight_version_id`) REFERENCES `weight_versions`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `cluster_runs` (
  `id` VARCHAR(30) NOT NULL,
  `cluster_count` INTEGER NOT NULL,
  `seed` INTEGER NOT NULL,
  `sse` DECIMAL(16,6) NULL,
  `silhouette` DECIMAL(8,6) NULL,
  `input_version` VARCHAR(100) NOT NULL,
  `status` VARCHAR(30) NOT NULL,
  `parameters` JSON NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `cluster_results` (
  `id` VARCHAR(30) NOT NULL,
  `run_id` VARCHAR(30) NOT NULL,
  `partner_id` VARCHAR(30) NOT NULL,
  `cluster_no` INTEGER NOT NULL,
  `cluster_label` VARCHAR(100) NULL,
  UNIQUE INDEX `cluster_results_run_id_partner_id_key`(`run_id`,`partner_id`),
  PRIMARY KEY (`id`),
  CONSTRAINT `cluster_results_run_id_fkey` FOREIGN KEY (`run_id`) REFERENCES `cluster_runs`(`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `cluster_results_partner_id_fkey` FOREIGN KEY (`partner_id`) REFERENCES `partners`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `recommendation_runs` (
  `id` VARCHAR(30) NOT NULL,
  `student_id` VARCHAR(30) NOT NULL,
  `weight_version_id` VARCHAR(30) NULL,
  `input_snapshot` JSON NOT NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  INDEX `recommendation_runs_student_id_created_at_idx`(`student_id`,`created_at`),
  INDEX `recommendation_runs_weight_version_id_idx`(`weight_version_id`),
  PRIMARY KEY (`id`),
  CONSTRAINT `recommendation_runs_student_id_fkey` FOREIGN KEY (`student_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `recommendation_runs_weight_version_id_fkey` FOREIGN KEY (`weight_version_id`) REFERENCES `weight_versions`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `recommendation_results` (
  `id` VARCHAR(30) NOT NULL,
  `run_id` VARCHAR(30) NOT NULL,
  `partner_id` VARCHAR(30) NOT NULL,
  `score` DECIMAL(12,8) NOT NULL,
  `rank` INTEGER NOT NULL,
  `cluster_no` INTEGER NULL,
  `explanation` JSON NULL,
  UNIQUE INDEX `recommendation_results_run_id_partner_id_key`(`run_id`,`partner_id`),
  UNIQUE INDEX `recommendation_results_run_id_rank_key`(`run_id`,`rank`),
  PRIMARY KEY (`id`),
  CONSTRAINT `recommendation_results_run_id_fkey` FOREIGN KEY (`run_id`) REFERENCES `recommendation_runs`(`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `recommendation_results_partner_id_fkey` FOREIGN KEY (`partner_id`) REFERENCES `partners`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `applications` (
  `id` VARCHAR(30) NOT NULL,
  `student_id` VARCHAR(30) NOT NULL,
  `partner_id` VARCHAR(30) NOT NULL,
  `dpm_user_id` VARCHAR(30) NULL,
  `interest_snapshot` VARCHAR(10) NOT NULL,
  `status` ENUM('MENUNGGU_PEMERIKSAAN','PERLU_PERBAIKAN','LENGKAP','DITERUSKAN','DITERIMA','DITOLAK','DIBATALKAN') NOT NULL DEFAULT 'MENUNGGU_PEMERIKSAAN',
  `proposal_path` VARCHAR(500) NULL,
  `forwarded_at` DATETIME(3) NULL,
  `partner_decision_at` DATETIME(3) NULL,
  `partner_decision_note` VARCHAR(1000) NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` DATETIME(3) NOT NULL,
  INDEX `applications_student_id_created_at_idx`(`student_id`,`created_at`),
  INDEX `applications_dpm_user_id_status_idx`(`dpm_user_id`,`status`),
  INDEX `applications_partner_id_status_idx`(`partner_id`,`status`),
  PRIMARY KEY (`id`),
  CONSTRAINT `applications_student_id_fkey` FOREIGN KEY (`student_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `applications_partner_id_fkey` FOREIGN KEY (`partner_id`) REFERENCES `partners`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `applications_dpm_user_id_fkey` FOREIGN KEY (`dpm_user_id`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `guidance_notes` (
  `id` VARCHAR(30) NOT NULL,
  `application_id` VARCHAR(30) NOT NULL,
  `author_id` VARCHAR(30) NOT NULL,
  `note` TEXT NOT NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  INDEX `guidance_notes_application_id_created_at_idx`(`application_id`,`created_at`),
  PRIMARY KEY (`id`),
  CONSTRAINT `guidance_notes_application_id_fkey` FOREIGN KEY (`application_id`) REFERENCES `applications`(`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `guidance_notes_author_id_fkey` FOREIGN KEY (`author_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `notifications` (
  `id` VARCHAR(30) NOT NULL,
  `user_id` VARCHAR(30) NOT NULL,
  `message` VARCHAR(500) NOT NULL,
  `target` VARCHAR(100) NULL,
  `read_at` DATETIME(3) NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  INDEX `notifications_user_id_read_at_created_at_idx`(`user_id`,`read_at`,`created_at`),
  PRIMARY KEY (`id`),
  CONSTRAINT `notifications_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `audit_logs` (
  `id` VARCHAR(30) NOT NULL,
  `actor_id` VARCHAR(30) NULL,
  `action` VARCHAR(100) NOT NULL,
  `entity_type` VARCHAR(100) NOT NULL,
  `entity_id` VARCHAR(100) NULL,
  `metadata` JSON NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  INDEX `audit_logs_entity_type_entity_id_created_at_idx`(`entity_type`,`entity_id`,`created_at`),
  INDEX `audit_logs_actor_id_created_at_idx`(`actor_id`,`created_at`),
  PRIMARY KEY (`id`),
  CONSTRAINT `audit_logs_actor_id_fkey` FOREIGN KEY (`actor_id`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
