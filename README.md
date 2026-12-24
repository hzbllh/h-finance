# H Finance v1

Versi pertama ialah **PWA installable untuk Android**, bukan APK native. Ia boleh ditambah ke Home Screen melalui Chrome selepas dihoskan menggunakan HTTPS.

## Kandungan v1
- Dashboard dan baki akaun asas berdasarkan snapshot 24 Disember 2026.
- Rekod transaksi wang masuk/keluar.
- Senarai hutang dan komitmen.
- Rekod kutipan CCG dan sasaran agihan.
- Simpanan setempat, eksport/import JSON.
- Asas Google OAuth + cloud backup Supabase (perlu konfigurasi).

## Jalankan untuk ujian
Gunakan local web server (contoh `python -m http.server 8000`) dan buka `http://localhost:8000`. Service worker dan pemasangan PWA memerlukan HTTPS atau localhost.

## Aktifkan Google login dan cloud
1. Cipta projek Supabase.
2. Dalam Authentication > Providers, aktifkan Google dan masukkan OAuth Client ID/Secret daripada Google Cloud Console.
3. Tetapkan URL callback Supabase dalam OAuth client Google.
4. Jalankan `supabase.sql` di SQL Editor.
5. Masukkan Project URL dan anon/publishable key dalam `config.js`.
6. Hoskan folder ini di hosting HTTPS. Tambah URL hosting ke Supabase Auth > URL Configuration (Site URL dan Redirect URLs).

**Jangan masukkan service_role key dalam aplikasi.** Jangan berkongsi fail backup JSON.

## Penting
- Data asal ialah snapshot, bukan sambungan bank automatik.
- Baki akaun dikemas kini melalui transaksi yang dimasukkan sendiri.
- Transaksi v1 mengubah baki akaun; hutang dan kutipan CCG disimpan sebagai rekod berasingan. Semakan silang manual diperlukan.
- Google login/cloud sync belum aktif sehingga langkah konfigurasi selesai.

## Import data permulaan peribadi
Fail `H_Finance_data_permualaan_private.json` disediakan berasingan. Import melalui Lain-lain > Import backup selepas app dibuka. **Jangan muat naik fail JSON peribadi ini ke hosting atau repositori awam.** Simpan ia pada telefon/tempat peribadi sahaja.
