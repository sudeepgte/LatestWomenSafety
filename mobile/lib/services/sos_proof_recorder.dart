import 'dart:async';
import 'dart:io';

import 'package:camera/camera.dart';
import 'package:flutter/material.dart';
import 'package:http/http.dart' as http;
import 'package:path_provider/path_provider.dart';
import 'package:record/record.dart';

import 'api_client.dart';

/// Camera preview plus microphone recording while SOS is active.
/// Android will not record video until a preview is on screen, so this widget
/// must stay mounted for the whole alert.
class SosCaptureView extends StatefulWidget {
  const SosCaptureView({super.key, required this.sosId});

  final int sosId;

  @override
  State<SosCaptureView> createState() => _SosCaptureViewState();
}

class _SosCaptureViewState extends State<SosCaptureView> {
  @override
  void initState() {
    super.initState();
    SosProofRecorder.instance.start(widget.sosId);
    SosProofRecorder.instance.addListener(_onUpdate);
  }

  @override
  void dispose() {
    SosProofRecorder.instance.removeListener(_onUpdate);
    super.dispose();
  }

  void _onUpdate() {
    if (mounted) setState(() {});
  }

  @override
  Widget build(BuildContext context) {
    final recorder = SosProofRecorder.instance;
    final camera = recorder.camera;
    final ready = camera != null && camera.value.isInitialized;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          recorder.status,
          style: const TextStyle(color: Colors.white, height: 1.35),
        ),
        if (ready) ...[
          const SizedBox(height: 10),
          ClipRRect(
            borderRadius: BorderRadius.circular(12),
            child: SizedBox(
              height: 180,
              width: double.infinity,
              child: _PreviewReady(
                onReady: SosProofRecorder.instance.markPreviewReady,
                child: CameraPreview(camera),
              ),
            ),
          ),
        ],
      ],
    );
  }
}

class SosProofRecorder extends ChangeNotifier {
  SosProofRecorder._();
  static final SosProofRecorder instance = SosProofRecorder._();

  CameraController? camera;
  final AudioRecorder _audio = AudioRecorder();
  int? _sosId;
  int _session = 0;
  bool _video = false;
  bool _audioOnly = false;
  bool _busy = false;
  bool _stopRequested = false;
  String status = 'Starting camera and microphone…';
  void Function()? _previewReady;

  bool get isRecording => _video || _audioOnly;

  /// Called after [CameraPreview] has been laid out. Android will not record before that.
  void markPreviewReady() {
    final ready = _previewReady;
    _previewReady = null;
    ready?.call();
  }

  Future<void> start(int sosId) async {
    if (_busy || (_sosId == sosId && isRecording)) return;
    final session = ++_session;
    _busy = true;
    _stopRequested = false;
    _sosId = sosId;
    status = 'Starting camera and microphone…';
    notifyListeners();
    try {
      final mic = await _audio.hasPermission();
      if (session != _session || _stopRequested) return;
      if (mic) {
        await _startAudioOnly(session);
      }
      final cameras = await availableCameras();
      if (session != _session || _stopRequested) return;
      if (cameras.isEmpty) {
        status = _audioOnly
            ? 'No camera on this phone. Recording audio.'
            : 'Allow the microphone so SOS can save proof.';
        notifyListeners();
        return;
      }
      final back = cameras.firstWhere(
        (c) => c.lensDirection == CameraLensDirection.back,
        orElse: () => cameras.first,
      );
      final controller = CameraController(
        back,
        ResolutionPreset.medium,
        enableAudio: !_audioOnly,
      );
      await controller.initialize();
      if (session != _session || _stopRequested) {
        await controller.dispose();
        return;
      }
      camera = controller;
      status = _audioOnly ? 'Recording video and audio' : 'Recording video with microphone';
      notifyListeners();
      final shown = Completer<void>();
      _previewReady = () {
        if (!shown.isCompleted) shown.complete();
      };
      await shown.future.timeout(const Duration(seconds: 3), onTimeout: () {});
      _previewReady = null;
      if (session != _session || _stopRequested || camera == null) return;
      await controller.startVideoRecording();
      _video = true;
      notifyListeners();
    } catch (e) {
      debugPrint('SOS video recording failed: $e');
      if (session != _session) return;
      await _disposeCamera();
      if (!_audioOnly) {
        await _startAudioOnly(session);
      }
      status = _audioOnly ? 'Camera failed. Recording audio only.' : 'Recording did not start. Allow camera and microphone.';
      notifyListeners();
    } finally {
      _busy = false;
    }
  }

