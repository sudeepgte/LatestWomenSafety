import 'dart:async';
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:video_player/video_player.dart';

import '../../services/auth_state.dart';
import '../../services/creator_hub_service.dart';
import '../../widgets/module_theme.dart';
import 'creator_profile_screen.dart';

class InAppVideoPlayerScreen extends StatefulWidget {
  const InAppVideoPlayerScreen({
    super.key,
    required this.video,
  });

  final Map<String, dynamic> video;

  @override
  State<InAppVideoPlayerScreen> createState() => _InAppVideoPlayerScreenState();
}

class _InAppVideoPlayerScreenState extends State<InAppVideoPlayerScreen> {
  late final CreatorHubService _api;
  VideoPlayerController? _controller;
  bool _initializing = true;
  String? _error;
  bool _showControls = true;
  Timer? _hideTimer;

  late Map<String, dynamic> _video;
  bool _liked = false;
  int _likeCount = 0;
  bool _bookmarked = false;

  List<Map<String, dynamic>> _comments = [];
  bool _loadingComments = false;
  final TextEditingController _commentCtrl = TextEditingController();

  @override
  void initState() {
    super.initState();
    _video = Map<String, dynamic>.from(widget.video);
    _liked = _video['liked'] == true;
    _likeCount = (_video['likeCount'] as num?)?.toInt() ?? 0;
    _bookmarked = _video['bookmarked'] == true;

    _api = CreatorHubService(context.read<AuthState>().api);
    _initPlayer();
    _loadComments();
    _recordView();
  }

  String _mediaUrl(String? path) {
    final base = context.read<AuthState>().api.baseUrl;
    return ModuleTheme.mediaUrl(base, path);
  }

  Future<void> _recordView() async {
    final id = _video['id'];
    if (id is num) {
      try {
        await _api.view(id.toInt());
      } catch (_) {}
    }
  }

  Future<void> _initPlayer() async {
    setState(() {
      _initializing = true;
      _error = null;
    });

    final path = _video['videoPath']?.toString() ?? _video['mediaPath']?.toString();
    if (path == null || path.isEmpty) {
      setState(() {
        _initializing = false;
        _error = 'Video file path is missing';
      });
      return;
    }

    final url = _mediaUrl(path);
    try {
      final ctrl = VideoPlayerController.networkUrl(Uri.parse(url));
      await ctrl.initialize();
      if (!mounted) {
        ctrl.dispose();
        return;
      }
      ctrl.addListener(_onPlayerUpdate);
      await ctrl.play();
      setState(() {
        _controller = ctrl;
        _initializing = false;
      });
      _startHideTimer();
    } catch (e) {
      if (mounted) {
        setState(() {
          _initializing = false;
          _error = 'Unable to play video: $e';
        });
      }
    }
  }

  void _onPlayerUpdate() {
    if (mounted) setState(() {});
  }

  void _startHideTimer() {
    _hideTimer?.cancel();
    _hideTimer = Timer(const Duration(seconds: 4), () {
      if (mounted && (_controller?.value.isPlaying ?? false)) {
        setState(() => _showControls = false);
      }
    });
  }

  void _toggleControls() {
    setState(() => _showControls = !_showControls);
    if (_showControls) {
      _startHideTimer();
    } else {
      _hideTimer?.cancel();
    }
  }

  Future<void> _togglePlayPause() async {
    final ctrl = _controller;
    if (ctrl == null || !ctrl.value.isInitialized) return;
    if (ctrl.value.isPlaying) {
      await ctrl.pause();
      setState(() => _showControls = true);
      _hideTimer?.cancel();
    } else {
      await ctrl.play();
      _startHideTimer();
    }
  }

  Future<void> _toggleLike() async {
    final id = _video['id'];
    if (id is! num) return;
    setState(() {
      _liked = !_liked;
      _likeCount += _liked ? 1 : -1;
    });
    try {
      await _api.like(id.toInt());
    } catch (_) {}
  }

