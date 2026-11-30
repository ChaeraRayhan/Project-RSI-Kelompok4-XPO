# Hak Akses Pengguna XPO

Dokumen ini merangkum apa yang bisa dilakukan setiap role, sesuai kode backend saat ini
(49 endpoint) dan TSD Bagian 3. Hak akses ditegakkan di API lewat `authenticate` +
`authorize(role)`. Menyembunyikan menu di frontend bukan pengamanan (AC-06).

Hierarki: **Super Admin > Admin > Customer**. Pengunjung tanpa login disebut **Publik**.

Akun (`USERS`: email, password, role, status) terpisah dari data orang:
Customer → `PELANGGAN`, Admin dan Super Admin → `PEGAWAI` (relasi one-to-one).

## Ringkasan

| Kemampuan | Publik | Customer | Admin | Super Admin |
|---|:-:|:-:|:-:|:-:|
| Lihat kategori, produk, portofolio | ✓ (tanpa harga) | ✓ (dengan harga) | ✓ | ✓ |
| Registrasi, login, lupa/reset password | ✓ | ✓ | ✓ | ✓ |
| Keranjang dan checkout | | ✓ | | ✓ |
| Upload foto cetak dan bukti bayar | | ✓ (pesanan sendiri) | | ✓ (pesanan sendiri) |
| Lihat pesanan | | Milik sendiri | Semua | Semua |
| Batalkan pesanan | | Milik sendiri, sampai `diterima` | Semua, sampai `dikemas` | Semua, sampai `dikemas` |
| Notifikasi | | ✓ | | ✓ |
| Profil sendiri (`/profile`) | | ✓ | | ✓ |
| Kelola kategori, produk, portofolio | | | ✓ | ✓ |
| Verifikasi pembayaran | | | ✓ | ✓ |
| Ubah status pesanan | | | ✓ | ✓ |
| Lihat file cetak / bukti bayar | | Milik sendiri | Semua | Semua |
| Kelola akun pengguna | | | | ✓ |
| Audit log dan dashboard sistem | | | | ✓ |

## 1. Customer

Akun dibuat sendiri lewat registrasi (role otomatis `customer`).

**Akun**
- Registrasi, login, logout, lupa password, reset password.
- Lihat dan ubah profil sendiri (nama, no. HP, alamat), ganti password (wajib password lama).

**Belanja**
- Lihat katalog produk dengan harga (tanpa login harga tampil `null`), detail produk, kategori, portofolio.
- Keranjang: tambah, ubah jumlah, hapus item. Jumlah tidak boleh melebihi stok (409 `ERR-PSN-01`).
  Produk yang sudah diarsipkan tidak bisa ditambahkan.
- Checkout dari keranjang dengan metode `kirim` (alamat wajib) atau `ambil`.
  Stok langsung dikurangi, keranjang dikosongkan.

**Pesanan miliknya sendiri**
- Lihat daftar, detail, dan riwayat status (tracking).
- Upload foto/stiker untuk dicetak saat status `menunggu_pembayaran` atau `diterima` (maks 20 file per item).
- Upload bukti pembayaran (QRIS/transfer) saat `menunggu_pembayaran`. Upload ulang mengganti
  bukti yang masih menunggu verifikasi. Setelah ditolak, customer bisa upload lagi.
- Batalkan pesanan (alasan wajib) hanya saat `menunggu_pembayaran` atau `diterima`.
  Jika sudah lunas, pengembalian dana diproses manual (`perluRefund: true`).
- Lihat file cetak dan bukti bayarnya sendiri lewat URL bertanda tangan (300 detik).
- Lihat notifikasi dan tandai sudah dibaca.

**Tidak bisa:** mengelola katalog, melihat pesanan orang lain, memverifikasi pembayaran,
mengubah status pesanan, mengakses menu admin.

## 2. Admin

Akun dibuat oleh Super Admin. Admin adalah staf operasional toko.

**Katalog**
- Tambah, ubah, hapus kategori. Kategori yang masih dipakai produk/portofolio tidak bisa dihapus.
- Tambah, ubah, hapus produk (gambar wajib saat tambah, JPG/PNG maks 2 MB, nama unik, harga > 0, stok 0–9999).
  Produk yang pernah dipesan tidak dihapus permanen, tetapi diarsipkan dan hilang dari katalog.
- Tambah, ubah, hapus portofolio (gambar maks 10 MB).

**Operasional pesanan**
- Lihat semua pesanan, detail, dan tracking.
- Lihat daftar pembayaran (default yang `menunggu`), buka bukti bayar.
- Verifikasi pembayaran (`terverifikasi` → pesanan otomatis `diterima`) atau tolak (alasan wajib).
- Ubah status pesanan mengikuti alur:
  `menunggu_pembayaran → diterima → dikemas → dikirim / siap_diambil → selesai`.
  Pesanan yang belum lunas ditolak (409 `ERR-STS-03`). Setiap perubahan membuat notifikasi ke customer.
- Batalkan pesanan siapa pun sampai status `dikemas` (alasan wajib, stok dikembalikan).
- Buka file cetak semua pesanan (tercatat `DATA_EXPORTED` di audit log).

**Tidak bisa:** belanja (keranjang/checkout), mengakses `/profile` dan notifikasi,
mengelola akun pengguna, melihat audit log dan dashboard sistem.
Profil Admin diubah oleh Super Admin.

## 3. Super Admin

Memiliki semua hak Admin, ditambah pengelolaan sistem. Super Admin juga bisa bertransaksi
seperti Customer (keranjang, checkout, pembayaran, profil, notifikasi) untuk pesanannya sendiri.

**Pengelolaan akun**
- Lihat semua akun (filter role, status, pencarian).
- Buat akun Admin baru (role otomatis `admin`).
- Ubah profil Admin/Super Admin, termasuk ganti password dan role. Wajib verifikasi ulang
  email + password Super Admin (`ERR-ADM-01`). Super Admin terakhir tidak bisa diturunkan (`ERR-ADM-04`).
- Blokir/aktifkan dan hapus (soft delete) akun Customer dan Admin, alasan wajib.
  Akun sendiri dan akun Super Admin lain tidak bisa diblokir/dihapus (`ERR-ACC-04`).
  Akun yang diblokir langsung ditolak pada request berikutnya.

**Pemantauan**
- Lihat audit log (filter tanggal, user, aktivitas).
- Lihat dashboard sistem (status server, database, ringkasan pesanan, pengguna, stok).

## Aturan kepemilikan data

| Data | Customer | Admin / Super Admin |
|---|---|---|
| Pesanan, detail, tracking | Hanya `user_id` miliknya (lainnya 404) | Semua |
| Keranjang, notifikasi | Hanya miliknya | Admin tidak punya akses; Super Admin miliknya |
| File cetak, bukti bayar | Hanya pesanan miliknya | Semua, tercatat `DATA_EXPORTED` |
| Upload file/bukti, checkout | Hanya pesanan miliknya | Super Admin hanya pesanan miliknya |

Percobaan akses dengan role yang salah dibalas 403 `ERR-AUTH-02` dan dicatat sebagai `AKSES_DITOLAK`.
