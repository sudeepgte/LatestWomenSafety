import 'dart:async';
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:video_player/video_player.dart';

import '../../services/auth_state.dart';
import '../../services/creator_hub_service.dart';
import '../../services/module_services.dart';
import '../../widgets/fdf_app_bar.dart';
import '../../widgets/module_theme.dart';
import 'creator_profile_screen.dart';
import 'in_app_video_player_screen.dart';

enum VideoFeedMode { videos, reels, creatorHub }

class VideoFeedScreen extends StatefulWidget {
  const VideoFeedScreen({
    super.key,
    required this.title,
    required this.mode,
    this.initialIndex = 0,
    this.initialItems,
  });

  final String title;
  final VideoFeedMode mode;
  final int initialIndex;
  final List<Map<String, dynamic>>? initialItems;

  @override
  State<VideoFeedScreen> createState() => _VideoFeedScreenState();
}

class _VideoFeedScreenState extends State<VideoFeedScreen> {
  late final VideoService _videoApi;
  late final CreatorHubService _hubApi;

  bool _loading = true;
  String? _error;
  List<Map<String, dynamic>> _items = [];

  // For Reels Vertical PageView
  late PageController _pageController;
  int _currentPage = 0;
  final Map<int, VideoPlayerController> _controllers = {};
  final Map<int, bool> _initializing = {};
  final Set<int> _likedReels = {};
  final Map<int, int> _likeCounts = {};
  final Set<int> _bookmarkedReels = {};
  final Set<int> _followedCreators = {};

  bool _showCenterIcon = false;
  IconData _centerIcon = Icons.play_arrow;
  Timer? _centerIconTimer;

  @override
  void initState() {
    super.initState();
    final api = context.read<AuthState>().api;
    _videoApi = VideoService(api);
    _hubApi = CreatorHubService(api);

    _currentPage = widget.initialIndex;
    _pageController = PageController(initialPage: widget.initialIndex);

    if (widget.initialItems != null && widget.initialItems!.isNotEmpty) {
      _items = List<Map<String, dynamic>>.from(widget.initialItems!);
      _syncInitialReelsState();
      _loading = false;
      if (widget.mode == VideoFeedMode.reels) {
        _initReelController(_currentPage);
        _preloadAdjacentReels(_currentPage);
      }
    }

    _load();
  }

  void _syncInitialReelsState() {
    for (int i = 0; i < _items.length; i++) {
      final item = _items[i];
      if (item['liked'] == true) _likedReels.add(i);
      if (item['bookmarked'] == true) _bookmarkedReels.add(i);
      final count = (item['likeCount'] as num?)?.toInt() ?? 0;
      _likeCounts[i] = count;
    }
  }

  String get _listKey => switch (widget.mode) {
        VideoFeedMode.videos => 'videos',
        VideoFeedMode.reels => 'reels',
        VideoFeedMode.creatorHub => 'items',
      };

  String _mediaUrl(String? path) {
    final base = context.read<AuthState>().api.baseUrl;
    return ModuleTheme.mediaUrl(base, path);
  }

  Future<void> _load() async {
    if (_items.isEmpty) {
      setState(() {
        _loading = true;
        _error = null;
      });
    }

    try {
      final Map<String, dynamic> res;
      switch (widget.mode) {
        case VideoFeedMode.videos:
          res = await _videoApi.videos();
        case VideoFeedMode.reels:
          res = await _videoApi.reels();
        case VideoFeedMode.creatorHub:
          res = await _videoApi.creatorFeed();
      }

      if (!mounted) return;
      if (res['success'] == true) {
        final fetched = ModuleTheme.toList(res[_listKey]);
        setState(() {
          if (widget.initialItems == null || widget.initialItems!.isEmpty) {
            _items = fetched;
          } else {
            // Merge newly fetched items if not already present
            final existingIds = _items.map((e) => e['id']).toSet();
            for (final f in fetched) {
              if (!existingIds.contains(f['id'])) {
                _items.add(f);
              }
            }
          }
          _syncInitialReelsState();
          _loading = false;
        });

        if (widget.mode == VideoFeedMode.reels && _items.isNotEmpty) {
          _initReelController(_currentPage);
          _preloadAdjacentReels(_currentPage);
        }
      } else {
        setState(() {
          _error = res['error']?.toString() ?? 'Failed to load content';
          _loading = false;
        });
      }
    } catch (e) {
      if (mounted) {
        setState(() {
          _error = '$e';
          _loading = false;
        });
      }
    }
  }

