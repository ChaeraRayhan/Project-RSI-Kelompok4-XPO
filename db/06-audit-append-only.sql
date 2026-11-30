-- =========================================================
-- 06-AUDIT-APPEND-ONLY.SQL
-- TSD AC-09 / 6.2: tabel AUDIT_LOGS bersifat append-only.
-- Login aplikasi (xpo_app) hanya boleh INSERT dan SELECT;
-- UPDATE dan DELETE ditolak oleh SQL Server.
-- Jalankan setelah 02-schema.sql. Aman dijalankan ulang.
-- =========================================================
USE xpo_db;
GO

IF USER_ID('xpo_app') IS NOT NULL
BEGIN
    DENY UPDATE, DELETE ON OBJECT::dbo.AUDIT_LOGS TO xpo_app;
    PRINT 'AUDIT_LOGS: UPDATE dan DELETE ditolak untuk xpo_app.';
END
ELSE
    PRINT 'User xpo_app belum ada. Jalankan 01-create-database-and-user.sql terlebih dahulu.';
GO

-- Verifikasi: harus menampilkan DENY untuk UPDATE dan DELETE.
SELECT
    pr.name AS principal,
    pe.permission_name,
    pe.state_desc
FROM sys.database_permissions AS pe
JOIN sys.database_principals AS pr ON pr.principal_id = pe.grantee_principal_id
WHERE pe.major_id = OBJECT_ID('dbo.AUDIT_LOGS')
  AND pr.name = 'xpo_app';
GO