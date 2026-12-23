# Aplikasi mobile TB SRB (Flutter)

Membuka TB SRB yang sama dengan versi web, jadi fitur dan datanya sama. Aplikasi menambahkan layar pembuka logo, unduhan Excel lewat menu bagikan HP, cetak nota lewat dialog cetak HP, dan pembukaan WhatsApp.

Masuk cepat: bila pengguna mencentang "Simpan sandi di HP ini", username dan password disimpan di Keychain (iPhone) atau Keystore (Android), lalu dibuka dengan Face ID, sidik jari, atau kunci layar HP.

- Uji: `flutter test`
- Rakit Android: `flutter build apk --release` (perlu Android SDK)
- Rakit iPhone: `flutter build ipa` (perlu Xcode dan akun Apple Developer)
- Ganti alamat server: tambahkan `--dart-define=ALAMAT=https://...`
