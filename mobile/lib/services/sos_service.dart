import 'dart:convert';
import 'api_client.dart';

/// SOS API wrapper for the Fight D Fear Next.js backend.
class SosService {
  SosService(this._api);

  final ApiClient _api;

  static const _sosTimeout = Duration(seconds: 30);
  static const _pendingCancelKey = 'pending_sos_cancels_v1';

  Future<Map<String, dynamic>> getActive() =>
      _api.get('/api/sos/active', timeout: _sosTimeout);

  Future<Map<String, dynamic>> trigger({
    double? latitude,
    double? longitude,
    double? accuracy,
    String? idempotencyKey,
    bool isTest = false,
  }) {
    return _api.post(
      '/api/sos/trigger',
      body: {
        if (latitude != null) 'latitude': latitude,
        if (longitude != null) 'longitude': longitude,
        if (accuracy != null) 'accuracy': accuracy,
        if (idempotencyKey != null) 'idempotencyKey': idempotencyKey,
        if (isTest) 'isTest': true,
      },
      timeout: _sosTimeout,
    );
  }

  Future<Map<String, dynamic>> getStatus(int sosId) =>
      _api.get('/api/sos/status/$sosId', timeout: _sosTimeout);

  Future<Map<String, dynamic>> cancel(int sosId, {String? reason}) =>
      _api.post(
        '/api/sos/cancel/$sosId',
        body: {
          if (reason != null && reason.isNotEmpty) 'reason': reason,
        },
        timeout: _sosTimeout,
      );

  Future<Map<String, dynamic>> updateLocation({
    required int sosId,
    required double latitude,
    required double longitude,
    double? accuracy,
    int? sequence,
    DateTime? recordedAt,
    bool isOfflineSync = false,
  }) {
    return _api.post(
      '/api/sos/location/$sosId',
      body: {
        'latitude': latitude,
        'longitude': longitude,
        if (accuracy != null) 'accuracy': accuracy,
        if (sequence != null) 'sequence': sequence,
        'recordedAt': (recordedAt ?? DateTime.now().toUtc()).toIso8601String(),
        if (isOfflineSync) 'isOfflineSync': true,
      },
      timeout: const Duration(seconds: 10),
    );
  }

  Future<Map<String, dynamic>> history({int page = 1, int limit = 20}) =>
      _api.get('/api/sos/history?page=$page&limit=$limit', timeout: _sosTimeout);

  Future<void> queuePendingCancel(int sosId) async {
    try {
      final raw = await ApiClient.readStorage(_pendingCancelKey);
      final list = raw != null && raw.isNotEmpty
          ? (jsonDecode(raw) as List).map((e) => int.tryParse('$e')).whereType<int>().toSet()
          : <int>{};
      list.add(sosId);
      await ApiClient.writeStorage(_pendingCancelKey, jsonEncode(list.toList()));
    } catch (_) {}
  }

  Future<int> flushPendingCancels() async {
    try {
      final raw = await ApiClient.readStorage(_pendingCancelKey);
      if (raw == null || raw.isEmpty) return 0;
      final ids = (jsonDecode(raw) as List).map((e) => int.tryParse('$e')).whereType<int>().toList();
      if (ids.isEmpty) return 0;
      final remaining = <int>[];
      int synced = 0;
      for (final id in ids) {
        try {
          final res = await cancel(id, reason: 'Synced offline cancellation');
          if (res['success'] == true || res['_status'] == 404 || res['_status'] == 403) {
            synced++;
          } else {
            remaining.add(id);
          }
        } catch (_) {
          remaining.add(id);
        }
      }
      await ApiClient.writeStorage(_pendingCancelKey, jsonEncode(remaining));
      return synced;
    } catch (_) {
      return 0;
    }
  }
}
