-- =========================================================
-- 04_SEED_MINEWORLD.SQL
-- Data contoh 18 tabel miniworld (kebutuhan SMBD)
-- Tidak dipakai oleh 49 endpoint RSI; hanya untuk demonstrasi
-- relasi, laporan, dan ERD.
-- Idempoten: aman dijalankan berulang.
-- =========================================================

USE xpo_db;
GO

SET NOCOUNT ON;
GO

-- =========================================================
-- 1. PERUSAHAAN
-- =========================================================

IF NOT EXISTS (SELECT 1 FROM dbo.PERUSAHAAN WHERE nama_perusahaan=N'XPO Studio')
    INSERT INTO dbo.PERUSAHAAN(nama_perusahaan,npwp,alamat,no_hp,email,logo)
    VALUES(N'XPO Studio',N'01.234.567.8-901.000',
           N'Jl. Diponegoro No. 10, Salatiga',N'081200000001',
           N'halo@xpostudio.id',N'perusahaan/logo-xpo.png');

DECLARE @perusahaanId INT =
    (SELECT id FROM dbo.PERUSAHAAN WHERE nama_perusahaan=N'XPO Studio');

-- =========================================================
-- 2. PEGAWAI (akun USERS opsional: Budi tidak punya akun login)
-- =========================================================

DECLARE @userAdmin INT =
    (SELECT id FROM dbo.USERS WHERE email=N'admin@gmail.com' AND deleted_at IS NULL);
DECLARE @userSuper INT =
    (SELECT id FROM dbo.USERS WHERE email=N'superadmin@gmail.com' AND deleted_at IS NULL);

-- Baris PEGAWAI untuk akun admin/super admin dibuat di 03-seed.sql.
-- Di sini detail kepegawaiannya dilengkapi.
UPDATE dbo.PEGAWAI
SET tanggal_lahir = '1995-04-12', level_pegawai = N'Administrator',
    spesialisasi = N'Operasional', perusahaan_id = @perusahaanId,
    foto = N'pegawai/admin.jpg'
WHERE user_id = @userAdmin;

UPDATE dbo.PEGAWAI
SET tanggal_lahir = '1993-09-21', level_pegawai = N'Manajer',
    spesialisasi = N'Manajemen', perusahaan_id = @perusahaanId,
    foto = N'pegawai/superadmin.jpg'
WHERE user_id = @userSuper;

IF NOT EXISTS (SELECT 1 FROM dbo.PEGAWAI WHERE nama=N'Budi Fotografer')
    INSERT INTO dbo.PEGAWAI
    (nama,tanggal_lahir,no_hp,alamat,tanggal_masuk,status,
     level_pegawai,spesialisasi,perusahaan_id,foto)
    VALUES
    (N'Budi Fotografer','1998-02-14',N'081298765432',N'Salatiga',
     '2025-03-01',N'aktif',N'Staf',N'Fotografi',
     @perusahaanId,N'pegawai/budi.jpg');

DECLARE @pegawaiBudi INT =
    (SELECT id FROM dbo.PEGAWAI WHERE nama=N'Budi Fotografer');

-- =========================================================
-- 3. PELANGGAN (profil miniworld untuk akun customer)
-- =========================================================

DECLARE @userStiven INT =
    (SELECT id FROM dbo.USERS WHERE email=N'stiven@gmail.com' AND deleted_at IS NULL);
DECLARE @userOlivia INT =
    (SELECT id FROM dbo.USERS WHERE email=N'olivia@gmail.com' AND deleted_at IS NULL);

-- Baris PELANGGAN dibuat di 03-seed.sql (wajib untuk setiap akun customer).
UPDATE dbo.PELANGGAN
SET catatan = N'Pelanggan langganan cetak foto keluarga.'
WHERE user_id = @userStiven AND catatan IS NULL;

UPDATE dbo.PELANGGAN
SET catatan = N'Pelanggan pas foto dan stiker.'
WHERE user_id = @userOlivia AND catatan IS NULL;

-- =========================================================
-- 4. MITRA, KONTRAK, EKSPEDISI
-- =========================================================

IF NOT EXISTS (SELECT 1 FROM dbo.MITRA WHERE nama_mitra=N'PT Kertas Nusantara')
    INSERT INTO dbo.MITRA
    (nama_mitra,jenis_mitra,nama_kontak,no_hp,email,alamat,status,
     perusahaan_id,logo)
    VALUES
    (N'PT Kertas Nusantara',N'supplier',N'Rina',N'081300000001',
     N'sales@kertasnusantara.id',N'Semarang',N'aktif',
     NULL,N'mitra/kertas-nusantara.png');

