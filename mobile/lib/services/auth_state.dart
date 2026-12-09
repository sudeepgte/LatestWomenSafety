import 'dart:async';
import 'dart:io';

import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';
import 'package:http/http.dart' as http;
import 'package:shared_preferences/shared_preferences.dart';

import '../config/api_config.dart';
import 'api_client.dart';
import 'navigation_service.dart';

class AuthState extends ChangeNotifier {
  AuthState() {
    _client = ApiClient(
      ApiConfig.resolve(isAndroid: defaultTargetPlatform == TargetPlatform.android),
    );
    ApiClient.onSessionExpired = _onGlobalSessionExpired;
  }

  late final ApiClient _client;
  bool loading = true;
  bool loggedIn = false;
  AuthRole? portalRole;
  String? error;
  String? name;
  String? email;
  int? userId;

  ApiClient get api => _client;
  String get apiBaseUrl => _client.baseUrl;

  String _networkErrorMessage(Object e) {
    final msg = e.toString();
    if (e is TimeoutException || msg.contains('TimeoutException')) {
      return 'The server took too long to respond ($apiBaseUrl). '
          'Check your internet connection and try again.';
    }
    if (e is SocketException ||
        e is http.ClientException ||
        msg.contains('SocketException') ||
        msg.contains('Connection refused') ||
        msg.contains('Failed host lookup')) {
      return 'Cannot reach the server ($apiBaseUrl). '
          'Check your internet connection and try again.';
    }
    if (e is PlatformException || msg.contains('PlatformException') || msg.contains('channel-error')) {
      return 'Device local storage issue: $e';
    }
    return 'Authentication error: $e';
  }

  Future<bool> pingServer([String? customUrl]) async {
    try {
      final client = customUrl == null ? _client : ApiClient(customUrl);
      final res = await client.get('/api/auth/health', auth: false, timeout: const Duration(seconds: 4));
      return res['success'] == true;
    } catch (_) {
      return false;
    }
  }

  Future<void> setServerUrl(String? url) async {
    await _client.setCustomBaseUrl(url);
    notifyListeners();
  }

  /// Automatically discovers a responsive backend server from candidates:
  /// 1. Saved custom URL
  /// 2. Current baseUrl
  /// 3. Candidates (Laptop LAN host, emulator host, localhost, cloud)
  Future<String?> autoDetectWorkingServer() async {
    final isAndroid = defaultTargetPlatform == TargetPlatform.android;
    // Phones must reach this PC before any saved staging address, or User B
    // never receives the SOS popup.
    if (isAndroid) {
      if (await pingServer(ApiConfig.lanHost)) {
        if (_client.baseUrl != ApiConfig.lanHost) {
          await setServerUrl(ApiConfig.lanHost);
        }
        return ApiConfig.lanHost;
      }
    }

    // 1. If user set a custom URL, verify that first
    final custom = await _client.getCustomBaseUrl();
    if (custom != null && custom.isNotEmpty) {
      if (await pingServer(custom)) {
        return custom;
      }
    }

    // 2. Test current baseUrl
    if (await pingServer(_client.baseUrl)) {
      return _client.baseUrl;
    }

    // 3. Test candidates in priority order
    final candidates = ApiConfig.getCandidateUrls(
      isAndroid: isAndroid,
    );

    for (final candidate in candidates) {
      if (candidate == _client.baseUrl) continue;
      final ok = await pingServer(candidate);
      if (ok) {
        debugPrint('Auto-detected responsive server URL: $candidate');
        await setServerUrl(candidate);
        return candidate;
      }
    }
    return null;
  }

