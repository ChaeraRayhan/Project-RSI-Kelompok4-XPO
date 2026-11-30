-- =========================================================
-- 03_SEED.SQL
-- DATA AWAL XPO (13 tabel inti / subset RSI)
-- Password semua akun: ************
-- Idempoten: aman dijalankan berulang pada database lama.
-- =========================================================

USE xpo_db;
GO

SET NOCOUNT ON;
GO

-- =========================================================
-- 1. USERS (akun) + PELANGGAN / PEGAWAI (data orang)
--    USERS hanya menyimpan akun login. Nama, no. HP, dan alamat
--    ada di PELANGGAN (customer) atau PEGAWAI (admin/super admin).
--    Butuh 02-schema.sql versi terbaru (bagian F) sudah dijalankan.
-- =========================================================

DECLARE @pw NVARCHAR(255) =
N'$2a$12$4Ln4Qq517zqZRNM6b0//B.4hroPa.IRpX19SUq2Du04kKxtiUVa.u';

IF NOT EXISTS (SELECT 1 FROM dbo.USERS WHERE email = N'superadmin@gmail.com')
    INSERT INTO dbo.USERS (email, password_hash, role, status)
    VALUES (N'superadmin@gmail.com', @pw, N'super_admin', N'aktif');

IF NOT EXISTS (SELECT 1 FROM dbo.USERS WHERE email = N'admin@gmail.com')
    INSERT INTO dbo.USERS (email, password_hash, role, status)
    VALUES (N'admin@gmail.com', @pw, N'admin', N'aktif');

IF NOT EXISTS (SELECT 1 FROM dbo.USERS WHERE email = N'stiven@gmail.com')
    INSERT INTO dbo.USERS (email, password_hash, role, status)
    VALUES (N'stiven@gmail.com', @pw, N'customer', N'aktif');

IF NOT EXISTS (SELECT 1 FROM dbo.USERS WHERE email = N'olivia@gmail.com')
    INSERT INTO dbo.USERS (email, password_hash, role, status)
    VALUES (N'olivia@gmail.com', @pw, N'customer', N'aktif');

UPDATE dbo.USERS
SET password_hash = @pw
WHERE email IN (
    N'superadmin@gmail.com',
    N'admin@gmail.com',
    N'stiven@gmail.com',
    N'olivia@gmail.com'
);

DECLARE @uSuper  INT = (SELECT id FROM dbo.USERS WHERE email = N'superadmin@gmail.com' AND deleted_at IS NULL);
DECLARE @uAdmin  INT = (SELECT id FROM dbo.USERS WHERE email = N'admin@gmail.com'      AND deleted_at IS NULL);
DECLARE @uStiven INT = (SELECT id FROM dbo.USERS WHERE email = N'stiven@gmail.com'     AND deleted_at IS NULL);
DECLARE @uOlivia INT = (SELECT id FROM dbo.USERS WHERE email = N'olivia@gmail.com'     AND deleted_at IS NULL);

-- Data orang untuk akun staf (detail kepegawaian dilengkapi 04-seed-miniworld.sql)
IF NOT EXISTS (SELECT 1 FROM dbo.PEGAWAI WHERE user_id = @uSuper)
    INSERT INTO dbo.PEGAWAI (nama, no_hp, alamat, tanggal_masuk, status, user_id)
    VALUES (N'Super Admin XPO', N'081200000001', N'Salatiga', '2024-01-05', N'aktif', @uSuper);

IF NOT EXISTS (SELECT 1 FROM dbo.PEGAWAI WHERE user_id = @uAdmin)
    INSERT INTO dbo.PEGAWAI (nama, no_hp, alamat, tanggal_masuk, status, user_id)
    VALUES (N'Admin XPO', N'081200000002', N'Salatiga', '2024-01-05', N'aktif', @uAdmin);

-- Data orang untuk akun customer
IF NOT EXISTS (SELECT 1 FROM dbo.PELANGGAN WHERE user_id = @uStiven)
    INSERT INTO dbo.PELANGGAN (user_id, nama, no_hp, alamat, tanggal_bergabung)
    VALUES (@uStiven, N'Stiven Arya', N'081234567890',
            N'Jl. Diponegoro No. 12, Salatiga', '2026-01-10');