IF NOT EXISTS (SELECT 1 FROM dbo.MITRA WHERE nama_mitra=N'JNE Salatiga')
    INSERT INTO dbo.MITRA
    (nama_mitra,jenis_mitra,nama_kontak,no_hp,email,alamat,status,
     perusahaan_id,logo)
    VALUES
    (N'JNE Salatiga',N'ekspedisi',N'Andi',N'081300000002',
     N'cs@jne.co.id',N'Salatiga',N'aktif',
     @perusahaanId,N'mitra/jne.png');

DECLARE @mitraSupplier INT =
    (SELECT id FROM dbo.MITRA WHERE nama_mitra=N'PT Kertas Nusantara');
DECLARE @mitraEkspedisi INT =
    (SELECT id FROM dbo.MITRA WHERE nama_mitra=N'JNE Salatiga');

IF NOT EXISTS (SELECT 1 FROM dbo.KONTRAK_MITRA WHERE nomor_kontrak=N'KTR-2026-001')
    INSERT INTO dbo.KONTRAK_MITRA
    (mitra_id,nomor_kontrak,jenis_layanan,tanggal_mulai,tanggal_berakhir,
     nilai_kontrak,status,keterangan)
    VALUES
    (@mitraSupplier,N'KTR-2026-001',N'Pasokan kertas foto',
     '2026-01-01','2026-12-31',24000000,N'aktif',
     N'Kontrak pasokan kertas glossy dan vinyl.');

IF NOT EXISTS (SELECT 1 FROM dbo.EKSPEDISI WHERE nama_ekspedisi=N'JNE')
    INSERT INTO dbo.EKSPEDISI(nama_ekspedisi,no_hp,email,alamat,mitra_id)
    VALUES(N'JNE',N'081300000002',N'cs@jne.co.id',N'Salatiga',@mitraEkspedisi);

DECLARE @ekspedisiJne INT =
    (SELECT id FROM dbo.EKSPEDISI WHERE nama_ekspedisi=N'JNE');

-- =========================================================
-- 5. GUDANG, BAHAN, STOK, MUTASI
-- =========================================================

IF NOT EXISTS (SELECT 1 FROM dbo.GUDANG WHERE nama_gudang=N'Gudang Utama')
    INSERT INTO dbo.GUDANG(nama_gudang,lokasi,keterangan,perusahaan_id)
    VALUES(N'Gudang Utama',N'Salatiga',N'Gudang bahan cetak.',@perusahaanId);

DECLARE @gudangUtama INT =
    (SELECT id FROM dbo.GUDANG WHERE nama_gudang=N'Gudang Utama');

IF NOT EXISTS (SELECT 1 FROM dbo.BAHAN WHERE nama_bahan=N'Kertas Glossy 230gsm')
    INSERT INTO dbo.BAHAN
    (nama_bahan,satuan,stok_minimum,keterangan,harga_satuan,supplier_mitra_id)
    VALUES
    (N'Kertas Glossy 230gsm',N'lembar',50,N'Bahan cetak foto.',
     2500,@mitraSupplier);

DECLARE @bahanGlossy INT =
    (SELECT id FROM dbo.BAHAN WHERE nama_bahan=N'Kertas Glossy 230gsm');

IF NOT EXISTS (SELECT 1 FROM dbo.STOK_GUDANG
               WHERE gudang_id=@gudangUtama AND bahan_id=@bahanGlossy)
    INSERT INTO dbo.STOK_GUDANG(gudang_id,bahan_id,kuantitas)
    VALUES(@gudangUtama,@bahanGlossy,120);

DECLARE @stokGlossy INT =
    (SELECT id FROM dbo.STOK_GUDANG
     WHERE gudang_id=@gudangUtama AND bahan_id=@bahanGlossy);

IF NOT EXISTS (SELECT 1 FROM dbo.MUTASI_STOK
               WHERE stok_gudang_id=@stokGlossy AND referensi=N'PO-2026-001')
    INSERT INTO dbo.MUTASI_STOK
    (stok_gudang_id,pegawai_id,jenis_mutasi,kuantitas,referensi,keterangan)
    VALUES
    (@stokGlossy,@pegawaiBudi,N'masuk',120,N'PO-2026-001',
     N'Penerimaan kertas dari supplier.');

-- =========================================================
-- 6. ASET
-- =========================================================

IF NOT EXISTS (SELECT 1 FROM dbo.ASET WHERE nama_aset=N'Printer Epson SureColor')
    INSERT INTO dbo.ASET
    (nama_aset,kategori,tanggal_perolehan,nilai_perolehan,nilai_buku,
     kondisi,status,keterangan,perusahaan_id,gudang_id,
     umur_ekonomis_bulan,penyusutan_per_bulan)
    VALUES
    (N'Printer Epson SureColor',N'Peralatan Cetak','2025-02-10',
     18000000,15000000,N'baik',N'aktif',N'Printer foto ukuran besar.',
     @perusahaanId,@gudangUtama,60,250000);