  Future<void> bootstrap() async {
    loading = true;
    notifyListeners();
    try {
      // Check or auto-detect working server connection in background
      await autoDetectWorkingServer();

      final token = await _client.getToken();
      if (token == null || token.isEmpty) {
        loggedIn = false;
        return;
      }
      try {
        final me = await _client.get('/api/me');
        if (me['success'] == true) {
          loggedIn = true;
          name = me['name']?.toString();
          email = me['email']?.toString();
          userId = me['userId'] is int
              ? me['userId'] as int
              : int.tryParse('${me['userId']}');
        } else {
          await _client.clearToken();
          loggedIn = false;
        }
      } catch (_) {
        // Offline or backend unavailable — do not fake a logged-in session.
        loggedIn = false;
      }
    } catch (e) {
      debugPrint('Bootstrap error: $e');
      loggedIn = false;
    } finally {
      portalRole = await _client.signedInRole();
      if (portalRole != null && portalRole != AuthRole.member) {
        loggedIn = true;
      }
      loading = false;
      notifyListeners();
    }
  }

  Future<void> refreshPortal() async {
    portalRole = await _client.signedInRole();
    if (portalRole == null) {
      loggedIn = false;
    } else if (portalRole != AuthRole.member) {
      loggedIn = true;
    }
    notifyListeners();
  }

  Future<bool> login(String emailInput, String password) async {
    error = null;
    loading = true;
    notifyListeners();
    try {
      final res = await _client.post(
        '/api/auth/login',
        body: {'email': emailInput.trim(), 'password': password},
        auth: false,
        timeout: const Duration(seconds: 15),
      );
      if (res['success'] == true && res['token'] != null) {
        try {
          await _client.saveToken(res['token'].toString());
        } catch (storageErr) {
          debugPrint('Warning: Token could not be written to persistent storage: $storageErr');
        }
        loggedIn = true;
        name = res['name']?.toString();
        email = res['email']?.toString();
        userId = res['userId'] is int
            ? res['userId'] as int
            : int.tryParse('${res['userId']}');
        await _uploadPendingRegistrationPhoto(emailInput.trim());
        loading = false;
        notifyListeners();
        return true;
      }
      error = res['error']?.toString() ?? 'Login failed';
      if (error != null && error!.isNotEmpty) {
        error = '$error (server: $apiBaseUrl)';
      }
    } catch (e) {
      // If network failure or timeout occurred, attempt auto-detecting a reachable candidate
      if (e is TimeoutException ||
          e is SocketException ||
          e.toString().contains('TimeoutException') ||
          e.toString().contains('SocketException') ||
          e.toString().contains('Connection refused')) {
        final newUrl = await autoDetectWorkingServer();
        if (newUrl != null && newUrl != _client.baseUrl) {
          try {
            final retryRes = await _client.post(
              '/api/auth/login',
              body: {'email': emailInput.trim(), 'password': password},
              auth: false,
              timeout: const Duration(seconds: 15),
            );
            if (retryRes['success'] == true && retryRes['token'] != null) {
              try {
                await _client.saveToken(retryRes['token'].toString());
              } catch (_) {}
              loggedIn = true;
              name = retryRes['name']?.toString();
              email = retryRes['email']?.toString();
              userId = retryRes['userId'] is int
                  ? retryRes['userId'] as int
                  : int.tryParse('${retryRes['userId']}');
              await _uploadPendingRegistrationPhoto(emailInput.trim());
              loading = false;
              notifyListeners();
              return true;
            }
          } catch (_) {}
        }
      }
      error = _networkErrorMessage(e);
    }
    loading = false;
    notifyListeners();
    return false;
  }