  // --- Reels Controller Lifecycle & Preloading ---

  Future<void> _initReelController(int index) async {
    if (index < 0 || index >= _items.length) return;
    if (_controllers.containsKey(index) || (_initializing[index] == true)) return;

    final item = _items[index];
    final path = item['videoPath']?.toString() ?? item['mediaPath']?.toString();
    if (path == null || path.isEmpty) return;

    _initializing[index] = true;
    final url = _mediaUrl(path);

    try {
      final ctrl = VideoPlayerController.networkUrl(Uri.parse(url));
      await ctrl.initialize();
      if (!mounted) {
        ctrl.dispose();
        return;
      }
      ctrl.setLooping(true);
      _controllers[index] = ctrl;
      _initializing[index] = false;

      if (index == _currentPage) {
        await ctrl.play();
        _recordView(index);
      }
      if (mounted) setState(() {});
    } catch (_) {
      _initializing[index] = false;
    }
  }

  void _preloadAdjacentReels(int centerIndex) {
    // Preload next reel
    if (centerIndex + 1 < _items.length) {
      _initReelController(centerIndex + 1);
    }
    // Preload previous reel
    if (centerIndex - 1 >= 0) {
      _initReelController(centerIndex - 1);
    }
    // Dispose distant controllers to prevent memory leaks
    final toRemove = <int>[];
    _controllers.forEach((idx, ctrl) {
      if ((idx - centerIndex).abs() > 2) {
        ctrl.pause();
        ctrl.dispose();
        toRemove.add(idx);
      }
    });
    for (final idx in toRemove) {
      _controllers.remove(idx);
      _initializing.remove(idx);
    }
  }

  void _onReelPageChanged(int index) {
    setState(() => _currentPage = index);

    // Pause all non-current controllers
    _controllers.forEach((idx, ctrl) {
      if (idx != index) {
        ctrl.pause();
      }
    });

    // Play current controller if ready, or initialize it
    if (_controllers.containsKey(index)) {
      _controllers[index]!.seekTo(Duration.zero);
      _controllers[index]!.play();
      _recordView(index);
    } else {
      _initReelController(index);
    }

    _preloadAdjacentReels(index);
  }

  void _recordView(int index) {
    if (index < 0 || index >= _items.length) return;
    final id = _items[index]['id'];
    if (id is num) {
      _hubApi.view(id.toInt());
    }
  }

  void _togglePlayPause() {
    final ctrl = _controllers[_currentPage];
    if (ctrl == null || !ctrl.value.isInitialized) return;

    if (ctrl.value.isPlaying) {
      ctrl.pause();
      _flashCenterIcon(Icons.pause);
    } else {
      ctrl.play();
      _flashCenterIcon(Icons.play_arrow);
    }
    setState(() {});
  }

  void _flashCenterIcon(IconData icon) {
    _centerIconTimer?.cancel();
    setState(() {
      _centerIcon = icon;
      _showCenterIcon = true;
    });
    _centerIconTimer = Timer(const Duration(milliseconds: 600), () {
      if (mounted) setState(() => _showCenterIcon = false);
    });
  }

  Future<void> _toggleLikeReel(int index) async {
    if (index < 0 || index >= _items.length) return;
    final item = _items[index];
    final id = item['id'];
    if (id is! num) return;

    final isLiked = _likedReels.contains(index);
    setState(() {
      if (isLiked) {
        _likedReels.remove(index);
        _likeCounts[index] = (_likeCounts[index] ?? 1) - 1;
      } else {
        _likedReels.add(index);
        _likeCounts[index] = (_likeCounts[index] ?? 0) + 1;
        _flashCenterIcon(Icons.favorite);
      }
    });

    try {
      await _hubApi.like(id.toInt());
    } catch (_) {}
  }

