part of '../main.dart';

const configuredBase = String.fromEnvironment('API_BASE');
bool get offlineMode => configuredBase.isEmpty;
String get apiBase => offlineMode ? 'Offline preview' : configuredBase;
class DemoApi {
  final OfflineDemo _offline = OfflineDemo();
  HttpClient? _client;
  String? token;
  Future<Map<String, dynamic>> call(String path, {String method = 'GET', Map<String, dynamic>? body}) async {
    if(offlineMode)return _offline.call(path,method,body);
    final uri=Uri.parse(configuredBase);
    final local= ['localhost','127.0.0.1','10.0.2.2','::1'].contains(uri.host);
    if(uri.scheme!='https'&&!(kDebugMode&&local&&uri.scheme=='http'))throw Exception('Use HTTPS or a debug-only emulator address.');
    final client=_client??=(HttpClient()..connectionTimeout=const Duration(seconds:12));
    final request = await client.openUrl(method, Uri.parse('${configuredBase.replaceFirst(RegExp(r"/$"),"")}/api$path'));
    request.headers.set('Accept', 'application/json');
    if (token != null) request.headers.set('Authorization', 'Bearer $token');
    if (body != null) {
      request.headers.contentType = ContentType.json;
      request.write(jsonEncode(body));
    }
    final response = await request.close().timeout(const Duration(seconds: 15));
    final raw = await response.transform(utf8.decoder).join();
    final data = jsonDecode(raw) as Map<String, dynamic>;
    if (response.statusCode >= 400) throw Exception(data['error'] ?? 'Request failed');
    return data;
  }
}
