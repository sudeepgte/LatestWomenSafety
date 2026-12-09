import 'dart:io';

import 'package:file_picker/file_picker.dart';
import 'package:http/http.dart' as http;
import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';
import 'package:path_provider/path_provider.dart';
import 'package:record/record.dart';
import 'package:url_launcher/url_launcher.dart';

import 'module_theme.dart';

/// Chats that only have a text column use this prefix so photos, files,
/// voice notes, and stickers still render.
class RichMessage {
  static String image(String url) => '[[media:IMAGE]]$url';
  static String audio(String url) => '[[media:AUDIO]]$url';
  static String file(String url, String name) => '[[media:FILE]]$url||$name';
  static String sticker(String emoji) => '[[media:STICKER]]$emoji';

  static Future<http.MultipartFile> part(XFile file) async {
    final ready = await ensureLocalFile(file);
    final name = ready.name.isEmpty ? 'upload.bin' : ready.name;
    return http.MultipartFile.fromPath('file', ready.path, filename: name);
  }

  /// Gives the upload a real filename and a readable local path.
  static Future<XFile> ensureLocalFile(XFile file, {String fallbackName = 'upload.bin'}) async {
    var name = file.name.trim();
    if (name.isEmpty) name = fallbackName;
    name = name.split(RegExp(r'[\\/]')).last;
    if (!name.contains('.')) {
      final fallbackExt = fallbackName.contains('.') ? fallbackName.substring(fallbackName.lastIndexOf('.')) : '.bin';
      name = '$name$fallbackExt';
    }
    if (file.path.isNotEmpty && !file.path.startsWith('content:')) {
      final existing = File(file.path);
      if (existing.existsSync()) return XFile(file.path, name: name);
    }
    final bytes = await file.readAsBytes();
    final dir = await getTemporaryDirectory();
    final out = File('${dir.path}/${DateTime.now().millisecondsSinceEpoch}_$name');
    await out.writeAsBytes(bytes, flush: true);
    return XFile(out.path, name: name);
  }

  static String mediaUrlOf(Map<String, dynamic> res) {
    final url = res['url']?.toString() ?? '';
    if (res['success'] == true && url.isNotEmpty) return url;
    final msg = res['error'] ?? res['message'];
    throw Exception(msg?.toString() ?? 'Upload failed');
  }

  static bool isMedia(String raw) => raw.startsWith('[[media:');
}

class RichMessageView extends StatelessWidget {
  const RichMessageView({super.key, required this.raw, required this.baseUrl, this.color = Colors.white});
  final String raw;
  final String baseUrl;
  final Color color;

  @override
  Widget build(BuildContext context) {
    final legacy = RegExp(r'^\[IMAGE:([\s\S]+)\]$').firstMatch(raw);
    if (legacy != null || raw.startsWith('STICKER:http')) {
      final url = legacy != null ? legacy.group(1)! : raw.substring(8);
      return ClipRRect(
        borderRadius: BorderRadius.circular(12),
        child: Image.network(ModuleTheme.mediaUrl(baseUrl, url), width: raw.startsWith('STICKER:') ? 96 : 180, fit: BoxFit.cover,
            errorBuilder: (_, __, ___) => Text(raw, style: TextStyle(color: color))),
      );
    }
    final image = RegExp(r'^\[\[media:IMAGE\]\]([\s\S]+)$').firstMatch(raw);
    if (image != null) {
      return ClipRRect(
        borderRadius: BorderRadius.circular(12),
        child: Image.network(ModuleTheme.mediaUrl(baseUrl, image.group(1)), width: 180, fit: BoxFit.cover,
            errorBuilder: (_, __, ___) => Text(raw, style: TextStyle(color: color))),
      );
    }
    final audioLegacy = RegExp(r'^\[AUDIO:([\s\S]+)\]$').firstMatch(raw);
    if (audioLegacy != null) {
      return _openable(ModuleTheme.mediaUrl(baseUrl, audioLegacy.group(1)), 'Voice note', color);
    }
    final audio = RegExp(r'^\[\[media:AUDIO\]\]([\s\S]+)$').firstMatch(raw);
    if (audio != null) {
      return _openable(ModuleTheme.mediaUrl(baseUrl, audio.group(1)), 'Voice note', color);
    }
    final file = RegExp(r'^\[\[media:FILE\]\]([\s\S]+)$').firstMatch(raw);
    if (file != null) {
      final parts = file.group(1)!.split('||');
      return _openable(ModuleTheme.mediaUrl(baseUrl, parts[0]), parts.length > 1 ? parts[1] : 'File', color);
    }
    final sticker = RegExp(r'^\[\[media:STICKER\]\]([\s\S]+)$').firstMatch(raw);
    if (sticker != null) return Text(sticker.group(1)!, style: const TextStyle(fontSize: 36));
    if (RegExp(r'\.(png|jpe?g|webp|gif)(\?|$)', caseSensitive: false).hasMatch(raw) && raw.startsWith('http')) {
      return ClipRRect(
        borderRadius: BorderRadius.circular(12),
        child: Image.network(raw, width: 180, fit: BoxFit.cover, errorBuilder: (_, __, ___) => Text(raw, style: TextStyle(color: color))),
      );
    }
    return Text(raw, style: TextStyle(color: color, height: 1.35));
  }

