-- ============================================================
-- setup_mysql.sql
-- Ejecutar una sola vez en MySQL como root para preparar la BD
--
-- Uso:
--   mysql -u root -p < setup_mysql.sql
-- ============================================================

-- 1. Crear la base de datos con soporte completo de UTF-8
CREATE DATABASE IF NOT EXISTS baul_privado
    CHARACTER SET utf8mb4
    COLLATE utf8mb4_unicode_ci;

-- 2. Crear usuario dedicado para la aplicación
--    ⚠️  Cambia 'tu_password_seguro' por una contraseña real
CREATE USER IF NOT EXISTS 'baul_user'@'localhost'
    IDENTIFIED BY 'BaulPrivado2025';

-- 3. Permisos solo sobre la BD del proyecto (principio de mínimo privilegio)
GRANT SELECT, INSERT, UPDATE, DELETE, CREATE, DROP, INDEX, ALTER
    ON baul_privado.*
    TO 'baul_user'@'localhost';

FLUSH PRIVILEGES;

-- 4. Verificar
SELECT User, Host FROM mysql.user WHERE User = 'baul_user';
SHOW GRANTS FOR 'baul_user'@'localhost';