IF NOT EXISTS (SELECT 1 FROM dbo.PELANGGAN WHERE user_id = @uOlivia)
    INSERT INTO dbo.PELANGGAN (user_id, nama, no_hp, alamat, tanggal_bergabung)
    VALUES (@uOlivia, N'Olivia Stevany', N'081234567891',
            N'Jl. Jenderal Sudirman No. 5, Salatiga', '2026-02-15');

PRINT 'Seed USERS + PELANGGAN + PEGAWAI selesai.';
GO

-- =========================================================
-- 2. CATEGORIES
-- =========================================================

IF NOT EXISTS (SELECT 1 FROM dbo.CATEGORIES WHERE nama=N'Cetak Foto')
    INSERT INTO dbo.CATEGORIES(nama,deskripsi,foto)
    VALUES(N'Cetak Foto',N'Cetak foto berbagai ukuran.',N'categories/cetak-foto.jpg');

IF NOT EXISTS (SELECT 1 FROM dbo.CATEGORIES WHERE nama=N'Pas Foto')
    INSERT INTO dbo.CATEGORIES(nama,deskripsi,foto)
    VALUES(N'Pas Foto',N'Pas foto formal untuk dokumen.',N'categories/pas-foto.jpg');

IF NOT EXISTS (SELECT 1 FROM dbo.CATEGORIES WHERE nama=N'Stiker')
    INSERT INTO dbo.CATEGORIES(nama,deskripsi,foto)
    VALUES(N'Stiker',N'Cetak stiker berbagai bahan.',N'categories/stiker.jpg');

IF NOT EXISTS (SELECT 1 FROM dbo.CATEGORIES WHERE nama=N'Pigura')
    INSERT INTO dbo.CATEGORIES(nama,deskripsi,foto)
    VALUES(N'Pigura',N'Pigura kayu dan frame foto.',N'categories/pigura.jpg');

-- Lengkapi kolom baru pada database lama tanpa menimpa isian manual.
UPDATE dbo.CATEGORIES SET deskripsi = N'Cetak foto berbagai ukuran.'
WHERE nama=N'Cetak Foto' AND deskripsi IS NULL;
UPDATE dbo.CATEGORIES SET deskripsi = N'Pas foto formal untuk dokumen.'
WHERE nama=N'Pas Foto' AND deskripsi IS NULL;
UPDATE dbo.CATEGORIES SET deskripsi = N'Cetak stiker berbagai bahan.'
WHERE nama=N'Stiker' AND deskripsi IS NULL;
UPDATE dbo.CATEGORIES SET deskripsi = N'Pigura kayu dan frame foto.'
WHERE nama=N'Pigura' AND deskripsi IS NULL;

UPDATE dbo.CATEGORIES SET foto = N'categories/cetak-foto.jpg'
WHERE nama=N'Cetak Foto' AND foto IS NULL;
UPDATE dbo.CATEGORIES SET foto = N'categories/pas-foto.jpg'
WHERE nama=N'Pas Foto' AND foto IS NULL;
UPDATE dbo.CATEGORIES SET foto = N'categories/stiker.jpg'
WHERE nama=N'Stiker' AND foto IS NULL;
UPDATE dbo.CATEGORIES SET foto = N'categories/pigura.jpg'
WHERE nama=N'Pigura' AND foto IS NULL;

PRINT 'Seed CATEGORIES selesai.';
GO

-- =========================================================
-- 3. PRODUCTS
-- =========================================================

DECLARE @catCetakFoto INT =
    (SELECT id FROM dbo.CATEGORIES WHERE nama=N'Cetak Foto');
DECLARE @catPasFoto INT =
    (SELECT id FROM dbo.CATEGORIES WHERE nama=N'Pas Foto');
DECLARE @catStiker INT =
    (SELECT id FROM dbo.CATEGORIES WHERE nama=N'Stiker');
DECLARE @catPigura INT =
    (SELECT id FROM dbo.CATEGORIES WHERE nama=N'Pigura');

IF NOT EXISTS (SELECT 1 FROM dbo.PRODUCTS WHERE nama=N'Cetak Foto 4R')
    INSERT INTO dbo.PRODUCTS
    (category_id,nama,deskripsi,spesifikasi,harga,stok,foto,sku,status)
    VALUES
    (@catCetakFoto,N'Cetak Foto 4R',
     N'Cetak foto ukuran 4R berkualitas tinggi.',
     N'Ukuran 10,2 x 15,2 cm; kertas glossy 230 gsm.',
     3000,500,N'products/4r.jpg',N'CF-4R',N'aktif');