  Widget _openable(String url, String label, Color color) {
    return InkWell(
      onTap: () => launchUrl(Uri.parse(url), mode: LaunchMode.externalApplication),
      child: Text(label, style: TextStyle(color: color, fontWeight: FontWeight.w700, decoration: TextDecoration.underline)),
    );
  }
}

class RichChatComposer extends StatefulWidget {
  const RichChatComposer({
    super.key,
    required this.onSend,
    required this.onUpload,
    this.hint = 'Type a message',
  });
  final Future<void> Function(String text) onSend;
  final Future<String?> Function(XFile file) onUpload;
  final String hint;

  @override
  State<RichChatComposer> createState() => _RichChatComposerState();
}

class _RichChatComposerState extends State<RichChatComposer> {
  final _input = TextEditingController();
  bool _busy = false;
  static const _stickers = ['🌸', '💐', '💅', '✨', '💖', '🌹', '🎀', '🥰'];
  static const _emoji = ['😀', '😂', '❤️', '👍', '🙏', '🔥', '😍', '🎉'];

  Future<void> _send(String text) async {
    final value = text.trim();
    if (value.isEmpty || _busy) return;
    setState(() => _busy = true);
    try {
      await widget.onSend(value);
      if (text == _input.text) _input.clear();
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _pick(ImageSource source, String kind) async {
    try {
      if (kind == 'audio') {
        final recorded = await recordVoiceNote(context);
        if (recorded == null) return;
        await _upload(recorded, 'AUDIO', recorded.name);
        return;
      }
      if (kind == 'file') {
        final picked = await pickChatDocument();
        if (picked == null) return;
        await _upload(picked, 'FILE', picked.name);
        return;
      }
      final file = await ImagePicker().pickImage(source: source, imageQuality: 80);
      if (file == null) return;
      await _upload(file, 'IMAGE', file.name.isEmpty ? 'photo.jpg' : file.name);
    } catch (e) {
      _toast('$e');
    }
  }

  void _toast(String message) {
    if (!mounted) return;
    final text = message.replaceFirst('Exception: ', '');
    ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(text)));
  }

