import 'dart:async';

import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../screens/safety/sos_partner_track_screen.dart';
import '../config/feature_flags.dart';
import '../services/auth_state.dart';
import '../services/navigation_service.dart';

/// Polls for SOS alerts aimed at the signed-in member and shows Accept / Reject.
class SosIncomingWatcher extends StatefulWidget {
  const SosIncomingWatcher({super.key, required this.child});

  final Widget child;

  @override
  State<SosIncomingWatcher> createState() => _SosIncomingWatcherState();
}

class _SosIncomingWatcherState extends State<SosIncomingWatcher> with WidgetsBindingObserver {
  Timer? _timer;
  bool _showing = false;
  final Set<int> _handled = {};

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    _timer = Timer.periodic(const Duration(seconds: 4), (_) => _poll());
    WidgetsBinding.instance.addPostFrameCallback((_) => _poll());
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _timer?.cancel();
    super.dispose();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed) _poll();
  }

  Future<void> _poll() async {
    if (!sosBackendEnabled) return;
    if (!mounted || _showing) return;
    final auth = context.read<AuthState>();
    if (!auth.loggedIn) return;
    Map<String, dynamic> res;
    try {
      res = await auth.api.get('/api/sos/incoming');
    } catch (_) {
      return;
    }
    if (!mounted || res['success'] != true || res['alerts'] is! List) return;
    Map<String, dynamic>? pending;
    for (final raw in res['alerts'] as List) {
      if (raw is! Map) continue;
      final alert = Map<String, dynamic>.from(raw);
      final id = alert['sosId'] is int ? alert['sosId'] as int : int.tryParse('${alert['sosId']}');
      if (id == null || _handled.contains(id)) continue;
      if ((alert['responseStatus']?.toString() ?? 'PENDING').toUpperCase() != 'PENDING') {
        continue;
      }
      pending = alert;
      break;
    }
    if (pending == null) return;
    final id = pending['sosId'] is int ? pending['sosId'] as int : int.tryParse('${pending['sosId']}')!;
    final name = pending['senderName']?.toString().trim();
    final sender = (name == null || name.isEmpty) ? 'Your friend' : name;
    final nav = NavigationService.navigatorKey.currentState;
    if (nav == null || !nav.mounted) return;

    _showing = true;
    String? choice;
    try {
      choice = await nav.push<String>(MaterialPageRoute(
        fullscreenDialog: true,
        builder: (ctx) => Scaffold(
          backgroundColor: const Color(0xFF7F1D1D),
          body: SafeArea(
            child: Padding(
              padding: const EdgeInsets.all(24),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  const Spacer(),
                  const Icon(Icons.emergency, color: Colors.white, size: 72),
                  const SizedBox(height: 18),
                  Text(
                    '$sender is in danger',
                    textAlign: TextAlign.center,
                    style: const TextStyle(color: Colors.white, fontSize: 32, fontWeight: FontWeight.w800, height: 1.1),
                  ),
                  const SizedBox(height: 12),
                  const Text(
                    'Respond fast. Accept to follow their live location, or reject if you cannot help.',
                    textAlign: TextAlign.center,
                    style: TextStyle(color: Colors.white, fontSize: 16, height: 1.4),
                  ),
                  const Spacer(),
                  FilledButton(
                    style: FilledButton.styleFrom(
                      backgroundColor: Colors.white,
                      foregroundColor: const Color(0xFF7F1D1D),
                      minimumSize: const Size.fromHeight(52),
                    ),
                    onPressed: () => Navigator.pop(ctx, 'accept'),
                    child: const Text('Accept'),
                  ),
                  const SizedBox(height: 10),
                  OutlinedButton(
                    style: OutlinedButton.styleFrom(
                      foregroundColor: Colors.white,
                      side: const BorderSide(color: Colors.white),
                      minimumSize: const Size.fromHeight(52),
                    ),
                    onPressed: () => Navigator.pop(ctx, 'reject'),
                    child: const Text('Reject'),
                  ),
                ],
              ),
            ),
          ),
        ),
      ));
    } finally {
      _showing = false;
    }
    if (!mounted || choice == null) return;
    _handled.add(id);
    try {
      await auth.api.post(
        '/api/sos/incoming/$id/respond',
        body: {'action': choice == 'accept' ? 'ACCEPT' : 'REJECT'},
      );
    } catch (_) {}
    if (choice == 'accept' && mounted) {
      nav.push(MaterialPageRoute(
        builder: (_) => SosPartnerTrackScreen(sosId: id, senderName: sender),
      ));
    }
  }

  @override
  Widget build(BuildContext context) => widget.child;
}