  Future<void> _startAudioOnly(int session) async {
    if (session != _session || _audioOnly) return;
    try {
      if (!await _audio.hasPermission()) return;
      final dir = await getTemporaryDirectory();
      final path = '${dir.path}/sos-audio-${_sosId ?? 0}.m4a';
      await _audio.start(const RecordConfig(encoder: AudioEncoder.aacLc), path: path);
      _audioOnly = true;
      notifyListeners();
    } catch (e) {
      debugPrint('SOS audio recording failed: $e');
    }
  }

  Future<void> stop({required bool upload, ApiClient? api}) async {
    _stopRequested = true;
    markPreviewReady();
    while (_busy) {
      await Future<void>.delayed(const Duration(milliseconds: 40));
    }
    final sosId = _sosId;
    XFile? videoFile;
    String? audioPath;
    if (_video && camera != null) {
      try {
        videoFile = await camera!.stopVideoRecording();
      } catch (e) {
        debugPrint('Stop SOS video failed: $e');
      }
    }
    await _disposeCamera();
    _video = false;
    if (_audioOnly) {
      try {
        audioPath = await _audio.stop();
      } catch (e) {
        debugPrint('Stop SOS audio failed: $e');
      }
      _audioOnly = false;
    }
    _sosId = null;
    status = upload ? 'Saving proof…' : 'Recording stopped';
    notifyListeners();
    var saved = 0;
    if (upload && api != null && sosId != null) {
      if (videoFile != null) {
        if (await _upload(api, sosId, videoFile.path, 'video', 'sos-$sosId.mp4')) saved++;
      }
      if (audioPath != null && audioPath.isNotEmpty) {
        if (await _upload(api, sosId, audioPath, 'audio', 'sos-$sosId.m4a')) saved++;
      }
    } else {
      await _deleteQuiet(videoFile?.path);
      await _deleteQuiet(audioPath);
    }
    status = saved > 0 ? 'Proof saved' : 'No recording was saved. Allow camera and microphone, then send SOS again.';
    _stopRequested = false;
    notifyListeners();
  }

  Future<void> _disposeCamera() async {
    final current = camera;
    camera = null;
    notifyListeners();
    await WidgetsBinding.instance.endOfFrame;
    if (current != null) {
      try {
        await current.dispose();
      } catch (_) {}
    }
  }

  Future<bool> _upload(ApiClient api, int sosId, String path, String kind, String filename) async {
    final file = File(path);
    if (!file.existsSync() || file.lengthSync() < 32) {
      await _deleteQuiet(path);
      return false;
    }
    try {
      final multipart = await http.MultipartFile.fromPath('file', path, filename: filename);
      final res = await api.postMultipart(
        '/api/sos/$sosId/proof',
        fields: {'kind': kind},
        files: [multipart],
        auth: true,
      );
      if (res['success'] == true) return true;
      debugPrint('SOS proof upload rejected: ${res['error']}');
      status = 'Proof upload failed: ${res['error'] ?? 'server rejected the file'}';
      notifyListeners();
      return false;
    } catch (e) {
      debugPrint('SOS proof upload failed: $e');
      status = 'Proof upload failed. Check the connection and cancel SOS again.';
      notifyListeners();
      return false;
    } finally {
      await _deleteQuiet(path);
    }
  }

  Future<void> _deleteQuiet(String? path) async {
    if (path == null || path.isEmpty) return;
    try {
      final file = File(path);
      if (file.existsSync()) await file.delete();
    } catch (_) {}
  }
}

class _PreviewReady extends StatefulWidget {
  const _PreviewReady({required this.onReady, required this.child});

  final VoidCallback onReady;
  final Widget child;

  @override
  State<_PreviewReady> createState() => _PreviewReadyState();
}

class _PreviewReadyState extends State<_PreviewReady> {
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) widget.onReady();
    });
  }

  @override
  Widget build(BuildContext context) => widget.child;
}
