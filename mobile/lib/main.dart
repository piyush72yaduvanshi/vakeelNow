import 'dart:convert';
import 'dart:io';
import 'dart:math';
import 'package:flutter/material.dart';
import 'package:flutter/foundation.dart';

part 'config/theme.dart';
part 'api/demo_api.dart';
part 'api/staging_api.dart';
part 'api/offline_demo.dart';
part 'pages/auth/login.dart';
part 'components/ui.dart';
part 'pages/tenant/workspace.dart';
part 'pages/tenant/staging.dart';
part 'pages/tenant/worktools.dart';
part 'pages/customer/create_request.dart';
part 'pages/tenant/matter.dart';

void main() => runApp(const VakeelApp());
class VakeelApp extends StatefulWidget {
  const VakeelApp({super.key});
  @override State<VakeelApp> createState() => _VakeelAppState();
}
class _VakeelAppState extends State<VakeelApp> {
  final api = DemoApi();
  Map<String, dynamic>? user;
  @override Widget build(BuildContext context) => MaterialApp(
    debugShowCheckedModeBanner: false, title: 'VakeelNow',
    theme: ThemeData(useMaterial3: true, colorScheme: ColorScheme.fromSeed(seedColor: green), scaffoldBackgroundColor: paper,
      inputDecorationTheme: InputDecorationTheme(filled: true, fillColor: Colors.white, border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)), contentPadding: const EdgeInsets.all(14))),
    home: stagingBase.isNotEmpty ? const StagingWorkspace() : user == null ? LoginView(api: api, onLogin: (v) => setState(() => user = v))
      : Workspace(key: ValueKey(user!['id']), api: api, user: user!, logout: () async {
        try { await api.call('/auth/logout', method: 'POST', body: {}); } catch (_) {}
        api.token = null; if(mounted) setState(() => user = null);
      }),
  );
}