  Future<void> _upload(XFile file, String kind, String name) async {
    setState(() => _busy = true);
    try {
      final ready = await RichMessage.ensureLocalFile(
        file,
        fallbackName: kind == 'IMAGE' ? 'photo.jpg' : (kind == 'AUDIO' ? 'voice-note.m4a' : 'attachment.bin'),
      );
      final url = await widget.onUpload(ready);
      if (url == null || url.isEmpty) {
        _toast('Could not upload that file. Sign in and try again.');
        return;
      }
      if (kind == 'IMAGE') {
        await widget.onSend(RichMessage.image(url));
      } else if (kind == 'AUDIO') {
        await widget.onSend(RichMessage.audio(url));
      } else {
        await widget.onSend(RichMessage.file(url, name.isEmpty ? ready.name : name));
      }
    } catch (e) {
      _toast('$e');
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  void _sheet() {
    showModalBottomSheet<void>(
      context: context,
      builder: (ctx) => SafeArea(
        child: Column(mainAxisSize: MainAxisSize.min, children: [
          ListTile(leading: const Icon(Icons.photo_outlined), title: const Text('Photo'), onTap: () { Navigator.pop(ctx); _pick(ImageSource.gallery, 'image'); }),
          ListTile(leading: const Icon(Icons.mic_none_rounded), title: const Text('Voice note'), onTap: () { Navigator.pop(ctx); _pick(ImageSource.gallery, 'audio'); }),
          ListTile(leading: const Icon(Icons.attach_file), title: const Text('File'), onTap: () { Navigator.pop(ctx); _pick(ImageSource.gallery, 'file'); }),
          ListTile(leading: const Icon(Icons.emoji_emotions_outlined), title: const Text('Sticker'), onTap: () { Navigator.pop(ctx); _stickersSheet(); }),
        ]),
      ),
    );
  }

  void _stickersSheet() {
    showModalBottomSheet<void>(
      context: context,
      builder: (ctx) => GridView.count(
        shrinkWrap: true,
        crossAxisCount: 4,
        children: _stickers.map((s) => IconButton(onPressed: () { Navigator.pop(ctx); _send(RichMessage.sticker(s)); }, icon: Text(s, style: const TextStyle(fontSize: 28)))).toList(),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Column(mainAxisSize: MainAxisSize.min, children: [
      SizedBox(
        height: 40,
        child: ListView(
          scrollDirection: Axis.horizontal,
          children: _emoji.map((e) => IconButton(onPressed: () => _input.text += e, icon: Text(e))).toList(),
        ),
      ),
      Row(children: [
        IconButton(onPressed: _busy ? null : _sheet, icon: const Icon(Icons.add_circle_outline, color: ModuleTheme.primary)),
        Expanded(child: TextField(controller: _input, decoration: InputDecoration(hintText: widget.hint, border: const OutlineInputBorder()))),
        IconButton(onPressed: _busy ? null : () => _send(_input.text), icon: const Icon(Icons.send_rounded, color: ModuleTheme.primary)),
      ]),
    ]);
  }
}

Future<XFile?> pickChatDocument() async {
  final picked = await FilePicker.platform.pickFiles(type: FileType.any, withData: true);
  if (picked == null || picked.files.isEmpty) return null;
  return _xFileFromPlatform(picked.files.single, 'attachment.bin');
}

Future<XFile?> recordVoiceNote(BuildContext context) async {
  final recorder = AudioRecorder();
  try {
    final allowed = await recorder.hasPermission();
    if (!allowed) {
      if (context.mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Allow microphone access to send a voice note.')),
        );
      }
      return null;
    }
    final dir = await getTemporaryDirectory();
    final path = '${dir.path}/voice-${DateTime.now().millisecondsSinceEpoch}.m4a';
    await recorder.start(const RecordConfig(encoder: AudioEncoder.aacLc), path: path);
    if (!context.mounted) {
      await recorder.stop();
      return null;
    }
    final send = await showDialog<bool>(
      context: context,
      barrierDismissible: false,
      builder: (ctx) => AlertDialog(
        title: const Text('Voice note'),
        content: const Text('Recording now. Tap Send when you are finished.'),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Cancel')),
          FilledButton(onPressed: () => Navigator.pop(ctx, true), child: const Text('Send')),
        ],
      ),
    );
    final saved = await recorder.stop();
    if (send != true || saved == null || saved.isEmpty) {
      final leftover = File(saved ?? path);
      if (leftover.existsSync()) leftover.deleteSync();
      return null;
    }
    return XFile(saved, name: 'voice-note.m4a');
  } catch (e) {
    if (context.mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Could not record a voice note. $e')),
      );
    }
    return null;
  } finally {
    await recorder.dispose();
  }
}

Future<XFile?> _xFileFromPlatform(PlatformFile file, String fallbackName) async {
  var name = file.name.trim().isEmpty ? fallbackName : file.name.trim();
  if (!name.contains('.')) name = fallbackName;
  if (file.path != null && file.path!.isNotEmpty && !file.path!.startsWith('content:')) {
    final existing = File(file.path!);
    if (existing.existsSync()) return XFile(file.path!, name: name);
  }
  final bytes = file.bytes;
  if (bytes == null || bytes.isEmpty) return null;
  final dir = await getTemporaryDirectory();
  final out = File('${dir.path}/${DateTime.now().millisecondsSinceEpoch}_$name');
  await out.writeAsBytes(bytes, flush: true);
  return XFile(out.path, name: name);
}