-- =========================================================
-- 7. PESANAN KIRIM + PROSES_PENGIRIMAN
-- =========================================================

IF NOT EXISTS (SELECT 1 FROM dbo.ORDERS WHERE nomor_pesanan=N'XPO-20261107-0002')
BEGIN
    DECLARE @prod10r INT =
        (SELECT id FROM dbo.PRODUCTS WHERE nama=N'Cetak Foto 10R');
    DECLARE @adminId INT =
        (SELECT id FROM dbo.USERS WHERE email=N'admin@gmail.com' AND deleted_at IS NULL);
    DECLARE @orderKirim INT;

    IF @userStiven IS NOT NULL AND @prod10r IS NOT NULL
    BEGIN
        INSERT INTO dbo.ORDERS
        (nomor_pesanan,user_id,total_harga,status,metode_pengambilan,alamat_kirim)
        VALUES
        (N'XPO-20261107-0002',@userStiven,15000,N'dikirim',N'kirim',
         N'Jl. Diponegoro No. 12, Salatiga');

        SET @orderKirim = SCOPE_IDENTITY();

        INSERT INTO dbo.ORDER_ITEMS(order_id,product_id,qty,harga_satuan)
        VALUES(@orderKirim,@prod10r,1,15000);

        INSERT INTO dbo.PAYMENTS
        (order_id,metode,jumlah,bukti_path,status,verified_by,verified_at)
        VALUES
        (@orderKirim,N'transfer',15000,
         N'payments/XPO-20261107-0002/contoh-1.jpg',
         N'terverifikasi',@adminId,SYSDATETIME());

        INSERT INTO dbo.ORDER_STATUS_LOGS(order_id,status,catatan,updated_by)
        VALUES
        (@orderKirim,N'menunggu_pembayaran',N'Pesanan dibuat.',@userStiven),
        (@orderKirim,N'diterima',N'Pembayaran terverifikasi.',@adminId),
        (@orderKirim,N'dikemas',N'Pesanan dikemas.',@adminId),
        (@orderKirim,N'dikirim',N'Pesanan diserahkan ke ekspedisi.',@adminId);

        INSERT INTO dbo.NOTIFICATIONS(user_id,order_id,pesan,sudah_dibaca)
        VALUES(@userStiven,@orderKirim,
               N'Pesanan XPO-20261107-0002 sedang dikirim.',0);
    END
END

DECLARE @orderKirimId INT =
    (SELECT id FROM dbo.ORDERS WHERE nomor_pesanan=N'XPO-20261107-0002');
DECLARE @ekspedisiJne2 INT =
    (SELECT id FROM dbo.EKSPEDISI WHERE nama_ekspedisi=N'JNE');

IF @orderKirimId IS NOT NULL
   AND NOT EXISTS (SELECT 1 FROM dbo.PROSES_PENGIRIMAN WHERE order_id=@orderKirimId)
    INSERT INTO dbo.PROSES_PENGIRIMAN
    (order_id,ekspedisi_id,nomor_resi,tanggal_kirim,tanggal_terima,
     status,alamat_tujuan,keterangan,ongkir)
    VALUES
    (@orderKirimId,@ekspedisiJne2,N'JNE-20261107-0001',
     '2026-11-07 10:00:00',NULL,N'dalam_perjalanan',
     N'Jl. Diponegoro No. 12, Salatiga',N'Paket dalam perjalanan.',9000);

-- =========================================================
-- 8. CUTI & PENGGAJIAN
-- =========================================================

IF NOT EXISTS (SELECT 1 FROM dbo.CUTI
               WHERE pegawai_id=@pegawaiBudi AND tanggal_mulai='2026-12-01')
    INSERT INTO dbo.CUTI
    (pegawai_id,tanggal_mulai,tanggal_selesai,jenis_cuti,status,alasan)
    VALUES
    (@pegawaiBudi,'2026-12-01','2026-12-03',N'Cuti tahunan',
     N'disetujui',N'Keperluan keluarga.');

IF NOT EXISTS (SELECT 1 FROM dbo.PENGGAJIAN
               WHERE pegawai_id=@pegawaiBudi AND periode='2026-11')
    INSERT INTO dbo.PENGGAJIAN
    (pegawai_id,periode,gaji_pokok,tunjangan,potongan_pajak,
     potongan_lain,gaji_bersih,tanggal_bayar,status)
    VALUES
    (@pegawaiBudi,'2026-11',3000000,500000,100000,50000,
     3350000,'2026-11-30',N'dibayar');

