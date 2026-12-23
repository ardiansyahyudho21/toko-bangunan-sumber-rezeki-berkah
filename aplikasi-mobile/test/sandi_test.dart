import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:local_auth/local_auth.dart';
import 'package:tb_srb/sandi_tersimpan.dart';

class KunciUji extends Fake implements LocalAuthentication {
  bool cocok = true;
  LocalAuthExceptionCode? galat;
  int dipindai = 0;

  @override
  Future<bool> isDeviceSupported() async => true;

  @override
  Future<bool> authenticate({
    required String localizedReason,
    Object? authMessages,
    bool biometricOnly = false,
    bool sensitiveTransaction = true,
    bool persistAcrossBackgrounding = false,
  }) async {
    dipindai++;
    if (galat case final g?) throw LocalAuthException(code: g);
    return cocok;
  }
}

void main() {
  late KunciUji kunci;
  late SandiTersimpan sandi;

  setUp(() {
    FlutterSecureStorage.setMockInitialValues({});
    kunci = KunciUji();
    sandi = SandiTersimpan(
      kunci: kunci,
      penyimpan: const FlutterSecureStorage(),
    );
  });

  test('tanpa sandi tersimpan tidak meminta pemindaian', () async {
    expect(await sandi.status(), {'bisa': true, 'ada': false});
    expect(await sandi.ambil(), {'status': 'kosong'});
    expect(kunci.dipindai, 0);
  });

  test('sandi hanya keluar setelah pemindaian cocok', () async {
    await sandi.simpan('contoh', 'rahasia-uji');
    expect((await sandi.status())['ada'], true);
    kunci.cocok = false;
    expect(await sandi.ambil(), {'status': 'gagal'});
    kunci.galat = LocalAuthExceptionCode.userCanceled;
    expect(await sandi.ambil(), {'status': 'batal'});
    kunci
      ..galat = null
      ..cocok = true;
    expect(await sandi.ambil(), {
      'status': 'ok',
      'username': 'contoh',
      'password': 'rahasia-uji',
    });
  });

  test('sandi yang dihapus tidak bisa dipakai lagi', () async {
    await sandi.simpan('contoh', 'rahasia-uji');
    await sandi.hapus();
    expect(await sandi.ambil(), {'status': 'kosong'});
  });
}
