import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:tb_srb/main.dart';

void main() {
  testWidgets('aplikasi langsung menampilkan halaman toko', (t) async {
    await t.pumpWidget(const TbSrb(halaman: Text('isi')));
    expect(find.text('isi'), findsOneWidget);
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