  Future<void> _toggleBookmark() async {
    final id = _video['id'];
    if (id is! num) return;
    setState(() => _bookmarked = !_bookmarked);
    try {
      await _api.bookmark(id.toInt());
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(_bookmarked ? 'Saved to bookmarks' : 'Removed from bookmarks'),
          duration: const Duration(seconds: 2),
        ),
      );
    } catch (_) {}
  }

  Future<void> _loadComments() async {
    final id = _video['id'];
    if (id is! num) return;
    setState(() => _loadingComments = true);
    try {
      final res = await _api.comments(id.toInt());
      if (res['success'] == true) {
        setState(() => _comments = ModuleTheme.toList(res['comments']));
      }
    } catch (_) {}
    if (mounted) setState(() => _loadingComments = false);
  }

  Future<void> _addComment() async {
    final text = _commentCtrl.text.trim();
    if (text.isEmpty) return;
    final id = _video['id'];
    if (id is! num) return;
    _commentCtrl.clear();
    FocusScope.of(context).unfocus();
    try {
      await _api.comment(id.toInt(), text);
      await _loadComments();
    } catch (_) {}
  }

  String _formatDuration(Duration duration) {
    final minutes = duration.inMinutes.remainder(60).toString().padLeft(2, '0');
    final seconds = duration.inSeconds.remainder(60).toString().padLeft(2, '0');
    final hours = duration.inHours;
    if (hours > 0) {
      return '$hours:$minutes:$seconds';
    }
    return '$minutes:$seconds';
  }

  @override
  void dispose() {
    _hideTimer?.cancel();
    _controller?.removeListener(_onPlayerUpdate);
    _controller?.dispose();
    _commentCtrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final title = _video['title']?.toString() ?? 'Video';
    final desc = _video['description']?.toString() ?? '';
    final views = _video['viewCount'] ?? 0;
    final uploadTime = _video['uploadTime']?.toString();

    final creator = _video['creator'] is Map
        ? Map<String, dynamic>.from(_video['creator'] as Map)
        : null;
    final creatorName = creator?['name']?.toString() ?? _video['userName']?.toString() ?? 'Creator';
    final creatorHandle = creator?['handle']?.toString() ?? _video['userHandle']?.toString() ?? '';
    final creatorPhoto = creator?['profilePhoto']?.toString() ?? _video['userPhoto']?.toString();
    final creatorId = creator?['id'] is num ? (creator!['id'] as num).toInt() : null;

    final ctrl = _controller;
    final hasController = ctrl != null && ctrl.value.isInitialized;

    return Scaffold(
      backgroundColor: const Color(0xFF0F172A),
      appBar: AppBar(
        backgroundColor: Colors.black,
        foregroundColor: Colors.white,
        title: Text(title, maxLines: 1, overflow: TextOverflow.ellipsis),
        actions: [
          IconButton(
            icon: Icon(_bookmarked ? Icons.bookmark : Icons.bookmark_border, color: _bookmarked ? const Color(0xFFF59E0B) : Colors.white),
            tooltip: 'Bookmark',
            onPressed: _toggleBookmark,
          ),
        ],
      ),
      body: Column(
        children: [
          // Player Container
          Container(
            color: Colors.black,
            width: double.infinity,
            child: AspectRatio(
              aspectRatio: hasController ? ctrl.value.aspectRatio : 16 / 9,
              child: Stack(
                alignment: Alignment.center,
                children: [
                  if (hasController)
                    GestureDetector(
                      onTap: _toggleControls,
                      child: VideoPlayer(ctrl),
                    )
                  else if (_initializing)
                    const Center(child: CircularProgressIndicator(color: Colors.white))
                  else if (_error != null)
                    Center(
                      child: Padding(
                        padding: const EdgeInsets.all(16),
                        child: Column(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            const Icon(Icons.error_outline, color: Colors.redAccent, size: 40),
                            const SizedBox(height: 8),
                            Text(_error!, style: const TextStyle(color: Colors.white70), textAlign: TextAlign.center),
                            const SizedBox(height: 12),
                            OutlinedButton.icon(
                              onPressed: _initPlayer,
                              icon: const Icon(Icons.refresh, color: Colors.white),
                              label: const Text('Retry', style: TextStyle(color: Colors.white)),
                            ),
                          ],
                        ),
                      ),
                    ),

                  // Controls Overlay
                  if (hasController && _showControls)
                    Positioned.fill(
                      child: GestureDetector(
                        onTap: _toggleControls,
                        child: Container(
                          color: Colors.black45,
                          child: Column(
                            mainAxisAlignment: MainAxisAlignment.spaceBetween,
                            children: [
                              const SizedBox(height: 24),
                              // Play/Pause center button
                              IconButton(
                                iconSize: 56,
                                icon: Icon(
                                  ctrl.value.isPlaying ? Icons.pause_circle_filled : Icons.play_circle_filled,
                                  color: Colors.white,
                                ),
                                onPressed: _togglePlayPause,
                              ),
                              // Bottom timeline & progress
                              Padding(
                                padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                                child: Column(
                                  mainAxisSize: MainAxisSize.min,
                                  children: [
                                    Row(
                                      children: [
                                        Text(
                                          _formatDuration(ctrl.value.position),
                                          style: const TextStyle(color: Colors.white, fontSize: 12),
                                        ),
                                        Expanded(
                                          child: Slider(
                                            value: ctrl.value.position.inMilliseconds
                                                .toDouble()
                                                .clamp(0.0, ctrl.value.duration.inMilliseconds.toDouble()),
                                            max: ctrl.value.duration.inMilliseconds.toDouble(),
                                            activeColor: const Color(0xFFF43F5E),
                                            inactiveColor: Colors.white24,
                                            onChanged: (val) {
                                              ctrl.seekTo(Duration(milliseconds: val.toInt()));
                                              _startHideTimer();
                                            },
                                          ),
                                        ),
                                        Text(
                                          _formatDuration(ctrl.value.duration),
                                          style: const TextStyle(color: Colors.white, fontSize: 12),
                                        ),
                                      ],
                                    ),
                                  ],
                                ),
                              ),
                            ],
                          ),
                        ),
                      ),
                    ),
                ],
              ),
            ),
          ),

          // Metadata & Comments Section
          Expanded(
            child: Container(
              color: Colors.white,
              child: ListView(
                padding: const EdgeInsets.all(16),
                children: [
                  Text(
                    title,
                    style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w800, color: Color(0xFF0F172A)),
                  ),
                  const SizedBox(height: 6),
                  Text(
                    '👁 $views views ${uploadTime != null ? "• ${uploadTime.split('T').first}" : ""}',
                    style: const TextStyle(color: Color(0xFF64748B), fontSize: 13),
                  ),
                  const SizedBox(height: 12),

                  // Actions row
                  Row(
                    children: [
                      ElevatedButton.icon(
                        style: ElevatedButton.styleFrom(
                          backgroundColor: _liked ? const Color(0xFFF43F5E) : const Color(0xFFF1F5F9),
                          foregroundColor: _liked ? Colors.white : const Color(0xFF0F172A),
                          elevation: 0,
                          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
                        ),
                        onPressed: _toggleLike,
                        icon: Icon(_liked ? Icons.favorite : Icons.favorite_border, size: 18),
                        label: Text('$_likeCount'),
                      ),
                      const SizedBox(width: 8),
                      OutlinedButton.icon(
                        style: OutlinedButton.styleFrom(
                          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
                        ),
                        onPressed: _toggleBookmark,
                        icon: Icon(_bookmarked ? Icons.bookmark : Icons.bookmark_border, size: 18),
                        label: Text(_bookmarked ? 'Saved' : 'Save'),
                      ),
                      const Spacer(),
                    ],
                  ),
                  const Divider(height: 24),

                  // Creator Row
                  InkWell(
                    onTap: creatorId != null
                        ? () => Navigator.of(context).push(
                              MaterialPageRoute(builder: (_) => CreatorProfileScreen(creatorId: creatorId)),
                            )
                        : null,
                    child: Row(
                      children: [
                        CircleAvatar(
                          radius: 20,
                          backgroundColor: const Color(0xFFF43F5E).withValues(alpha: 0.15),
                          backgroundImage: creatorPhoto != null && creatorPhoto.isNotEmpty
                              ? NetworkImage(_mediaUrl(creatorPhoto))
                              : null,
                          child: creatorPhoto == null || creatorPhoto.isEmpty
                              ? Text(creatorName.isNotEmpty ? creatorName[0].toUpperCase() : 'C',
                                  style: const TextStyle(fontWeight: FontWeight.bold, color: Color(0xFFF43F5E)))
                              : null,
                        ),
                        const SizedBox(width: 12),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(creatorName, style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 15)),
                              if (creatorHandle.isNotEmpty)
                                Text(creatorHandle, style: const TextStyle(color: Color(0xFF64748B), fontSize: 12)),
                            ],
                          ),
                        ),
                        if (creatorId != null)
                          OutlinedButton(
                            style: OutlinedButton.styleFrom(
                              visualDensity: VisualDensity.compact,
                              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
                            ),
                            onPressed: () async {
                              await _api.follow(creatorId);
                              ScaffoldMessenger.of(context).showSnackBar(
                                const SnackBar(content: Text('Follow status updated')),
                              );
                            },
                            child: const Text('Follow'),
                          ),
                      ],
                    ),
                  ),

                  if (desc.isNotEmpty) ...[
                    const SizedBox(height: 12),
                    Container(
                      padding: const EdgeInsets.all(12),
                      decoration: BoxDecoration(
                        color: const Color(0xFFF8FAFC),
                        borderRadius: BorderRadius.circular(10),
                      ),
                      child: Text(
                        desc,
                        style: const TextStyle(color: Color(0xFF334155), fontSize: 13, height: 1.4),
                      ),
                    ),
                  ],

                  const Divider(height: 32),

                  // Comments
                  Text(
                    'Comments (${_comments.length})',
                    style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w700),
                  ),
                  const SizedBox(height: 12),

                  // Add comment input
                  Row(
                    children: [
                      Expanded(
                        child: TextField(
                          controller: _commentCtrl,
                          decoration: InputDecoration(
                            hintText: 'Add a comment...',
                            isDense: true,
                            contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
                            border: OutlineInputBorder(borderRadius: BorderRadius.circular(20)),
                          ),
                        ),
                      ),
                      const SizedBox(width: 8),
                      IconButton(
                        icon: const Icon(Icons.send, color: Color(0xFFF43F5E)),
                        onPressed: _addComment,
                      ),
                    ],
                  ),
                  const SizedBox(height: 16),

                  if (_loadingComments)
                    const Center(child: Padding(padding: EdgeInsets.all(16), child: CircularProgressIndicator()))
                  else if (_comments.isEmpty)
                    const Padding(
                      padding: EdgeInsets.all(16),
                      child: Center(child: Text('No comments yet. Be the first to comment!', style: TextStyle(color: Color(0xFF94A3B8)))),
                    )
                  else
                    ..._comments.map((c) => ListTile(
                          contentPadding: EdgeInsets.zero,
                          leading: CircleAvatar(
                            radius: 16,
                            backgroundColor: const Color(0xFFE2E8F0),
                            child: Text(
                              (c['username']?.toString() ?? 'U').substring(0, 1).toUpperCase(),
                              style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 12),
                            ),
                          ),
                          title: Text(
                            c['username']?.toString() ?? 'User',
                            style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 13),
                          ),
                          subtitle: Text(
                            c['text']?.toString() ?? '',
                            style: const TextStyle(color: Color(0xFF334155), fontSize: 13),
                          ),
                        )),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}
