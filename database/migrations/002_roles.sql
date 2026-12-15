-- =====================================================================
-- 002 - Rol tabanlı yetkilendirme
-- Rolsüz şemayla (sürüm 1) oluşturulmuş mevcut bir veritabanını yükseltir.
-- Yeni kurulumlarda gerekmez: schema.sql zaten güncel şemayı içerir.
--   mysql -u root -p taskforge < database/migrations/002_roles.sql
-- =====================================================================

USE taskforge;

-- 1) Sistem rolü
ALTER TABLE users
  ADD COLUMN system_role ENUM ('ADMIN', 'USER') NOT NULL DEFAULT 'USER' AFTER password_hash;

-- 2) Proje rolleri: OWNER -> MANAGER, yeni VIEWER rolü
ALTER TABLE project_members
  MODIFY COLUMN role ENUM ('OWNER', 'MANAGER', 'MEMBER', 'VIEWER') NOT NULL DEFAULT 'MEMBER';
UPDATE project_members SET role = 'MANAGER' WHERE role = 'OWNER';
ALTER TABLE project_members
  MODIFY COLUMN role ENUM ('MANAGER', 'MEMBER', 'VIEWER') NOT NULL DEFAULT 'MEMBER';

-- 3) Örnek sistem yöneticisi (varsa) yükseltilir
UPDATE users SET system_role = 'ADMIN' WHERE email = 'admin@taskforge.dev';
