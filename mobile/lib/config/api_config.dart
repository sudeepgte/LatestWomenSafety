import 'package:flutter/foundation.dart';

/// Backend base URL for the Next.js API.
///
/// Debug defaults:
///   - Android emulator: http://10.0.2.2:3000
///   - Desktop / Web / iOS: http://localhost:3000
///   - Physical phone on the same Wi-Fi:
///     flutter run --dart-define=API_BASE=http://<this-pc-lan-ip>:3000
///
/// Release builds without API_BASE use the staging HTTPS host.
/// Do not put a developer machine address into a release build.
class ApiConfig {
  static const String stagingHost = 'https://staging.fightdfear.com';
  static const String androidEmulatorHost = 'http://10.0.2.2:3000';
  static const String localhostHost = 'http://localhost:3000';
  /// Optional LAN override: --dart-define=LAN_HOST=http://192.168.x.x:3000
  static const String lanHost = String.fromEnvironment('LAN_HOST');

  /// Override at build time. Empty for the APKs sent to other phones.
  static const String fromEnv = String.fromEnvironment('API_BASE');

  /// The primary server this build uses.
  static String get officialHost {
    final env = fromEnv.trim();
    if (env.isNotEmpty) return env.endsWith('/') ? env.substring(0, env.length - 1) : env;
    if (kDebugMode) {
      if (defaultTargetPlatform == TargetPlatform.android) {
        return lanHost.trim().isNotEmpty ? _trim(lanHost) : androidEmulatorHost;
      }
      return localhostHost;
    }
    return stagingHost;
  }

  static String _trim(String url) {
    final trimmed = url.trim();
    return trimmed.endsWith('/') ? trimmed.substring(0, trimmed.length - 1) : trimmed;
  }

  static List<String> getCandidateUrls({required bool isAndroid}) {
    if (fromEnv.isNotEmpty) return [officialHost];
    if (kDebugMode) {
      return [
        if (isAndroid && lanHost.trim().isNotEmpty) _trim(lanHost),
        if (isAndroid) androidEmulatorHost else localhostHost,
        localhostHost,
      ];
    }
    return [officialHost];
  }

  static String resolve({required bool isAndroid}) => officialHost;
}