-- =========================================================
-- 9. PENGATURAN KEUANGAN, JURNAL, PAJAK
-- =========================================================

IF NOT EXISTS (SELECT 1 FROM dbo.PENGATURAN_KEUANGAN
               WHERE nama_pengaturan=N'PPN')
    INSERT INTO dbo.PENGATURAN_KEUANGAN
    (nama_pengaturan,nilai,tanggal_berlaku,keterangan)
    VALUES(N'PPN',N'11','2026-01-01',N'Tarif PPN 11 persen.');

DECLARE @pengaturanPpn INT =
    (SELECT id FROM dbo.PENGATURAN_KEUANGAN WHERE nama_pengaturan=N'PPN');

IF NOT EXISTS (SELECT 1 FROM dbo.JURNAL WHERE nomor_referensi=N'JU-2026-11-001')
BEGIN
    DECLARE @jurnalId INT;

    INSERT INTO dbo.JURNAL
    (tanggal,nomor_referensi,keterangan,sumber_transaksi,status,perusahaan_id)
    VALUES
    ('2026-11-30',N'JU-2026-11-001',N'Penjualan November 2026.',
     N'penjualan',N'posted',@perusahaanId);

    SET @jurnalId = SCOPE_IDENTITY();

    INSERT INTO dbo.DETAIL_JURNAL(jurnal_id,nama_akun,debit,kredit,keterangan)
    VALUES
    (@jurnalId,N'Kas',1000000,0,N'Penerimaan kas.'),
    (@jurnalId,N'Pendapatan Penjualan',0,1000000,N'Pendapatan usaha.');

    IF NOT EXISTS (SELECT 1 FROM dbo.PAJAK
                   WHERE perusahaan_id=@perusahaanId
                     AND jenis_pajak=N'PPN' AND masa_pajak='2026-11')
        INSERT INTO dbo.PAJAK
        (perusahaan_id,jenis_pajak,masa_pajak,dasar_pengenaan,tarif,
         jumlah_pajak,tanggal_setor,status,keterangan,
         pengaturan_keuangan_id,jurnal_id)
        VALUES
        (@perusahaanId,N'PPN','2026-11',1000000,11,110000,
         NULL,N'belum_dibayar',N'PPN keluaran November.',
         @pengaturanPpn,@jurnalId);
END
GO

-- =========================================================
-- 10. RINGKASAN MINEWORLD
-- =========================================================

SELECT N'PELANGGAN' AS nama_tabel, COUNT(*) AS jumlah_data FROM dbo.PELANGGAN
UNION ALL SELECT N'PEGAWAI', COUNT(*) FROM dbo.PEGAWAI
UNION ALL SELECT N'PERUSAHAAN', COUNT(*) FROM dbo.PERUSAHAAN
UNION ALL SELECT N'MITRA', COUNT(*) FROM dbo.MITRA
UNION ALL SELECT N'KONTRAK_MITRA', COUNT(*) FROM dbo.KONTRAK_MITRA
UNION ALL SELECT N'EKSPEDISI', COUNT(*) FROM dbo.EKSPEDISI
UNION ALL SELECT N'ASET', COUNT(*) FROM dbo.ASET
UNION ALL SELECT N'GUDANG', COUNT(*) FROM dbo.GUDANG
UNION ALL SELECT N'BAHAN', COUNT(*) FROM dbo.BAHAN
UNION ALL SELECT N'STOK_GUDANG', COUNT(*) FROM dbo.STOK_GUDANG
UNION ALL SELECT N'MUTASI_STOK', COUNT(*) FROM dbo.MUTASI_STOK
UNION ALL SELECT N'PROSES_PENGIRIMAN', COUNT(*) FROM dbo.PROSES_PENGIRIMAN
UNION ALL SELECT N'CUTI', COUNT(*) FROM dbo.CUTI
UNION ALL SELECT N'PENGGAJIAN', COUNT(*) FROM dbo.PENGGAJIAN
UNION ALL SELECT N'PENGATURAN_KEUANGAN', COUNT(*) FROM dbo.PENGATURAN_KEUANGAN
UNION ALL SELECT N'JURNAL', COUNT(*) FROM dbo.JURNAL
UNION ALL SELECT N'PAJAK', COUNT(*) FROM dbo.PAJAK
UNION ALL SELECT N'DETAIL_JURNAL', COUNT(*) FROM dbo.DETAIL_JURNAL;
GO

PRINT 'SEED MINEWORLD XPO SELESAI.';
GO
