-- =====================================================================
-- TaskForge - Görev Bağımlılığı ve Akıllı İş Sıralama Sistemi
-- MySQL 8 veritabanı şeması
-- =====================================================================

CREATE DATABASE IF NOT EXISTS taskforge
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE taskforge;

-- ---------------------------------------------------------------------
-- Kullanıcılar
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS users (
  id            INT UNSIGNED NOT NULL AUTO_INCREMENT,
  name          VARCHAR(100) NOT NULL,
  email         VARCHAR(190) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  -- Sistem rolü: ADMIN tüm projelerde tam yetkilidir ve kullanıcı rollerini yönetir.
  system_role   ENUM ('ADMIN', 'USER') NOT NULL DEFAULT 'USER',
  created_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_users_email (email)
) ENGINE = InnoDB;

-- ---------------------------------------------------------------------
-- Projeler
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS projects (
  id          INT UNSIGNED NOT NULL AUTO_INCREMENT,
  name        VARCHAR(150) NOT NULL,
  description TEXT         NULL,
  owner_id    INT UNSIGNED NOT NULL,
  created_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY ix_projects_owner (owner_id),
  CONSTRAINT fk_projects_owner FOREIGN KEY (owner_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE = InnoDB;

-- ---------------------------------------------------------------------
-- Proje üyelikleri (çok-a-çok: users <-> projects)
--   MANAGER : Proje yöneticisi  - tüm proje yetkileri, ekip yönetimi
--   MEMBER  : Proje çalışanı    - görev ve bağımlılık işlemleri
--   VIEWER  : Görüntüleyici     - yalnızca okuma
-- Rol -> yetki eşlemesi uygulamada (domain/access/permissions.ts) tutulur.
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS project_members (
  project_id INT UNSIGNED NOT NULL,
  user_id    INT UNSIGNED NOT NULL,
  role       ENUM ('MANAGER', 'MEMBER', 'VIEWER') NOT NULL DEFAULT 'MEMBER',
  joined_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (project_id, user_id),
  KEY ix_members_user (user_id),
  CONSTRAINT fk_members_project FOREIGN KEY (project_id) REFERENCES projects (id) ON DELETE CASCADE,
  CONSTRAINT fk_members_user    FOREIGN KEY (user_id)    REFERENCES users (id)    ON DELETE CASCADE
) ENGINE = InnoDB;

-- ---------------------------------------------------------------------
-- Görevler
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS tasks (
  id             INT UNSIGNED  NOT NULL AUTO_INCREMENT,
  project_id     INT UNSIGNED  NOT NULL,
  title          VARCHAR(200)  NOT NULL,
  description    TEXT          NULL,
  priority       ENUM ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL') NOT NULL DEFAULT 'MEDIUM',
  duration_hours DECIMAL(7, 2) NOT NULL,
  status         ENUM ('TODO', 'IN_PROGRESS', 'DONE')       NOT NULL DEFAULT 'TODO',
  completed_at   DATETIME      NULL,
  created_at     DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at     DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY ix_tasks_project (project_id),
  CONSTRAINT fk_tasks_project FOREIGN KEY (project_id) REFERENCES projects (id) ON DELETE CASCADE,
  CONSTRAINT ck_tasks_duration CHECK (duration_hours > 0)
) ENGINE = InnoDB;

-- ---------------------------------------------------------------------
-- Görev bağımlılıkları (yönlü kenarlar)
--   task_id            : bağımlı görev (sonra yapılır)
--   depends_on_task_id : ön koşul görev (önce yapılır)
-- Not: Kendine bağımlılık ve döngü kontrolü uygulama katmanında
--      (Chain of Responsibility) yapılır; MySQL, CASCADE kullanılan
--      kolonlarda CHECK kısıtına izin vermez.
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS task_dependencies (
  id                 INT UNSIGNED NOT NULL AUTO_INCREMENT,
  project_id         INT UNSIGNED NOT NULL,
  task_id            INT UNSIGNED NOT NULL,
  depends_on_task_id INT UNSIGNED NOT NULL,
  created_at         DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_dependency (task_id, depends_on_task_id),
  KEY ix_dependencies_project (project_id),
  KEY ix_dependencies_prerequisite (depends_on_task_id),
  CONSTRAINT fk_dep_project    FOREIGN KEY (project_id)         REFERENCES projects (id) ON DELETE CASCADE,
  CONSTRAINT fk_dep_task       FOREIGN KEY (task_id)            REFERENCES tasks (id)    ON DELETE CASCADE,
  CONSTRAINT fk_dep_depends_on FOREIGN KEY (depends_on_task_id) REFERENCES tasks (id)    ON DELETE CASCADE
) ENGINE = InnoDB;

-- ---------------------------------------------------------------------
-- Etkinlik günlüğü (Observer deseninin ikinci gözlemcisi tarafından yazılır)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS activity_logs (
  id         INT UNSIGNED NOT NULL AUTO_INCREMENT,
  project_id INT UNSIGNED NOT NULL,
  user_id    INT UNSIGNED NULL,
  type       VARCHAR(50)  NOT NULL,
  message    VARCHAR(500) NOT NULL,
  created_at DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY ix_activity_project_time (project_id, created_at),
  CONSTRAINT fk_activity_project FOREIGN KEY (project_id) REFERENCES projects (id) ON DELETE CASCADE,
  CONSTRAINT fk_activity_user    FOREIGN KEY (user_id)    REFERENCES users (id)    ON DELETE SET NULL
) ENGINE = InnoDB;