IF NOT EXISTS (SELECT 1 FROM dbo.PRODUCTS WHERE nama=N'Cetak Foto 10R')
    INSERT INTO dbo.PRODUCTS
    (category_id,nama,deskripsi,spesifikasi,harga,stok,foto,sku,status)
    VALUES
    (@catCetakFoto,N'Cetak Foto 10R',
     N'Cetak foto ukuran 10R berkualitas tinggi.',
     N'Ukuran 25,4 x 30,5 cm; kertas glossy 230 gsm.',
     15000,200,N'products/10r.jpg',N'CF-10R',N'aktif');

IF NOT EXISTS (SELECT 1 FROM dbo.PRODUCTS WHERE nama=N'Pas Foto 3x4 (6 lembar)')
    INSERT INTO dbo.PRODUCTS
    (category_id,nama,deskripsi,spesifikasi,harga,stok,foto,sku,status)
    VALUES
    (@catPasFoto,N'Pas Foto 3x4 (6 lembar)',
     N'Cetak pas foto ukuran 3x4 sebanyak 6 lembar.',
     N'6 lembar; latar merah/biru; kertas foto.',
     15000,100,N'products/pasfoto-3x4.jpg',N'PF-3X4',N'aktif');

IF NOT EXISTS (SELECT 1 FROM dbo.PRODUCTS WHERE nama=N'Stiker Vinyl A4')
    INSERT INTO dbo.PRODUCTS
    (category_id,nama,deskripsi,spesifikasi,harga,stok,foto,sku,status)
    VALUES
    (@catStiker,N'Stiker Vinyl A4',
     N'Stiker berbahan vinyl ukuran A4.',
     N'Ukuran A4; bahan vinyl tahan air; cutting opsional.',
     12000,80,N'products/stiker-a4.jpg',N'ST-A4',N'aktif');

IF NOT EXISTS (SELECT 1 FROM dbo.PRODUCTS WHERE nama=N'Pigura Kayu 10R')
    INSERT INTO dbo.PRODUCTS
    (category_id,nama,deskripsi,spesifikasi,harga,stok,foto,sku,status)
    VALUES
    (@catPigura,N'Pigura Kayu 10R',
     N'Pigura kayu untuk foto ukuran 10R.',
     N'Bahan kayu jati; kaca bening; ukuran 10R.',
     45000,30,N'products/pigura-10r.jpg',N'PG-10R',N'aktif');

-- Lengkapi kolom baru pada database lama.
UPDATE dbo.PRODUCTS SET spesifikasi = N'Ukuran 10,2 x 15,2 cm; kertas glossy 230 gsm.'
WHERE nama=N'Cetak Foto 4R' AND spesifikasi IS NULL;
UPDATE dbo.PRODUCTS SET spesifikasi = N'Ukuran 25,4 x 30,5 cm; kertas glossy 230 gsm.'
WHERE nama=N'Cetak Foto 10R' AND spesifikasi IS NULL;
UPDATE dbo.PRODUCTS SET spesifikasi = N'6 lembar; latar merah/biru; kertas foto.'
WHERE nama=N'Pas Foto 3x4 (6 lembar)' AND spesifikasi IS NULL;
UPDATE dbo.PRODUCTS SET spesifikasi = N'Ukuran A4; bahan vinyl tahan air; cutting opsional.'
WHERE nama=N'Stiker Vinyl A4' AND spesifikasi IS NULL;
UPDATE dbo.PRODUCTS SET spesifikasi = N'Bahan kayu jati; kaca bening; ukuran 10R.'
WHERE nama=N'Pigura Kayu 10R' AND spesifikasi IS NULL;

UPDATE dbo.PRODUCTS SET sku = N'CF-4R'   WHERE nama=N'Cetak Foto 4R'          AND sku IS NULL;
UPDATE dbo.PRODUCTS SET sku = N'CF-10R'  WHERE nama=N'Cetak Foto 10R'         AND sku IS NULL;
UPDATE dbo.PRODUCTS SET sku = N'PF-3X4'  WHERE nama=N'Pas Foto 3x4 (6 lembar)' AND sku IS NULL;
UPDATE dbo.PRODUCTS SET sku = N'ST-A4'   WHERE nama=N'Stiker Vinyl A4'        AND sku IS NULL;
UPDATE dbo.PRODUCTS SET sku = N'PG-10R'  WHERE nama=N'Pigura Kayu 10R'        AND sku IS NULL;

