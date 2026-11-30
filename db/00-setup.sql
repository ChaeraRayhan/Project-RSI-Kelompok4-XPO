
-- =========================================================
-- 00_SETUP.SQL
-- Pemeriksaan konfigurasi SQL Server XPO
-- =========================================================

USE master;
GO

SELECT
    @@SERVERNAME AS server_name,
    CAST(SERVERPROPERTY('InstanceName') AS NVARCHAR(128)) AS instance_name,
    SERVERPROPERTY('IsIntegratedSecurityOnly') AS windows_only;
GO

-- Memeriksa login aplikasi
SELECT
    name,
    type_desc,
    is_disabled,
    IS_SRVROLEMEMBER('sysadmin', name) AS is_sysadmin
FROM sys.server_principals
WHERE name IN ('xpo_user', 'xpo_app');
GO

PRINT 'Pemeriksaan setup SQL Server selesai.';
GO
