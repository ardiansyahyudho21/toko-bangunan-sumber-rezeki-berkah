import 'package:flutter/services.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:local_auth/local_auth.dart';

/// Sandi satu akun di penyimpanan aman HP (Keychain / Keystore).
/// Sandi hanya diberikan setelah Face ID, sidik jari, atau kunci layar HP cocok.
class SandiTersimpan {
  SandiTersimpan({LocalAuthentication? kunci, FlutterSecureStorage? penyimpan})
    : _kunci = kunci ?? LocalAuthentication(),
      _penyimpan =
          penyimpan ??
          const FlutterSecureStorage(
            iOptions: IOSOptions(
              accessibility: KeychainAccessibility.unlocked_this_device,
            ),
          );

  static const _nama = 'srb_username', _sandi = 'srb_password';
  final LocalAuthentication _kunci;
  final FlutterSecureStorage _penyimpan;

  Future<Map<String, bool>> status() async {
    try {
      return {
        'bisa': await _kunci.isDeviceSupported(),
        'ada': await _penyimpan.containsKey(key: _sandi),
      };
    } on PlatformException {
      return {'bisa': false, 'ada': false};
    }
  }

  Future<bool> simpan(String username, String password) async {
    if (username.isEmpty || password.isEmpty) return false;
    await _penyimpan.write(key: _nama, value: username);
    await _penyimpan.write(key: _sandi, value: password);
    return true;
  }

  Future<bool> hapus() async {
    await _penyimpan.delete(key: _sandi);
    await _penyimpan.delete(key: _nama);
    return true;
  }

  Future<Map<String, String>> ambil() async {
    if (!await _penyimpan.containsKey(key: _sandi)) return {'status': 'kosong'};
    try {
      final cocok = await _kunci.authenticate(
        localizedReason: 'Pindai untuk masuk ke TB SRB',
        persistAcrossBackgrounding: true,
      );
      if (!cocok) return {'status': 'gagal'};
    } on LocalAuthException catch (e) {
      return {
        'status': switch (e.code) {
          LocalAuthExceptionCode.userCanceled ||
          LocalAuthExceptionCode.systemCanceled => 'batal',
          _ => 'gagal',
        },
      };
    }
    final username = await _penyimpan.read(key: _nama);
    final password = await _penyimpan.read(key: _sandi);
    if (username == null || password == null) return {'status': 'kosong'};
    return {'status': 'ok', 'username': username, 'password': password};
  }
}