  /// Returns response map on success, null on failure (see [error]).
  Future<Map<String, dynamic>?> register({
    required String fullName,
    required String email,
    required String phoneNumber,
    required String password,
    String? homeAddress,
    String? gender,
    String? dob,
    String? emergencyContact,
    String? emergencyContactName,
    String? emergencyContactPhone,
    String? emergencyContactEmail,
    String? whatsappNumber,
    String? preferredLanguage,
    String? profilePhoto,
  }) async {
    error = null;
    try {
      final body = <String, dynamic>{
        'fullName': fullName.trim(),
        'email': email.trim(),
        'phoneNumber': phoneNumber.trim(),
        'password': password,
      };
      if (homeAddress != null && homeAddress.trim().isNotEmpty) {
        body['homeAddress'] = homeAddress.trim();
      }
      if (gender != null && gender.isNotEmpty) {
        body['gender'] = gender;
      }
      if (dob != null && dob.trim().isNotEmpty) {
        body['dob'] = dob.trim();
      }
      if (emergencyContact != null && emergencyContact.trim().isNotEmpty) {
        body['emergencyContact'] = emergencyContact.trim();
      }
      if (emergencyContactName != null && emergencyContactName.trim().isNotEmpty) {
        body['emergencyContactName'] = emergencyContactName.trim();
      }
      if (emergencyContactPhone != null && emergencyContactPhone.trim().isNotEmpty) {
        body['emergencyContactPhone'] = emergencyContactPhone.trim();
        body['emergencyContact'] = emergencyContactPhone.trim();
      }
      if (emergencyContactEmail != null && emergencyContactEmail.trim().isNotEmpty) {
        body['emergencyContactEmail'] = emergencyContactEmail.trim();
      }
      if (whatsappNumber != null && whatsappNumber.trim().isNotEmpty) {
        body['whatsappNumber'] = whatsappNumber.trim();
      }
      if (preferredLanguage != null && preferredLanguage.trim().isNotEmpty) {
        body['preferredLanguage'] = preferredLanguage.trim();
      }
      if (profilePhoto != null && profilePhoto.trim().isNotEmpty) {
        body['profilePhoto'] = profilePhoto.trim();
      }
      final res = await _client.post(
        '/api/auth/register',
        body: body,
        auth: false,
        timeout: const Duration(seconds: 20),
      );
      if (res['success'] == true) {
        return res;
      }
      error = res['error']?.toString() ?? 'Registration failed';
      return null;
    } catch (e) {
      error = _networkErrorMessage(e);
      return null;
    }
  }

  /// Apply a user JWT session already saved on [api] (worker portal login).
  void applyUserSession(Map<String, dynamic> res) {
    loggedIn = true;
    name = res['name']?.toString();
    email = res['email']?.toString();
    userId = res['userId'] is int
        ? res['userId'] as int
        : int.tryParse('${res['userId']}');
    error = null;
    notifyListeners();
  }

  Future<void> _uploadPendingRegistrationPhoto(String email) async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final savedEmail = (prefs.getString('pending_profile_photo_email') ?? '').trim().toLowerCase();
      final path = (prefs.getString('pending_profile_photo_path') ?? '').trim();
      if (path.isEmpty || savedEmail != email.trim().toLowerCase()) return;
      final file = File(path);
      if (!file.existsSync()) {
        await prefs.remove('pending_profile_photo_path');
        await prefs.remove('pending_profile_photo_email');
        return;
      }
      final filename = path.split(RegExp(r'[\\/]')).last;
      final multipart = await http.MultipartFile.fromPath('file', path, filename: filename);
      final res = await _client.postMultipart('/api/me/photo', files: [multipart], auth: true);
      if (res['success'] == true) {
        await prefs.remove('pending_profile_photo_path');
        await prefs.remove('pending_profile_photo_email');
      }
    } catch (e) {
      debugPrint('Pending profile photo upload failed: $e');
    }
  }

  Future<void> _onGlobalSessionExpired(AuthRole role) async {
    if (role == AuthRole.member) {
      loggedIn = false;
      name = null;
      email = null;
      userId = null;
      error = 'Your session has expired. Please log in again.';
      notifyListeners();
    }
    await NavigationService.handleSessionExpired(role);
  }

  void markPortalSignedIn(AuthRole role) {
    portalRole = role;
    loggedIn = true;
    error = null;
    notifyListeners();
  }

  Future<void> logout() async {
    final role = portalRole;
    if (role != null && role != AuthRole.member) {
      await _client.clearTokenForRole(role);
    }
    await _client.clearToken();
    portalRole = null;
    loggedIn = false;
    name = null;
    email = null;
    userId = null;
    notifyListeners();
  }
}