UPDATE dbo.PRODUCTS SET status = N'aktif' WHERE status IS NULL;

PRINT 'Seed PRODUCTS selesai.';
GO

-- =========================================================
-- 4. PORTFOLIOS
-- =========================================================

DECLARE @portfolioCetakFoto INT =
    (SELECT id FROM dbo.CATEGORIES WHERE nama=N'Cetak Foto');
DECLARE @portfolioPasFoto INT =
    (SELECT id FROM dbo.CATEGORIES WHERE nama=N'Pas Foto');
DECLARE @portfolioStiker INT =
    (SELECT id FROM dbo.CATEGORIES WHERE nama=N'Stiker');
DECLARE @portfolioPigura INT =
    (SELECT id FROM dbo.CATEGORIES WHERE nama=N'Pigura');

IF NOT EXISTS (SELECT 1 FROM dbo.PORTFOLIOS WHERE judul=N'Foto Wisuda')
    INSERT INTO dbo.PORTFOLIOS(category_id,judul,deskripsi,foto)
    VALUES(@portfolioCetakFoto,N'Foto Wisuda',
           N'Cetak foto wisuda.',N'portfolios/wisuda.jpg');

IF NOT EXISTS (SELECT 1 FROM dbo.PORTFOLIOS WHERE judul=N'Pas Foto Formal')
    INSERT INTO dbo.PORTFOLIOS(category_id,judul,deskripsi,foto)
    VALUES(@portfolioPasFoto,N'Pas Foto Formal',
           N'Contoh hasil pas foto dengan latar biru.',N'portfolios/pas-foto-formal.jpg');

IF NOT EXISTS (SELECT 1 FROM dbo.PORTFOLIOS WHERE judul=N'Cetak Foto Keluarga')
    INSERT INTO dbo.PORTFOLIOS(category_id,judul,deskripsi,foto)
    VALUES(@portfolioCetakFoto,N'Cetak Foto Keluarga',
           N'Contoh hasil cetak foto keluarga ukuran besar.',N'portfolios/keluarga.jpg');

IF NOT EXISTS (SELECT 1 FROM dbo.PORTFOLIOS WHERE judul=N'Contoh Stiker Vinyl')
    INSERT INTO dbo.PORTFOLIOS(category_id,judul,deskripsi,foto)
    VALUES(@portfolioStiker,N'Contoh Stiker Vinyl',
           N'Contoh hasil cetak stiker berbahan vinyl.',N'portfolios/stiker-vinyl.jpg');

IF NOT EXISTS (SELECT 1 FROM dbo.PORTFOLIOS WHERE judul=N'Pigura Foto Kayu')
    INSERT INTO dbo.PORTFOLIOS(category_id,judul,deskripsi,foto)
    VALUES(@portfolioPigura,N'Pigura Foto Kayu',
           N'Contoh hasil foto menggunakan pigura kayu.',N'portfolios/pigura-kayu.jpg');

-- Deskripsi Foto Wisuda diganti (permintaan Naila 26 Nov 2026): berlaku juga untuk database yang sudah terisi.
UPDATE dbo.PORTFOLIOS SET deskripsi = N'Cetak foto wisuda.'
WHERE judul=N'Foto Wisuda' AND deskripsi = N'Sesi foto wisuda di studio.';

UPDATE dbo.PORTFOLIOS SET foto = N'portfolios/wisuda.jpg'
WHERE judul=N'Foto Wisuda' AND foto IS NULL;
UPDATE dbo.PORTFOLIOS SET foto = N'portfolios/pas-foto-formal.jpg'
WHERE judul=N'Pas Foto Formal' AND foto IS NULL;
UPDATE dbo.PORTFOLIOS SET foto = N'portfolios/keluarga.jpg'
WHERE judul=N'Cetak Foto Keluarga' AND foto IS NULL;
UPDATE dbo.PORTFOLIOS SET foto = N'portfolios/stiker-vinyl.jpg'
WHERE judul=N'Contoh Stiker Vinyl' AND foto IS NULL;
UPDATE dbo.PORTFOLIOS SET foto = N'portfolios/pigura-kayu.jpg'
WHERE judul=N'Pigura Foto Kayu' AND foto IS NULL;

PRINT 'Seed PORTFOLIOS selesai.';
GO

-- =========================================================
-- 5. TRANSAKSI CONTOH
-- =========================================================

