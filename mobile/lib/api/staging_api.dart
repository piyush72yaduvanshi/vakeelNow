part of '../main.dart';

const stagingBase = String.fromEnvironment('STAGING_API_BASE');
class StagingApi {
  final Uri base;
  final String office;
  String? _token;
  final HttpClient _client = HttpClient()..connectionTimeout = const Duration(seconds: 12);
  StagingApi(String url, this.office, String token) : base = Uri.parse(url), _token = token.trim() {
    final local = ['localhost', '127.0.0.1', '10.0.2.2', '::1'].contains(base.host);
    if (base.host.isEmpty || base.userInfo.isNotEmpty || base.hasQuery || base.hasFragment ||
        (base.path.isNotEmpty && base.path != '/') ||
        (base.scheme != 'https' && !(kDebugMode && local && base.scheme == 'http'))) {
      _client.close(force: true);
      throw ArgumentError('Use a private HTTPS staging origin.');
    }
    if (!RegExp(r'^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$').hasMatch(office) ||
        _token!.isEmpty || _token!.length > 16384) {
      _client.close(force: true);
      throw ArgumentError('Valid staging office and token required.');
    }
  }
  void close() { _token = null; _client.close(force: true); }
  Future<Map<String,dynamic>> call(String path, {String method = 'GET', Map<String,dynamic>? body, String? idempotencyKey}) async {
    if (_token == null) throw StateError('Connect first.');
    if (!RegExp(r'^/v1/[a-zA-Z0-9/_?=&%-]+$').hasMatch(path) || path.contains('..') || path.contains('//')) {
      throw ArgumentError('Invalid staging endpoint.');
    }
    final request = await _client.openUrl(method, base.resolve(path));
    request.followRedirects = false;
    request.headers.set('Authorization', 'Bearer $_token');
    request.headers.set('X-Office-Id', office);
    request.headers.set('Accept', 'application/json');
    if (idempotencyKey != null) request.headers.set('Idempotency-Key', idempotencyKey);
    if (body != null) { request.headers.contentType = ContentType.json; request.write(jsonEncode(body)); }
    final response = await request.close().timeout(const Duration(seconds: 20));
    final raw = await response.transform(utf8.decoder).join().timeout(const Duration(seconds: 20));
    if (response.statusCode == 401) { close(); throw StateError('Session expired. Reconnect.'); }
    if (response.statusCode < 200 || response.statusCode >= 300) {
      throw StateError('Staging request rejected (${response.statusCode}).');
    }
    return jsonDecode(raw) as Map<String,dynamic>;
  }
}
