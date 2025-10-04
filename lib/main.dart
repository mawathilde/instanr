import 'dart:async';

import 'package:flutter/material.dart';
import 'package:webview_flutter/webview_flutter.dart';

const kInstagramUrl = 'https://www.instagram.com/';

void main() {
  WidgetsFlutterBinding.ensureInitialized();

  runApp(const InstaNoReelsApp());
}

class InstaNoReelsApp extends StatelessWidget {
  const InstaNoReelsApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'InstaNoReels',
      theme: ThemeData(
        colorScheme: ColorScheme.fromSeed(seedColor: Colors.indigo),
        useMaterial3: true,
      ),
      home: const InstaHomePage(),
    );
  }
}

class InstaHomePage extends StatefulWidget {
  const InstaHomePage({super.key});

  @override
  State<InstaHomePage> createState() => _InstaHomePageState();
}

class _InstaHomePageState extends State<InstaHomePage> {
  late final WebViewController _controller;
  final String _title = 'InstaNoReels';
  Timer? _cleanupTimer;

  Future<String> _loadRemoveReelsJs(BuildContext context) async {
    return await DefaultAssetBundle.of(
      context,
    ).loadString('assets/remove_reels.js');
  }

  @override
  void initState() {
    super.initState();

    _controller = WebViewController()
      ..setJavaScriptMode(JavaScriptMode.unrestricted)
      ..setBackgroundColor(const Color(0x00000000))
      ..setNavigationDelegate(
        NavigationDelegate(
          onPageFinished: (url) async {
            // Retire l'indicateur de chargement en injectant le script si activé
            if (url.contains('instagram.com')) {
              final js = await _loadRemoveReelsJs(context);
              // ignore: use_build_context_synchronously
              await _controller.runJavaScript(js);
              _ensureCleanupLoop();
            }
          },
          onPageStarted: (url) {
          },
          onNavigationRequest: (request) {
            return NavigationDecision.navigate;
          },
        ),
      )
      ..addJavaScriptChannel(
        'InstaNoReelsLog',
        onMessageReceived: (msg) {
          debugPrint('[JS] ${msg.message}');
        },
      )
      ..loadRequest(Uri.parse(kInstagramUrl));
  }

  void _ensureCleanupLoop() {
    _cleanupTimer?.cancel();

    // Réinjecte un petit trigger toutes les 2.5s pour relancer le nettoyage côté JS
    _cleanupTimer = Timer.periodic(const Duration(milliseconds: 2500), (
      _,
    ) async {
      try {
        await _controller.runJavaScript(
          'window.__instaNoReelsSweep && window.__instaNoReelsSweep();',
        );
      } catch (_) {}
    });
  }

  @override
  void dispose() {
    _cleanupTimer?.cancel();
    super.dispose();
  }

  Future<void> _reload() async {
    await _controller.reload();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: SafeArea(
        child: WebViewWidget(controller: _controller),
      ),
    );
  }
}
