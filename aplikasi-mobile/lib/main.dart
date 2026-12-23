import 'dart:async';
import 'dart:collection';
import 'dart:convert';
import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_inappwebview/flutter_inappwebview.dart';
import 'package:path_provider/path_provider.dart';
import 'package:share_plus/share_plus.dart';
import 'package:url_launcher/url_launcher.dart';

import 'sandi_tersimpan.dart';

/// Alamat TB SRB. Bisa diganti saat merakit: --dart-define=ALAMAT=https://...
const alamat = String.fromEnvironment(
  'ALAMAT',
  defaultValue:
      'https://tb-srb.toko-bangunan-sumber-rezeki-berkah.workers.dev/',
);
const latar = Color(0xFFEEF5FD);

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  final jembatan = await rootBundle.loadString('assets/jembatan.js');
  runApp(
    TbSrb(
      halaman: (siap) => HalamanToko(jembatan: jembatan, siap: siap),
    ),
  );
}

/// Halaman milik toko sendiri; selain ini dibuka di aplikasi lain.
bool milikToko(Uri? u) {
  final toko = Uri.parse(alamat);
  return u != null &&
      u.scheme == toko.scheme &&
      u.host == toko.host &&
      u.port == toko.port;
}

/// Nama berkas aman: tanpa folder dan tanpa karakter khusus.
String namaAman(String nama) {
  final n = nama
      .split(RegExp(r'[\\/]'))
      .last
      .replaceAll(RegExp(r'[^A-Za-z0-9 ._()-]'), '_')
      .replaceFirst(RegExp(r'^\.+'), '')
      .trim();
  return n.isEmpty ? 'unduhan' : n;
}

class TbSrb extends StatelessWidget {
  const TbSrb({super.key, required this.halaman});

  final Widget Function(VoidCallback siap) halaman;

  @override
  Widget build(BuildContext context) => MaterialApp(
    title: 'TB SRB',
    debugShowCheckedModeBanner: false,
    theme: ThemeData(
      colorScheme: ColorScheme.fromSeed(seedColor: const Color(0xFF0066D6)),
      scaffoldBackgroundColor: latar,
    ),
    home: Pembuka(halaman: halaman),
  );
}

/// Layar pembuka: logo muncul perlahan, lalu memudar ke aplikasi setelah halaman siap.
class Pembuka extends StatefulWidget {
  const Pembuka({super.key, required this.halaman});

  final Widget Function(VoidCallback siap) halaman;

  @override
  State<Pembuka> createState() => _PembukaState();
}

class _PembukaState extends State<Pembuka> with SingleTickerProviderStateMixin {
  late final _logo = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 700),
  )..forward();
  late final Widget _isi = widget.halaman(_halamanSiap);
  Timer? _minimal, _batas;
  bool _cukup = false, _siap = false, _hilang = false, _selesai = false;

  @override
  void initState() {
    super.initState();
    _minimal = Timer(const Duration(milliseconds: 1400), () {
      _cukup = true;
      _periksa();
    });
    // Sambungan lambat: layar pembuka tetap ditutup supaya pengguna melihat keadaannya.
    _batas = Timer(const Duration(seconds: 8), _halamanSiap);
  }

  void _halamanSiap() {
    _siap = true;
    _periksa();
  }

  void _periksa() {
    if (mounted && _cukup && _siap && !_hilang) setState(() => _hilang = true);
  }

  @override
  void dispose() {
    _minimal?.cancel();
    _batas?.cancel();
    _logo.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => Stack(
    children: [
      _isi,
      if (!_selesai)
        IgnorePointer(
          ignoring: _hilang,
          child: AnimatedOpacity(
            key: const Key('pembuka'),
            opacity: _hilang ? 0 : 1,
            duration: const Duration(milliseconds: 500),
            onEnd: () => setState(() => _selesai = true),
            child: ColoredBox(
              color: Colors.white,
              child: Center(
                child: FadeTransition(
                  opacity: _logo,
                  child: ScaleTransition(
                    scale: Tween(begin: .92, end: 1.0).animate(
                      CurvedAnimation(parent: _logo, curve: Curves.easeOut),
                    ),
                    child: Image.asset('assets/logo-srb.png', width: 200),
                  ),
                ),
              ),
            ),
          ),
        ),
    ],
  );
}

class HalamanToko extends StatefulWidget {
  const HalamanToko({super.key, required this.jembatan, required this.siap});

  final String jembatan;
  final VoidCallback siap;

  @override
  State<HalamanToko> createState() => _HalamanTokoState();
}

class _HalamanTokoState extends State<HalamanToko> {
  InAppWebViewController? _web;
  HeadlessInAppWebView? _pencetak;
  final _sandi = SandiTersimpan();
  bool _gagal = false;