IF NOT EXISTS (SELECT 1 FROM dbo.ORDERS)
BEGIN
    SET XACT_ABORT ON;

    BEGIN TRY
        BEGIN TRANSACTION;

        DECLARE @cust INT =
            (SELECT id FROM dbo.USERS
             WHERE email=N'stiven@gmail.com' AND deleted_at IS NULL);
        DECLARE @adm INT =
            (SELECT id FROM dbo.USERS
             WHERE email=N'admin@gmail.com' AND deleted_at IS NULL);
        DECLARE @p4r INT =
            (SELECT id FROM dbo.PRODUCTS WHERE nama=N'Cetak Foto 4R');

        DECLARE @orderId INT;
        DECLARE @orderItemId INT;
        DECLARE @paymentId INT;

        IF @cust IS NULL OR @adm IS NULL OR @p4r IS NULL
            THROW 50003, 'Data customer, admin, atau produk tidak ditemukan.', 1;

        INSERT INTO dbo.ORDERS
        (nomor_pesanan,user_id,total_harga,status,metode_pengambilan)
        VALUES
        (N'XPO-20261107-0001',@cust,30000,N'dikemas',N'ambil');

        SET @orderId = SCOPE_IDENTITY();

        INSERT INTO dbo.ORDER_ITEMS
        (order_id,product_id,qty,harga_satuan)
        VALUES
        (@orderId,@p4r,10,3000);

        SET @orderItemId = SCOPE_IDENTITY();

        INSERT INTO dbo.PRINT_FILES
        (order_item_id,jenis_layanan,nama_asli,path_file,ukuran_byte,
         mime_type,ukuran_cetak,jenis_kertas,jumlah_cetak)
        VALUES
        (@orderItemId,N'cetak_foto_besar',N'liburan.jpg',
         N'prints/XPO-20261107-0001/contoh-1.jpg',2048000,
         N'image/jpeg',N'10R',N'glossy',1);

        INSERT INTO dbo.PAYMENTS
        (order_id,metode,jumlah,bukti_path,status,verified_by,verified_at)
        VALUES
        (@orderId,N'QRIS',30000,
         N'payments/XPO-20261107-0001/contoh-1.jpg',
         N'terverifikasi',@adm,SYSDATETIME());

        SET @paymentId = SCOPE_IDENTITY();

        INSERT INTO dbo.ORDER_STATUS_LOGS
        (order_id,status,catatan,updated_by)
        VALUES
        (@orderId,N'menunggu_pembayaran',N'Pesanan dibuat.',@cust),
        (@orderId,N'diterima',N'Pembayaran telah diverifikasi.',@adm),
        (@orderId,N'dikemas',N'Pesanan sedang dikemas.',@adm);

        INSERT INTO dbo.NOTIFICATIONS
        (user_id,order_id,pesan,sudah_dibaca)
        VALUES
        (@cust,@orderId,
         N'Pesanan XPO-20261107-0001 sedang dikemas.',0);

        INSERT INTO dbo.AUDIT_LOGS
        (user_id,action,target_table,target_id,metadata)
        VALUES
        (@adm,N'VERIFY_PAYMENT',N'PAYMENTS',@paymentId,
         N'{"description":"Pembayaran pesanan berhasil diverifikasi."}');

        COMMIT TRANSACTION;
        PRINT 'Seed transaksi berhasil.';
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH;
END
ELSE
    PRINT 'Data ORDERS sudah tersedia. Seed transaksi dilewati.';
GO

-- Lengkapi kolom baru pada transaksi lama.
UPDATE dbo.PRINT_FILES SET mime_type = N'image/jpeg'
WHERE mime_type IS NULL AND path_file LIKE N'%.jpg';
UPDATE dbo.PRINT_FILES SET mime_type = N'image/png'
WHERE mime_type IS NULL AND path_file LIKE N'%.png';
GO

-- =========================================================
-- 6. MEDIA (indeks objek MinIO)
-- =========================================================

-- Kategori
INSERT INTO dbo.MEDIA(entitas,entitas_id,bucket,object_key,nama_asli,mime_type,utama)
SELECT N'kategori', c.id, N'public', c.foto, c.nama, N'image/jpeg', 1
FROM dbo.CATEGORIES c
WHERE c.foto IS NOT NULL
  AND NOT EXISTS (
      SELECT 1 FROM dbo.MEDIA m
      WHERE m.entitas=N'kategori' AND m.entitas_id=c.id
        AND m.utama=1 AND m.deleted_at IS NULL
  );

