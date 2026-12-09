import 'package:flutter/material.dart';
import 'package:cached_network_image/cached_network_image.dart';

class ModuleTheme {
  static const Color primary = Color(0xFFF43F5E);
  static const Color navy = Color(0xFF1E1B4B);
  static const Color textGray = Color(0xFF64748B);

  static List<Map<String, dynamic>> toList(dynamic raw) {
    if (raw is! List) return [];
    return raw.whereType<Map>().map((e) => Map<String, dynamic>.from(e)).toList();
  }

  static bool isPlaceholderMedia(String? path) {
    if (path == null) return true;
    final value = path.trim().toLowerCase();
    return value.isEmpty ||
        value == 'mobile-pending' ||
        value == 'web-pending' ||
        value.startsWith('mobile:');
  }

  static String mediaUrl(String baseUrl, String? path) {
    if (isPlaceholderMedia(path)) return '';
    final value = path!.trim();
    if (value.startsWith('http')) return value;
    final root = baseUrl.endsWith('/') ? baseUrl.substring(0, baseUrl.length - 1) : baseUrl;
    return value.startsWith('/') ? '$root$value' : '$root/$value';
  }

  static ImageProvider? remoteImage(String baseUrl, String? path) {
    final url = mediaUrl(baseUrl, path);
    if (url.isEmpty) return null;
    return NetworkImage(url);
  }

  static Widget loading() => const Center(child: CircularProgressIndicator());

  static Widget errorView(String message, VoidCallback onRetry) {
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(24),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Text(message, textAlign: TextAlign.center),
            const SizedBox(height: 16),
            FilledButton(onPressed: onRetry, child: const Text('Retry')),
          ],
        ),
      ),
    );
  }

  /// Cached network image for listing avatars and product thumbnails.
  static Widget networkImage(
    String url, {
    double? width,
    double? height,
    BoxFit fit = BoxFit.cover,
    Widget? placeholder,
    Widget? error,
  }) {
    if (url.isEmpty) {
      return error ?? const SizedBox.shrink();
    }
    return CachedNetworkImage(
      imageUrl: url,
      width: width,
      height: height,
      fit: fit,
      placeholder: (_, __) =>
          placeholder ?? const Center(child: CircularProgressIndicator(strokeWidth: 2)),
      errorWidget: (_, __, ___) => error ?? const Icon(Icons.broken_image_outlined),
    );
  }
}