  void _pesan(String teks) {
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(teks)));
  }

  Future<void> _bukaLuar(Uri u) async {
    if (!const {
      'https',
      'http',
      'tel',
      'mailto',
      'whatsapp',
    }.contains(u.scheme))
      return;
    if (!await launchUrl(u, mode: LaunchMode.externalApplication)) {
      _pesan('Tidak ada aplikasi untuk membuka tautan ini.');
    }
  }

  Future<void> _unduh(List<dynamic> a) async {
    try {
      final berkas = File(
        '${(await getTemporaryDirectory()).path}/${namaAman('${a[0]}')}',
      );
      await berkas.writeAsBytes(base64Decode('${a[2]}'), flush: true);
      final jenis = '${a[1]}'.split(';').first;
      await SharePlus.instance.share(
        ShareParams(
          files: [XFile(berkas.path, mimeType: jenis.isEmpty ? null : jenis)],
        ),
      );
    } catch (_) {
      _pesan('Berkas gagal disimpan. Coba lagi.');
    }
  }

  Future<void> _cetak(String html) async {
    await _pencetak?.dispose();
    _pencetak = HeadlessInAppWebView(
      initialData: InAppWebViewInitialData(data: html, baseUrl: WebUri(alamat)),
      onLoadStop: (c, _) => c.printCurrentPage(),
    );
    await _pencetak!.run();
  }

  void _pasangPenghubung(InAppWebViewController c) {
    _web = c;
    void daftar(
      String nama,
      Future<Object?> Function(List<dynamic>) kerja,
    ) => c.addJavaScriptHandler(
      handlerName: nama,
      callback: (a) async {
        if (!milikToko(await c.getUrl())) return null;
        final hasil = await kerja(a);
        // Halaman bisa berpindah selama menunggu (mis. saat memindai wajah).
        return milikToko(await c.getUrl()) ? hasil : null;
      },
    );
    daftar('unduh', (a) async {
      await _unduh(a);
      return null;
    });
    daftar('cetak', (a) async {
      await _cetak('${a[0]}');
      return null;
    });
    daftar('sandiStatus', (_) => _sandi.status());
    daftar('sandiSimpan', (a) => _sandi.simpan('${a[0]}', '${a[1]}'));
    daftar('sandiAmbil', (_) => _sandi.ambil());
    daftar('sandiHapus', (_) => _sandi.hapus());
    daftar('buka', (a) async {
      final u = Uri.tryParse('${a[0]}');
      if (u == null) return null;
      milikToko(u)
          ? await c.loadUrl(urlRequest: URLRequest(url: WebUri.uri(u)))
          : await _bukaLuar(u);
      return null;
    });
  }

  Future<void> _kembali() async {
    if (await _web?.canGoBack() ?? false) {
      await _web!.goBack();
    } else {
      await SystemNavigator.pop();
    }
  }

  @override
  void dispose() {
    _pencetak?.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => PopScope(
    canPop: false,
    onPopInvokedWithResult: (sudah, _) {
      if (!sudah) _kembali();
    },
    child: Scaffold(
      body: SafeArea(
        child: Stack(
          children: [
            InAppWebView(
              initialUrlRequest: URLRequest(url: WebUri(alamat)),
              initialUserScripts: UnmodifiableListView([
                UserScript(
                  source: widget.jembatan,
                  injectionTime: UserScriptInjectionTime.AT_DOCUMENT_START,
                ),
              ]),
              initialSettings: InAppWebViewSettings(
                useShouldOverrideUrlLoading: true,
                supportZoom: false,
                transparentBackground: true,
                allowsBackForwardNavigationGestures: true,
                mixedContentMode: MixedContentMode.MIXED_CONTENT_NEVER_ALLOW,
                allowFileAccess: false,
                allowContentAccess: true,
              ),
              onWebViewCreated: _pasangPenghubung,
              shouldOverrideUrlLoading: (c, aksi) async {
                final u = aksi.request.url;
                if (u == null ||
                    milikToko(u) ||
                    u.scheme == 'about' ||
                    u.scheme == 'blob') {
                  return NavigationActionPolicy.ALLOW;
                }
                await _bukaLuar(u);
                return NavigationActionPolicy.CANCEL;
              },
              onLoadStop: (_, __) => widget.siap(),
              onReceivedError: (_, permintaan, __) {
                if (permintaan.isForMainFrame != true) return;
                setState(() => _gagal = true);
                widget.siap();
              },
            ),
            if (_gagal)
              TidakTersambung(
                cobaLagi: () {
                  setState(() => _gagal = false);
                  _web?.reload();
                },
              ),
          ],
        ),
      ),
    ),
  );
}

class TidakTersambung extends StatelessWidget {
  const TidakTersambung({super.key, required this.cobaLagi});

  final VoidCallback cobaLagi;

  @override
  Widget build(BuildContext context) => ColoredBox(
    color: latar,
    child: Center(
      child: Padding(
        padding: const EdgeInsets.all(28),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const Icon(
              Icons.wifi_off_rounded,
              size: 48,
              color: Color(0xFF0066D6),
            ),
            const SizedBox(height: 16),
            Text(
              'Tidak tersambung',
              style: Theme.of(context).textTheme.titleLarge,
            ),
            const SizedBox(height: 6),
            const Text(
              'Periksa internet HP, lalu coba lagi.',
              textAlign: TextAlign.center,
            ),
            const SizedBox(height: 20),
            FilledButton(onPressed: cobaLagi, child: const Text('Coba lagi')),
          ],
        ),
      ),
    ),
  );
}