-- Produk
INSERT INTO dbo.MEDIA(entitas,entitas_id,bucket,object_key,nama_asli,mime_type,utama)
SELECT N'produk', p.id, N'public', p.foto, p.nama, N'image/jpeg', 1
FROM dbo.PRODUCTS p
WHERE p.foto IS NOT NULL
  AND NOT EXISTS (
      SELECT 1 FROM dbo.MEDIA m
      WHERE m.entitas=N'produk' AND m.entitas_id=p.id
        AND m.utama=1 AND m.deleted_at IS NULL
  );

-- Portofolio
INSERT INTO dbo.MEDIA(entitas,entitas_id,bucket,object_key,nama_asli,mime_type,utama)
SELECT N'portofolio', pf.id, N'public', pf.foto, pf.judul, N'image/jpeg', 1
FROM dbo.PORTFOLIOS pf
WHERE pf.foto IS NOT NULL
  AND NOT EXISTS (
      SELECT 1 FROM dbo.MEDIA m
      WHERE m.entitas=N'portofolio' AND m.entitas_id=pf.id
        AND m.utama=1 AND m.deleted_at IS NULL
  );

-- Bukti pembayaran (privat)
INSERT INTO dbo.MEDIA(entitas,entitas_id,bucket,object_key,nama_asli,mime_type,utama)
SELECT N'pembayaran', pay.id, N'private', pay.bukti_path,
       CONCAT(N'bukti-', pay.order_id), N'image/jpeg', 1
FROM dbo.PAYMENTS pay
WHERE pay.bukti_path IS NOT NULL
  AND NOT EXISTS (
      SELECT 1 FROM dbo.MEDIA m
      WHERE m.entitas=N'pembayaran' AND m.entitas_id=pay.id
        AND m.utama=1 AND m.deleted_at IS NULL
  );

-- File cetak (privat)
INSERT INTO dbo.MEDIA(entitas,entitas_id,bucket,object_key,nama_asli,mime_type,utama)
SELECT N'print_file', f.id, N'private', f.path_file,
       f.nama_asli, f.mime_type, 1
FROM dbo.PRINT_FILES f
WHERE f.path_file IS NOT NULL
  AND NOT EXISTS (
      SELECT 1 FROM dbo.MEDIA m
      WHERE m.entitas=N'print_file' AND m.entitas_id=f.id
        AND m.utama=1 AND m.deleted_at IS NULL
  );

PRINT 'Seed MEDIA selesai.';
GO

-- =========================================================
-- 7. RINGKASAN DATA
-- =========================================================

SELECT N'USERS' AS nama_tabel, COUNT(*) AS jumlah_data FROM dbo.USERS
UNION ALL SELECT N'CATEGORIES', COUNT(*) FROM dbo.CATEGORIES
UNION ALL SELECT N'PRODUCTS', COUNT(*) FROM dbo.PRODUCTS
UNION ALL SELECT N'PORTFOLIOS', COUNT(*) FROM dbo.PORTFOLIOS
UNION ALL SELECT N'CART_ITEMS', COUNT(*) FROM dbo.CART_ITEMS
UNION ALL SELECT N'ORDERS', COUNT(*) FROM dbo.ORDERS
UNION ALL SELECT N'ORDER_ITEMS', COUNT(*) FROM dbo.ORDER_ITEMS
UNION ALL SELECT N'PRINT_FILES', COUNT(*) FROM dbo.PRINT_FILES
UNION ALL SELECT N'PAYMENTS', COUNT(*) FROM dbo.PAYMENTS
UNION ALL SELECT N'ORDER_STATUS_LOGS', COUNT(*) FROM dbo.ORDER_STATUS_LOGS
UNION ALL SELECT N'NOTIFICATIONS', COUNT(*) FROM dbo.NOTIFICATIONS
UNION ALL SELECT N'AUDIT_LOGS', COUNT(*) FROM dbo.AUDIT_LOGS
UNION ALL SELECT N'PASSWORD_RESET_TOKENS', COUNT(*) FROM dbo.PASSWORD_RESET_TOKENS
UNION ALL SELECT N'MEDIA', COUNT(*) FROM dbo.MEDIA;
GO

PRINT 'PROSES SEED DATABASE XPO SELESAI.';
GO