  Future<void> _toggleBookmarkReel(int index) async {
    if (index < 0 || index >= _items.length) return;
    final item = _items[index];
    final id = item['id'];
    if (id is! num) return;

    final isBookmarked = _bookmarkedReels.contains(index);
    setState(() {
      if (isBookmarked) {
        _bookmarkedReels.remove(index);
      } else {
        _bookmarkedReels.add(index);
      }
    });

    try {
      await _hubApi.bookmark(id.toInt());
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(_bookmarkedReels.contains(index) ? 'Saved reel' : 'Removed from saved'),
          duration: const Duration(seconds: 2),
        ),
      );
    } catch (_) {}
  }

  Future<void> _openCommentsSheet(int index) async {
    if (index < 0 || index >= _items.length) return;
    final item = _items[index];
    final id = item['id'];
    if (id is! num) return;

    final commentsRes = await _hubApi.comments(id.toInt());
    List<Map<String, dynamic>> comments = commentsRes['success'] == true
        ? ModuleTheme.toList(commentsRes['comments'])
        : [];

    if (!mounted) return;
    final commentInputCtrl = TextEditingController();

    await showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.white,
      shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(20))),
      builder: (sheetCtx) => StatefulBuilder(
        builder: (ctx, setSheetState) {
          return Padding(
            padding: EdgeInsets.only(bottom: MediaQuery.of(sheetCtx).viewInsets.bottom),
            child: SafeArea(
              child: SizedBox(
                height: 480,
                child: Column(
                  children: [
                    Container(
                      margin: const EdgeInsets.symmetric(vertical: 8),
                      height: 4,
                      width: 40,
                      decoration: BoxDecoration(color: Colors.grey.shade300, borderRadius: BorderRadius.circular(2)),
                    ),
                    Padding(
                      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
                      child: Text('Comments (${comments.length})',
                          style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 16)),
                    ),
                    const Divider(height: 1),
                    Expanded(
                      child: comments.isEmpty
                          ? const Center(
                              child: Text('No comments yet. Start the conversation!',
                                  style: TextStyle(color: Color(0xFF94A3B8))),
                            )
                          : ListView.builder(
                              itemCount: comments.length,
                              itemBuilder: (_, i) {
                                final c = comments[i];
                                final u = c['username']?.toString() ?? 'User';
                                final t = c['text']?.toString() ?? '';
                                return ListTile(
                                  leading: CircleAvatar(
                                    radius: 16,
                                    backgroundColor: const Color(0xFFF43F5E).withValues(alpha: 0.15),
                                    child: Text(u.isNotEmpty ? u[0].toUpperCase() : 'U',
                                        style: const TextStyle(fontSize: 12, fontWeight: FontWeight.bold, color: Color(0xFFF43F5E))),
                                  ),
                                  title: Text(u, style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 13)),
                                  subtitle: Text(t, style: const TextStyle(color: Color(0xFF334155), fontSize: 13)),
                                );
                              },
                            ),
                    ),
                    const Divider(height: 1),
                    Padding(
                      padding: const EdgeInsets.all(12),
                      child: Row(
                        children: [
                          Expanded(
                            child: TextField(
                              controller: commentInputCtrl,
                              decoration: InputDecoration(
                                hintText: 'Add a comment...',
                                isDense: true,
                                contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
                                border: OutlineInputBorder(borderRadius: BorderRadius.circular(24)),
                              ),
                            ),
                          ),
                          const SizedBox(width: 8),
                          IconButton(
                            icon: const Icon(Icons.send, color: Color(0xFFF43F5E)),
                            onPressed: () async {
                              final text = commentInputCtrl.text.trim();
                              if (text.isEmpty) return;
                              commentInputCtrl.clear();
                              await _hubApi.comment(id.toInt(), text);
                              final updated = await _hubApi.comments(id.toInt());
                              if (sheetCtx.mounted && updated['success'] == true) {
                                setSheetState(() {
                                  comments = ModuleTheme.toList(updated['comments']);
                                });
                              }
                            },
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
            ),
          );
        },
      ),
    );
    commentInputCtrl.dispose();
  }

  void _shareReel(int index) {
    ScaffoldMessenger.of(context).showSnackBar(
      const SnackBar(content: Text('Reel link copied to clipboard!'), duration: Duration(seconds: 2)),
    );
  }

  @override
  void dispose() {
    _centerIconTimer?.cancel();
    _pageController.dispose();
    for (final ctrl in _controllers.values) {
      ctrl.pause();
      ctrl.dispose();
    }
    _controllers.clear();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    if (widget.mode == VideoFeedMode.reels) {
      return _buildReelsScaffold();
    }
    return _buildVideosScaffold();
  }

  // --- Instagram-style Full Screen Vertical Reels Feed ---

  Widget _buildReelsScaffold() {
    return Scaffold(
      backgroundColor: Colors.black,
      body: _loading
          ? const Center(child: CircularProgressIndicator(color: Colors.white))
          : _error != null
              ? Center(
                  child: Padding(
                    padding: const EdgeInsets.all(24),
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        const Icon(Icons.error_outline, color: Colors.white70, size: 48),
                        const SizedBox(height: 12),
                        Text(_error!, style: const TextStyle(color: Colors.white70), textAlign: TextAlign.center),
                        const SizedBox(height: 16),
                        ElevatedButton.icon(
                          onPressed: _load,
                          icon: const Icon(Icons.refresh),
                          label: const Text('Try Again'),
                        ),
                      ],
                    ),
                  ),
                )
              : _items.isEmpty
                  ? Center(
                      child: Column(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          const Icon(Icons.movie_creation_outlined, color: Colors.white54, size: 64),
                          const SizedBox(height: 16),
                          const Text('No reels found', style: TextStyle(color: Colors.white, fontSize: 18, fontWeight: FontWeight.bold)),
                          const SizedBox(height: 8),
                          const Text('Check back later for new reels!', style: TextStyle(color: Colors.white54)),
                          const SizedBox(height: 20),
                          OutlinedButton.icon(
                            style: OutlinedButton.styleFrom(foregroundColor: Colors.white),
                            onPressed: () => Navigator.of(context).pop(),
                            icon: const Icon(Icons.arrow_back),
                            label: const Text('Back to Dashboard'),
                          ),
                        ],
                      ),
                    )
                  : Stack(
                      children: [
                        // Vertical PageView for snapping reels
                        PageView.builder(
                          scrollDirection: Axis.vertical,
                          controller: _pageController,
                          itemCount: _items.length,
                          onPageChanged: _onReelPageChanged,
                          itemBuilder: (ctx, i) => _buildReelPage(i),
                        ),

                        // Top header overlay (Back button & Title)
                        Positioned(
                          top: 0,
                          left: 0,
                          right: 0,
                          child: SafeArea(
                            child: Padding(
                              padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
                              child: Row(
                                children: [
                                  GestureDetector(
                                    onTap: () => Navigator.of(context).pop(),
                                    child: Container(
                                      padding: const EdgeInsets.all(8),
                                      decoration: BoxDecoration(
                                        color: Colors.black.withValues(alpha: 0.5),
                                        shape: BoxShape.circle,
                                      ),
                                      child: const Icon(Icons.arrow_back, color: Colors.white, size: 22),
                                    ),
                                  ),
                                  const SizedBox(width: 14),
                                  const Text(
                                    'Reels',
                                    style: TextStyle(
                                      color: Colors.white,
                                      fontSize: 20,
                                      fontWeight: FontWeight.w800,
                                      shadows: [Shadow(color: Colors.black87, blurRadius: 4)],
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          ),
                        ),
                      ],
                    ),
    );
  }

  Widget _buildReelPage(int index) {
    final item = _items[index];
    final ctrl = _controllers[index];
    final isInitialized = ctrl != null && ctrl.value.isInitialized;
    final isBuffering = ctrl != null && ctrl.value.isBuffering;

    final creator = item['creator'] is Map ? Map<String, dynamic>.from(item['creator'] as Map) : null;
    final creatorName = creator?['name']?.toString() ?? item['userName']?.toString() ?? 'Creator';
    final creatorHandle = creator?['handle']?.toString() ?? item['userHandle']?.toString() ?? ('@' + creatorName.replaceAll(' ', '').toLowerCase());
    final creatorPhoto = creator?['profilePhoto']?.toString() ?? item['userPhoto']?.toString();
    final creatorId = creator?['id'] is num ? (creator!['id'] as num).toInt() : null;

    final isLiked = _likedReels.contains(index);
    final likeCount = _likeCounts[index] ?? (item['likeCount'] as num?)?.toInt() ?? 0;
    final isBookmarked = _bookmarkedReels.contains(index);
    final commentCount = (item['commentCount'] as num?)?.toInt() ?? 0;

    final caption = item['description']?.toString() ?? item['title']?.toString() ?? '';
    final thumb = _mediaUrl(item['thumbnailPath']?.toString());

    return GestureDetector(
      onTap: _togglePlayPause,
      onDoubleTap: () => _toggleLikeReel(index),
      child: Stack(
        fit: StackFit.expand,
        children: [
          // Background Video Player or Thumbnail
          if (isInitialized)
            SizedBox.expand(
              child: FittedBox(
                fit: BoxFit.cover,
                child: SizedBox(
                  width: ctrl.value.size.width,
                  height: ctrl.value.size.height,
                  child: VideoPlayer(ctrl),
                ),
              ),
            )
          else if (thumb.isNotEmpty)
            Image.network(thumb, fit: BoxFit.cover)
          else
            Container(color: const Color(0xFF1E293B)),

          // Gradient overlays for readability
          Positioned.fill(
            child: DecoratedBox(
              decoration: BoxDecoration(
                gradient: LinearGradient(
                  begin: Alignment.topCenter,
                  end: Alignment.bottomCenter,
                  colors: [
                    Colors.black.withValues(alpha: 0.4),
                    Colors.transparent,
                    Colors.transparent,
                    Colors.black.withValues(alpha: 0.8),
                  ],
                  stops: const [0.0, 0.2, 0.6, 1.0],
                ),
              ),
            ),
          ),

          // Loading/Buffering indicator
          if (!isInitialized || isBuffering)
            const Center(
              child: CircularProgressIndicator(color: Colors.white, strokeWidth: 3),
            ),

          // Animated Play / Pause Icon in Center
          if (_showCenterIcon && index == _currentPage)
            Center(
              child: Container(
                padding: const EdgeInsets.all(16),
                decoration: BoxDecoration(
                  color: Colors.black.withValues(alpha: 0.6),
                  shape: BoxShape.circle,
                ),
                child: Icon(_centerIcon, size: 50, color: _centerIcon == Icons.favorite ? Colors.redAccent : Colors.white),
              ),
            ),

          // Right Side Overlay Actions (Like, Comment, Save, Share)
          Positioned(
            right: 12,
            bottom: 30,
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                // Creator Avatar with follow badge
                GestureDetector(
                  onTap: () {
                    if (creatorId != null) {
                      Navigator.of(context).push(
                        MaterialPageRoute(builder: (_) => CreatorProfileScreen(creatorId: creatorId)),
                      );
                    }
                  },
                  child: Stack(
                    alignment: Alignment.bottomCenter,
                    clipBehavior: Clip.none,
                    children: [
                      Container(
                        decoration: BoxDecoration(
                          shape: BoxShape.circle,
                          border: Border.all(color: Colors.white, width: 2),
                        ),
                        child: CircleAvatar(
                          radius: 22,
                          backgroundColor: const Color(0xFFF43F5E),
                          backgroundImage: creatorPhoto != null && creatorPhoto.isNotEmpty
                              ? NetworkImage(_mediaUrl(creatorPhoto))
                              : null,
                          child: creatorPhoto == null || creatorPhoto.isEmpty
                              ? Text(creatorName.isNotEmpty ? creatorName[0].toUpperCase() : 'C',
                                  style: const TextStyle(fontWeight: FontWeight.bold, color: Colors.white))
                              : null,
                        ),
                      ),
                      if (creatorId != null && !_followedCreators.contains(creatorId))
                        Positioned(
                          bottom: -6,
                          child: GestureDetector(
                            onTap: () async {
                              setState(() => _followedCreators.add(creatorId));
                              await _hubApi.follow(creatorId);
                            },
                            child: Container(
                              padding: const EdgeInsets.all(2),
                              decoration: const BoxDecoration(color: Color(0xFFF43F5E), shape: BoxShape.circle),
                              child: const Icon(Icons.add, size: 14, color: Colors.white),
                            ),
                          ),
                        ),
                    ],
                  ),
                ),
                const SizedBox(height: 20),

                // Like Button
                _reelActionButton(
                  icon: isLiked ? Icons.favorite : Icons.favorite_border,
                  iconColor: isLiked ? const Color(0xFFF43F5E) : Colors.white,
                  label: '$likeCount',
                  onTap: () => _toggleLikeReel(index),
                ),
                const SizedBox(height: 16),

                // Comment Button
                _reelActionButton(
                  icon: Icons.chat_bubble_outline,
                  iconColor: Colors.white,
                  label: '$commentCount',
                  onTap: () => _openCommentsSheet(index),
                ),
                const SizedBox(height: 16),

                // Bookmark / Save Button
                _reelActionButton(
                  icon: isBookmarked ? Icons.bookmark : Icons.bookmark_border,
                  iconColor: isBookmarked ? const Color(0xFFF59E0B) : Colors.white,
                  label: isBookmarked ? 'Saved' : 'Save',
                  onTap: () => _toggleBookmarkReel(index),
                ),
                const SizedBox(height: 16),

                // Share Button
                _reelActionButton(
                  icon: Icons.share_outlined,
                  iconColor: Colors.white,
                  label: 'Share',
                  onTap: () => _shareReel(index),
                ),
              ],
            ),
          ),

          // Bottom Left Overlay Information (Creator, Caption, Audio)
          Positioned(
            left: 16,
            right: 80,
            bottom: 30,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              mainAxisSize: MainAxisSize.min,
              children: [
                // Creator Handle & Verified
                InkWell(
                  onTap: () {
                    if (creatorId != null) {
                      Navigator.of(context).push(
                        MaterialPageRoute(builder: (_) => CreatorProfileScreen(creatorId: creatorId)),
                      );
                    }
                  },
                  child: Row(
                    children: [
                      Text(
                        creatorHandle,
                        style: const TextStyle(
                          color: Colors.white,
                          fontSize: 15,
                          fontWeight: FontWeight.w800,
                          shadows: [Shadow(color: Colors.black87, blurRadius: 4)],
                        ),
                      ),
                      if (creator?['verified'] == true) ...[
                        const SizedBox(width: 4),
                        const Icon(Icons.verified, color: Color(0xFF38BDF8), size: 16),
                      ],
                    ],
                  ),
                ),
                const SizedBox(height: 6),

                // Caption / Description
                if (caption.isNotEmpty)
                  Text(
                    caption,
                    maxLines: 3,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(
                      color: Colors.white,
                      fontSize: 13,
                      height: 1.3,
                      shadows: [Shadow(color: Colors.black87, blurRadius: 4)],
                    ),
                  ),
                const SizedBox(height: 8),

                // Audio Track badge
                Row(
                  children: [
                    const Icon(Icons.music_note, color: Colors.white, size: 14),
                    const SizedBox(width: 6),
                    Expanded(
                      child: Text(
                        'Original Audio · $creatorName',
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(
                          color: Colors.white70,
                          fontSize: 12,
                          shadows: [Shadow(color: Colors.black87, blurRadius: 4)],
                        ),
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _reelActionButton({
    required IconData icon,
    required Color iconColor,
    required String label,
    required VoidCallback onTap,
  }) {
    return GestureDetector(
      onTap: onTap,
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Container(
            padding: const EdgeInsets.all(8),
            decoration: BoxDecoration(
              color: Colors.black.withValues(alpha: 0.35),
              shape: BoxShape.circle,
            ),
            child: Icon(icon, color: iconColor, size: 28),
          ),
          const SizedBox(height: 4),
          Text(
            label,
            style: const TextStyle(
              color: Colors.white,
              fontSize: 12,
              fontWeight: FontWeight.w700,
              shadows: [Shadow(color: Colors.black87, blurRadius: 4)],
            ),
          ),
        ],
      ),
    );
  }

  // --- Standard Videos List View ---

  Widget _buildVideosScaffold() {
    return Scaffold(
      backgroundColor: const Color(0xFFF8FAFC),
      appBar: FdfAppBar(
        title: Text(widget.title),
        backgroundColor: Colors.white,
        foregroundColor: ModuleTheme.navy,
      ),
      body: _loading
          ? ModuleTheme.loading()
          : _error != null
              ? ModuleTheme.errorView(_error!, _load)
              : RefreshIndicator(
                  onRefresh: _load,
                  child: _items.isEmpty
                      ? ListView(
                          children: const [
                            SizedBox(height: 80),
                            Center(child: Text('No content yet.')),
                          ],
                        )
                      : ListView.separated(
                          padding: const EdgeInsets.all(16),
                          itemCount: _items.length,
                          separatorBuilder: (_, __) => const SizedBox(height: 12),
                          itemBuilder: (_, i) {
                            final item = _items[i];
                            final thumb = _mediaUrl(item['thumbnailPath']?.toString());
                            return Card(
                              elevation: 2,
                              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                              clipBehavior: Clip.antiAlias,
                              child: InkWell(
                                onTap: () => Navigator.of(context).push(
                                  MaterialPageRoute(builder: (_) => InAppVideoPlayerScreen(video: item)),
                                ),
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Stack(
                                      alignment: Alignment.center,
                                      children: [
                                        if (thumb.isNotEmpty)
                                          AspectRatio(
                                            aspectRatio: 16 / 9,
                                            child: Image.network(
                                              thumb,
                                              fit: BoxFit.cover,
                                              errorBuilder: (_, __, ___) => Container(
                                                color: const Color(0xFFE2E8F0),
                                                child: const Icon(Icons.play_circle_outline, size: 48),
                                              ),
                                            ),
                                          )
                                        else
                                          Container(
                                            height: 160,
                                            color: const Color(0xFF1E293B),
                                            child: const Center(
                                              child: Icon(Icons.movie_outlined, size: 48, color: Colors.white54),
                                            ),
                                          ),
                                        Container(
                                          padding: const EdgeInsets.all(12),
                                          decoration: BoxDecoration(
                                            color: Colors.black.withValues(alpha: 0.6),
                                            shape: BoxShape.circle,
                                          ),
                                          child: const Icon(Icons.play_arrow, color: Colors.white, size: 36),
                                        ),
                                      ],
                                    ),
                                    Padding(
                                      padding: const EdgeInsets.all(14),
                                      child: Column(
                                        crossAxisAlignment: CrossAxisAlignment.start,
                                        children: [
                                          Text(
                                            item['title']?.toString() ?? 'Video',
                                            style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 16),
                                          ),
                                          if (item['description'] != null) ...[
                                            const SizedBox(height: 6),
                                            Text(
                                              item['description'].toString(),
                                              maxLines: 2,
                                              overflow: TextOverflow.ellipsis,
                                              style: const TextStyle(
                                                color: ModuleTheme.textGray,
                                                fontSize: 13,
                                              ),
                                            ),
                                          ],
                                          const SizedBox(height: 8),
                                          Row(
                                            children: [
                                              Text(
                                                '👁 ${item['viewCount'] ?? 0} views · ❤ ${item['likeCount'] ?? 0} likes',
                                                style: const TextStyle(fontSize: 12, color: ModuleTheme.textGray),
                                              ),
                                              const Spacer(),
                                              const Text(
                                                'Watch now',
                                                style: TextStyle(fontSize: 12, fontWeight: FontWeight.bold, color: Color(0xFFF43F5E)),
                                              ),
                                            ],
                                          ),
                                        ],
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                            );
                          },
                        ),
                ),
    );
  }
}
