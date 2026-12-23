import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:tb_srb/main.dart';

void main() {
  testWidgets('logo pembuka memudar setelah halaman siap', (t) async {
    late VoidCallback siap;
    await t.pumpWidget(
      TbSrb(
        halaman: (s) {
          siap = s;
          return const Text('isi', textDirection: TextDirection.ltr);
        },
      ),
    );
    expect(find.byKey(const Key('pembuka')), findsOneWidget);
    siap();
    await t.pump(const Duration(milliseconds: 1000));
    expect(
      find.byKey(const Key('pembuka')),
      findsOneWidget,
      reason: 'logo tampil minimal 1,4 detik',
    );
    await t.pump(const Duration(milliseconds: 500));
    await t.pumpAndSettle();
    expect(find.byKey(const Key('pembuka')), findsNothing);
    expect(find.text('isi'), findsOneWidget);
    await t.pump(const Duration(seconds: 8));
  });

  testWidgets('sambungan lambat tidak menahan layar pembuka', (t) async {
    await t.pumpWidget(TbSrb(halaman: (_) => const SizedBox()));
    await t.pump(const Duration(seconds: 7));
    expect(find.byKey(const Key('pembuka')), findsOneWidget);
    await t.pump(const Duration(seconds: 1));
    await t.pumpAndSettle();
    expect(find.byKey(const Key('pembuka')), findsNothing);
  });

  testWidgets('tombol coba lagi berfungsi', (t) async {
    var n = 0;
    await t.pumpWidget(
      MaterialApp(
        home: Scaffold(body: TidakTersambung(cobaLagi: () => n++)),
      ),
    );
    await t.tap(find.text('Coba lagi'));
    expect(n, 1);
  });

  test('hanya alamat toko yang dibuka di dalam aplikasi', () {
    expect(milikToko(Uri.parse('${alamat}kasir.html')), isTrue);
    expect(milikToko(Uri.parse('https://wa.me/62')), isFalse);
    expect(milikToko(Uri.parse(alamat.replaceFirst('https', 'http'))), isFalse);
    expect(milikToko(Uri.parse('https://tb-srb.contoh.com/')), isFalse);
    expect(milikToko(null), isFalse);
  });

  test('nama berkas unduhan aman', () {
    expect(namaAman('../../a/BON 23-12.xlsx'), 'BON 23-12.xlsx');
    expect(namaAman('..'), 'unduhan');
  });
}
