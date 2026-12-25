part of '../main.dart';

const configuredBase = String.fromEnvironment('API_BASE');
String get apiBase => configuredBase.isNotEmpty
    ? configuredBase
    : Platform.isAndroid ? 'http://10.0.2.2:3000' : 'http://127.0.0.1:3000';

class DemoApi {
  final HttpClient _client = HttpClient()..connectionTimeout = const Duration(seconds: 12);
  String? token;
  Future<Map<String, dynamic>> call(String path, {String method = 'GET', Map<String, dynamic>? body}) async {
    final request = await _client.openUrl(method, Uri.parse('$apiBase/api$path'));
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
