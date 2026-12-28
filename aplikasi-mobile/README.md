# Aplikasi HP TB SRB

Aplikasi Flutter untuk Android dan iPhone. Isinya membuka situs TB SRB, jadi fitur dan datanya sama dengan versi web. Bedanya, file Excel dan nota dibuka lewat menu bagikan dan cetak bawaan HP, dan tautan WhatsApp langsung membuka aplikasinya.

| Keperluan | Perintah |
| --- | --- |
| Menguji | `flutter test` |
| Membuat aplikasi Android | `flutter build apk --release` (perlu Android SDK) |
| Membuat aplikasi iPhone | `flutter build ipa` (perlu Xcode dan akun Apple Developer) |

Kalau alamat situsnya berubah, tambahkan `--dart-define=ALAMAT=https://...` pada perintah di atas.
