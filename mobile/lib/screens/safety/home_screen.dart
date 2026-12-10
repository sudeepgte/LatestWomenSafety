import 'dart:async';

import 'package:flutter/material.dart';
import '../../widgets/fdf_app_bar.dart';
import 'package:flutter/services.dart';
import 'package:geolocator/geolocator.dart';
import 'package:provider/provider.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../services/auth_state.dart';
import '../../services/background_location_service.dart';
import '../../config/feature_flags.dart';
import '../../services/sos_proof_recorder.dart';
import '../../services/sos_service.dart';
import '../../widgets/safety_map.dart';
import '../user/profile_screen.dart';
import 'sos_history_screen.dart';

class HomeScreen extends StatefulWidget {
  const HomeScreen({super.key});

  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> {
  static const Color _sosRed = Color(0xFFB71C1C);
  static const Color _navy = Color(0xFF1E1B4B);

  bool _bootstrapping = true;
  bool _triggering = false;
  bool _countdownActive = false;
  int _countdown = 15;
  Timer? _countdownTimer;
  Timer? _pollTimer;

  int? _activeSosId;
  Map<String, dynamic>? _status;
  String? _banner;
  String? _autoCallPhone;
  String? _mapsLink;
  int _contactCount = 0;
  List<Map<String, dynamic>> _whatsappShares = [];

  late SosService _sos;

  @override
  void initState() {
    super.initState();
    _sos = SosService(context.read<AuthState>().api);
    _bootstrap();
  }

  @override
  void dispose() {
    _countdownTimer?.cancel();
    _pollTimer?.cancel();
    super.dispose();
  }

  Future<void> _bootstrap() async {
    setState(() => _bootstrapping = true);
    try {
      await _sos.flushPendingCancels();
      await _loadContactCount();
      final active = await _sos.getActive();
      if (!mounted) return;
      if (active['_status'] == 401) {
        setState(() {
          _banner = 'Session expired — please sign in again to use SOS';
          _bootstrapping = false;
        });
        return;
      }
      if (active['success'] == true && active['active'] == true) {
        final id = _asInt(active['sosId']);
        if (id != null) {
          _activeSosId = id;
          _autoCallPhone = active['autoCallPhone']?.toString();
          _mapsLink = active['mapsLink']?.toString();
          BackgroundLocationService.instance.startSosTracking(id, context.read<AuthState>().api);
          await _refreshStatus();
          _startPolling();
        }
      } else if (active['success'] == false) {
        _banner = active['error']?.toString() ?? 'Could not check SOS status';
      }
    } catch (e) {
      if (mounted) _banner = 'Could not reach server: $e';
    }
    if (mounted) setState(() => _bootstrapping = false);
  }

  Future<void> _loadContactCount() async {
    try {
      final res = await context.read<AuthState>().api.get('/api/me/trusted-contacts');
      if (res['success'] == true && res['contacts'] is List) {
        _contactCount = (res['contacts'] as List).length;
      }
    } catch (_) {}
  }

  void _startPolling() {
    _pollTimer?.cancel();
    _pollTimer = Timer.periodic(const Duration(seconds: 3), (_) => _refreshStatus());
  }

  void _stopPolling() {
    _pollTimer?.cancel();
    _pollTimer = null;
  }

  Future<void> _refreshStatus() async {
    final id = _activeSosId;
    if (id == null) return;
    try {
      final res = await _sos.getStatus(id);
      if (!mounted) return;
      if (res['success'] == true) {
        setState(() {
          _status = res;
          _autoCallPhone = res['autoCallPhone']?.toString() ?? _autoCallPhone;
          _mapsLink = res['mapsLink']?.toString() ?? _mapsLink;
        });
        final status = res['status']?.toString().toUpperCase();
        if (status == 'CANCELLED' || status == 'RESOLVED') {
          _stopPolling();
          unawaited(BackgroundLocationService.instance.stopSosTracking());
          final api = context.read<AuthState>().api;
          await SosProofRecorder.instance.stop(upload: true, api: api);
          if (!mounted) return;
          setState(() {
            _activeSosId = null;
            _status = null;
            _banner = 'SOS ended ($status)';
          });
        }
      }
    } catch (_) {}
  }

  void _beginCountdown() {
    if (_activeSosId != null || _triggering || _countdownActive) return;
    if (!sosBackendEnabled) {
      showDialog<void>(
        context: context,
        builder: (ctx) => AlertDialog(
          title: const Text('SOS is not active'),
          content: const Text(
            'Emergency SOS is preserved in this app but is not connected to a live dispatch service. If you are in danger, use your phone\'s emergency dialer.',
          ),
          actions: [
            TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('Close')),
          ],
        ),
      );
      return;
    }
    if (_contactCount == 0) {
      _requireEmergencyContact();
      return;
    }
    _startCountdown();
  }

  void _startCountdown() {
    HapticFeedback.heavyImpact();
    setState(() {
      _countdownActive = true;
      _countdown = 5;
      _banner = null;
    });
    _countdownTimer?.cancel();
    _countdownTimer = Timer.periodic(const Duration(seconds: 1), (t) {
      if (!mounted) {
        t.cancel();
        return;
      }
      if (_countdown <= 1) {
        t.cancel();
        setState(() => _countdownActive = false);
        _executeSos();
      } else {
        setState(() => _countdown--);
      }
    });
  }

  Future<void> _requireEmergencyContact() async {
    final go = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Emergency contact required'),
        content: const Text(
          'Add at least one contact as an emergency contact before you can send SOS.',
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Not now')),
          FilledButton(
            style: FilledButton.styleFrom(backgroundColor: _sosRed),
            onPressed: () => Navigator.pop(ctx, true),
            child: const Text('Add contact'),
          ),
        ],
      ),
    );
    if (go == true && mounted) {
      await _openProfileAndRefresh();
    }
  }

  Future<void> _openProfileAndRefresh() async {
    await Navigator.of(context).push(
      MaterialPageRoute(
        builder: (_) => const ProfileScreen(focusEmergencyContacts: true),
      ),
    );
    if (!mounted) return;
    await _loadContactCount();
    setState(() {});
  }

  Future<Position?> _currentPosition() async {
    var permission = await Geolocator.checkPermission();
    if (permission == LocationPermission.denied) {
      permission = await Geolocator.requestPermission();
    }
    if (permission == LocationPermission.denied ||
        permission == LocationPermission.deniedForever) {
      if (mounted) {
        setState(() {
          _banner = permission == LocationPermission.deniedForever
              ? 'Location permanently denied — enable it in phone Settings for SOS'
              : 'Location permission is required for SOS';
        });
      }
      return null;
    }
    if (!await Geolocator.isLocationServiceEnabled()) {
      if (mounted) {
        setState(() => _banner = 'Turn on GPS / Location services to send SOS');
      }
      return null;
    }
    try {
      return await Geolocator.getCurrentPosition(
        locationSettings: const LocationSettings(
          accuracy: LocationAccuracy.high,
          timeLimit: Duration(seconds: 20),
        ),
      );
    } catch (e) {
      if (mounted) {
        setState(() => _banner = 'Could not get GPS location. Try again outdoors.');
      }
      return null;
    }
  }

  void _cancelCountdown() {
    _countdownTimer?.cancel();
    setState(() {
      _countdownActive = false;
      _countdown = 5;
      _banner = 'SOS cancelled — false alarm';
    });
  }

  Future<void> _executeSos() async {
    setState(() {
      _triggering = true;
      _banner = 'Getting your location…';
    });

    final pos = await _currentPosition();
    if (!mounted) return;
    if (pos == null) {
      setState(() => _banner = 'GPS unavailable — sending SOS alert without coordinates…');
    } else {
      setState(() => _banner = 'Sending emergency alerts…');
    }

    try {
      final res = await _sos.trigger(
        latitude: pos?.latitude,
        longitude: pos?.longitude,
        accuracy: pos?.accuracy,
      );
      if (!mounted) return;
      if (res['success'] == true) {
        final id = _asInt(res['sosId']);
        final rawShares = res['whatsappShares'];
        final shares = rawShares is List
            ? rawShares.map((e) => Map<String, dynamic>.from(e as Map)).toList()
            : <Map<String, dynamic>>[];
        setState(() {
          _activeSosId = id;
          _autoCallPhone = res['autoCallPhone']?.toString();
          _mapsLink = res['mapsLink']?.toString();
          _whatsappShares = shares;
          _triggering = false;
          _banner = res['alreadyActive'] == true
              ? (res['message']?.toString() ?? 'SOS already active')
              : (res['message']?.toString() ??
                  'SOS activated · ${res['contactsNotified'] ?? 0} contacts notified');
        });
        if (id != null) {
          unawaited(BackgroundLocationService.instance.startSosTracking(
            id,
            context.read<AuthState>().api,
          ));
          await _refreshStatus();
          _startPolling();
        }
      } else if (res['_status'] == 401) {
        setState(() {
          _triggering = false;
          _banner = 'Session expired — sign in again to send SOS';
        });
      } else {
        setState(() {
          _triggering = false;
          _banner = res['error']?.toString() ?? 'SOS failed';
        });
      }
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _triggering = false;
        _banner = 'Network error: $e';
      });
    }
  }

  Future<void> _openWhatsAppShare() async {
    if (_whatsappShares.isEmpty) {
      _showSnack('No WhatsApp share link available.');
      return;
    }
    final first = _whatsappShares.first;
    final waRaw = first['whatsappNumber']?.toString() ?? '';
    final digits = waRaw.replaceAll(RegExp(r'\D'), '');
    if (digits.isEmpty) {
      _showSnack('Contact phone number is missing.');
      return;
    }
    final withCountry = digits.length == 10 ? '91$digits' : digits;
    final text = first['message']?.toString() ??
        'EMERGENCY SOS! ${_mapsLink != null ? 'Live location: $_mapsLink' : 'GPS location unavailable.'}';
    final uri = Uri.parse('https://wa.me/$withCountry?text=${Uri.encodeComponent(text)}');
    if (await canLaunchUrl(uri)) {
      await launchUrl(uri, mode: LaunchMode.externalApplication);
    } else {
      _showSnack('WhatsApp is not installed on this device.');
    }
  }

  Future<void> _callEmergency() async {
    final phone = (_autoCallPhone == null ||
            _autoCallPhone!.isEmpty ||
            _autoCallPhone == 'null')
        ? '100'
        : _autoCallPhone!;
    final uri = Uri(scheme: 'tel', path: phone);
    try {
      final ok = await launchUrl(uri);
      if (!ok && mounted) {
        _showSnack('Could not open dialer for $phone');
      }
    } catch (_) {
      if (mounted) _showSnack('Cannot open phone dialer');
    }
  }

  Future<void> _openMaps() async {
    final link = _mapsLink ?? _status?['mapsLink']?.toString();
    if (link == null || link.isEmpty) {
      _showSnack('No location link available');
      return;
    }
    final uri = Uri.parse(link);
    if (await canLaunchUrl(uri)) {
      await launchUrl(uri, mode: LaunchMode.externalApplication);
    } else {
      _showSnack('Cannot open maps');
    }
  }

  Future<void> _cancelActiveSos() async {
    final id = _activeSosId;
    if (id == null) return;
    final confirm = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Cancel SOS?'),
        content: const Text('This will stop the active emergency alert.'),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Keep active')),
          FilledButton(
            onPressed: () => Navigator.pop(ctx, true),
            child: const Text('Cancel SOS'),
          ),
        ],
      ),
    );
    if (confirm != true || !mounted) return;

    try {
      final res = await _sos.cancel(id);
      if (!mounted) return;
      _stopPolling();
      unawaited(BackgroundLocationService.instance.stopSosTracking());
      final api = context.read<AuthState>().api;
      await SosProofRecorder.instance.stop(upload: true, api: api);
      if (!mounted) return;
      if (res['success'] == true) {
        setState(() {
          _activeSosId = null;
          _status = null;
          _banner = res['message']?.toString() ?? 'SOS ended on server';
        });
      } else {
        await _sos.queuePendingCancel(id);
        setState(() {
          _activeSosId = null;
          _status = null;
          _banner = 'Local tracking stopped. Server termination queued for sync.';
        });
      }
    } catch (_) {
      _stopPolling();
      unawaited(BackgroundLocationService.instance.stopSosTracking());
      final api = context.read<AuthState>().api;
      await SosProofRecorder.instance.stop(upload: false, api: api);
      await _sos.queuePendingCancel(id);
      if (!mounted) return;
      setState(() {
        _activeSosId = null;
        _status = null;
        _banner = 'Offline: local tracking stopped. Server cancel queued to sync when online.';
      });
    }
  }

  void _showSnack(String msg) {
    ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(msg)));
  }

  int? _asInt(dynamic v) {
    if (v is int) return v;
    return int.tryParse('$v');
  }

  bool get _isActive => _activeSosId != null;

  @override
  Widget build(BuildContext context) {
    final auth = context.watch<AuthState>();

    return Scaffold(
      backgroundColor: _isActive ? const Color(0xFFFFF1F2) : null,
      appBar: FdfAppBar(
        title: Text(_isActive ? 'SOS Active' : 'SOS Emergency'),
        backgroundColor: _isActive ? _sosRed : null,
        foregroundColor: _isActive ? Colors.white : null,
        actions: [
          IconButton(
            tooltip: 'SOS History',
            onPressed: () {
              Navigator.of(context).push(
                MaterialPageRoute(builder: (_) => const SosHistoryScreen()),
              );
            },
            icon: const Icon(Icons.history_outlined),
          ),
          IconButton(
            tooltip: 'Trusted contacts',
            onPressed: _openProfileAndRefresh,
            icon: const Icon(Icons.contacts_outlined),
          ),
        ],
      ),
      body: Stack(
        children: [
          if (_bootstrapping)
            const Center(child: CircularProgressIndicator())
          else if (_isActive)
            _ActiveSosBody(
              status: _status,
              sosId: _activeSosId!,
              autoCallPhone: _autoCallPhone,
              hasWhatsappShare: _whatsappShares.isNotEmpty,
              onCall: _callEmergency,
              onMaps: _openMaps,
              onWhatsApp: _openWhatsAppShare,
              onCancel: _cancelActiveSos,
              onRefresh: _refreshStatus,
            )
          else
            _IdleSosBody(
              name: auth.name ?? 'there',
              email: auth.email ?? '',
              contactCount: _contactCount,
              triggering: _triggering,
              banner: _banner,
              onSosTap: _beginCountdown,
              onManageContacts: _openProfileAndRefresh,
            ),
          if (_countdownActive)
            Positioned.fill(
              child: _CountdownOverlay(
                value: _countdown,
                total: 5,
                onCancel: _cancelCountdown,
              ),
            ),
        ],
      ),
    );
  }
}

class _CountdownOverlay extends StatelessWidget {
  const _CountdownOverlay({
    required this.value,
    required this.total,
    required this.onCancel,
  });

  final int value;
  final int total;
  final VoidCallback onCancel;

  @override
  Widget build(BuildContext context) {
    final progress = (total - value) / total;

    return Material(
      color: Colors.black.withValues(alpha: 0.92),
      child: SafeArea(
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            const Icon(Icons.warning_amber_rounded, color: Color(0xFFEF4444), size: 48),
            const SizedBox(height: 16),
            const Text(
              'SOS COUNTDOWN',
              style: TextStyle(
                color: Colors.white,
                fontSize: 18,
                fontWeight: FontWeight.w800,
                letterSpacing: 2,
              ),
            ),
            const SizedBox(height: 28),
            SizedBox(
              width: 180,
              height: 180,
              child: Stack(
                alignment: Alignment.center,
                children: [
                  SizedBox(
                    width: 180,
                    height: 180,
                    child: CircularProgressIndicator(
                      value: progress,
                      strokeWidth: 10,
                      backgroundColor: Colors.white12,
                      color: const Color(0xFFEF4444),
                    ),
                  ),
                  Text(
                    '$value',
                    style: const TextStyle(
                      color: Colors.white,
                      fontSize: 72,
                      fontWeight: FontWeight.w900,
                      height: 1,
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 20),
            Text(
              value == 1 ? 'Sending SOS now…' : 'seconds until SOS is sent',
              style: const TextStyle(color: Colors.white70, fontSize: 15),
            ),
            const SizedBox(height: 12),
            const Padding(
              padding: EdgeInsets.symmetric(horizontal: 32),
              child: Text(
                'Tap cancel if this was pressed by accident.',
                textAlign: TextAlign.center,
                style: TextStyle(color: Colors.white54, fontSize: 13, height: 1.4),
              ),
            ),
            const SizedBox(height: 36),
            FilledButton.icon(
              onPressed: onCancel,
              style: FilledButton.styleFrom(
                backgroundColor: Colors.white,
                foregroundColor: const Color(0xFFB71C1C),
                padding: const EdgeInsets.symmetric(horizontal: 28, vertical: 14),
              ),
              icon: const Icon(Icons.close),
              label: const Text('Cancel SOS', style: TextStyle(fontWeight: FontWeight.w700)),
            ),
          ],
        ),
      ),
    );
  }
}

class _IdleSosBody extends StatelessWidget {
  const _IdleSosBody({
    required this.name,
    required this.email,
    required this.contactCount,
    required this.triggering,
    required this.onSosTap,
    required this.onManageContacts,
    this.banner,
  });

  final String name;
  final String email;
  final int contactCount;
  final bool triggering;
  final String? banner;
  final VoidCallback onSosTap;
  final VoidCallback onManageContacts;

  @override
  Widget build(BuildContext context) {
    return SafeArea(
      child: Padding(
        padding: const EdgeInsets.all(24),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Text('Hi $name', style: Theme.of(context).textTheme.titleLarge),
            Text(email, style: Theme.of(context).textTheme.bodyMedium?.copyWith(color: Colors.black54)),
            if (contactCount == 0) ...[
              const SizedBox(height: 12),
              Material(
                color: Colors.amber.shade50,
                borderRadius: BorderRadius.circular(12),
                child: InkWell(
                  onTap: onManageContacts,
                  borderRadius: BorderRadius.circular(12),
                  child: Container(
                    padding: const EdgeInsets.all(12),
                    decoration: BoxDecoration(
                      borderRadius: BorderRadius.circular(12),
                      border: Border.all(color: Colors.amber.shade200),
                    ),
                    child: Row(
                      children: [
                        const Icon(Icons.warning_amber, color: Colors.orange),
                        const SizedBox(width: 10),
                        Expanded(
                          child: Text(
                            sosBackendEnabled
                                ? 'Add at least one emergency contact in your profile before SOS can be sent. Tap to add.'
                                : 'Emergency SOS is not active in this release. If you are in danger, use your phone\'s emergency dialer.',
                            style: const TextStyle(fontSize: 13),
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              ),
            ] else ...[
              const SizedBox(height: 12),
              Material(
                color: const Color(0xFFF0FDF4),
                borderRadius: BorderRadius.circular(12),
                child: InkWell(
                  onTap: onManageContacts,
                  borderRadius: BorderRadius.circular(12),
                  child: Container(
                    padding: const EdgeInsets.all(12),
                    decoration: BoxDecoration(
                      borderRadius: BorderRadius.circular(12),
                      border: Border.all(color: const Color(0xFFBBF7D0)),
                    ),
                    child: Row(
                      children: [
                        const Icon(Icons.contacts_outlined, color: Color(0xFF15803D)),
                        const SizedBox(width: 10),
                        Expanded(
                          child: Text(
                            '$contactCount emergency contact${contactCount == 1 ? '' : 's'} ready for SOS alerts',
                            style: const TextStyle(fontSize: 13),
                          ),
                        ),
                        const Icon(Icons.chevron_right, color: Color(0xFF15803D)),
                      ],
                    ),
                  ),
                ),
              ),
            ],
            const Spacer(),
            Center(
              child: Semantics(
                button: true,
                label: 'Start SOS countdown',
                child: Material(
                  color: const Color(0xFFB71C1C),
                  shape: const CircleBorder(),
                  elevation: 8,
                  shadowColor: const Color(0x66B71C1C),
                  child: InkWell(
                    customBorder: const CircleBorder(),
                    onTap: triggering ? null : onSosTap,
                    child: SizedBox(
                      width: 220,
                      height: 220,
                      child: Center(
                        child: triggering
                            ? const CircularProgressIndicator(color: Colors.white)
                            : Column(
                                mainAxisSize: MainAxisSize.min,
                                children: [
                                  const Text(
                                    'SOS',
                                    style: TextStyle(
                                      color: Colors.white,
                                      fontSize: 48,
                                      fontWeight: FontWeight.w900,
                                      letterSpacing: 2,
                                    ),
                                  ),
                                  const SizedBox(height: 4),
                                  Text(
                                    sosBackendEnabled ? 'Tap to start' : 'Not active',
                                    style: const TextStyle(color: Colors.white70, fontSize: 13),
                                  ),
                                ],
                              ),
                      ),
                    ),
                  ),
                ),
              ),
            ),
            const SizedBox(height: 16),
            Text(
              '5-second countdown before alert is sent',
              textAlign: TextAlign.center,
              style: Theme.of(context).textTheme.bodySmall?.copyWith(color: Colors.black54),
            ),
            if (banner != null) ...[
              const SizedBox(height: 12),
              Text(banner!, textAlign: TextAlign.center),
            ],
            const Spacer(),
            OutlinedButton.icon(
              onPressed: onManageContacts,
              icon: const Icon(Icons.people_outline),
              label: Text('Emergency contacts ($contactCount)'),
            ),
          ],
        ),
      ),
    );
  }
}

class _ActiveSosBody extends StatelessWidget {
  const _ActiveSosBody({
    required this.status,
    required this.sosId,
    required this.onCall,
    required this.onMaps,
    required this.onWhatsApp,
    required this.onCancel,
    required this.onRefresh,
    this.hasWhatsappShare = false,
    this.autoCallPhone,
  });

  final Map<String, dynamic>? status;
  final int sosId;
  final String? autoCallPhone;
  final bool hasWhatsappShare;
  final VoidCallback onCall;
  final VoidCallback onMaps;
  final VoidCallback onWhatsApp;
  final VoidCallback onCancel;
  final Future<void> Function() onRefresh;

  @override
  Widget build(BuildContext context) {
    final contacts = status?['contacts'] is List ? status!['contacts'] as List : <dynamic>[];
    final volunteers = status?['volunteers'] is List ? status!['volunteers'] as List : <dynamic>[];
    final accepted = status?['contactsAccepted'] ?? 0;
    final pending = status?['contactsPending'] ?? 0;
    final volAccepted = status?['volunteersAccepted'] ?? 0;
    final lat = status?['latitude'];
    final lng = status?['longitude'];
    final userLat = lat is num ? lat.toDouble() : double.tryParse('$lat');
    final userLng = lng is num ? lng.toDouble() : double.tryParse('$lng');

    return RefreshIndicator(
      onRefresh: onRefresh,
      child: ListView(
        physics: const AlwaysScrollableScrollPhysics(),
        padding: const EdgeInsets.all(16),
        children: [
          Container(
            padding: const EdgeInsets.all(16),
            decoration: BoxDecoration(
              color: const Color(0xFFB71C1C),
              borderRadius: BorderRadius.circular(16),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Row(
                  children: [
                    Icon(Icons.emergency, color: Colors.white),
                    SizedBox(width: 8),
                    Text(
                      'EMERGENCY SOS ACTIVE',
                      style: TextStyle(
                        color: Colors.white,
                        fontWeight: FontWeight.w800,
                        fontSize: 16,
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 8),
                SosCaptureView(key: ValueKey('sos-capture-$sosId'), sosId: sosId),
                const SizedBox(height: 8),
                Text(
                  'Alert #$sosId · ${status?['status'] ?? 'ACTIVE'}',
                  style: const TextStyle(color: Colors.white70),
                ),
                const SizedBox(height: 12),
                Row(
                  children: [
                    _StatPill(label: 'Accepted', value: '$accepted'),
                    const SizedBox(width: 8),
                    _StatPill(label: 'Pending', value: '$pending'),
                    const SizedBox(width: 8),
                    _StatPill(label: 'Volunteers', value: '$volAccepted'),
                  ],
                ),
              ],
            ),
          ),
          if (userLat != null && userLng != null) ...[
            const SizedBox(height: 16),
            const Text(
              'Your location',
              style: TextStyle(fontWeight: FontWeight.w700, fontSize: 16, color: _HomeScreenState._navy),
            ),
            const SizedBox(height: 8),
            SafetyMapView(
              height: 200,
              userLat: userLat,
              userLng: userLng,
              pins: [
                MapPin(
                  id: 'sos_$sosId',
                  lat: userLat,
                  lng: userLng,
                  title: 'SOS Alert #$sosId',
                  snippet: 'Emergency location',
                  isUser: true,
                ),
              ],
            ),
          ],
          const SizedBox(height: 16),
          Row(
            children: [
              Expanded(
                child: FilledButton.icon(
                  onPressed: onCall,
                  style: FilledButton.styleFrom(
                    backgroundColor: const Color(0xFFB71C1C),
                    padding: const EdgeInsets.symmetric(vertical: 14),
                  ),
                  icon: const Icon(Icons.phone),
                  label: Text(autoCallPhone ?? 'Call help'),
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: OutlinedButton.icon(
                  onPressed: onMaps,
                  icon: const Icon(Icons.map_outlined),
                  label: const Text('Open map'),
                ),
              ),
            ],
          ),
          if (hasWhatsappShare) ...[
            const SizedBox(height: 10),
            OutlinedButton.icon(
              onPressed: onWhatsApp,
              icon: const Icon(Icons.share_outlined),
              label: const Text('Share Live Location via WhatsApp'),
            ),
          ],
          const SizedBox(height: 20),
          const Text(
            'Contact responses',
            style: TextStyle(fontWeight: FontWeight.w700, fontSize: 16, color: _HomeScreenState._navy),
          ),
          const SizedBox(height: 8),
          if (contacts.isEmpty)
            const _EmptyCard(text: 'Waiting for contact responses…')
          else
            ...contacts.map((c) => _ResponseTile(data: Map<String, dynamic>.from(c as Map))),
          const SizedBox(height: 20),
          const Text(
            'Nearby volunteers',
            style: TextStyle(fontWeight: FontWeight.w700, fontSize: 16, color: _HomeScreenState._navy),
          ),
          const SizedBox(height: 8),
          if (volunteers.isEmpty)
            const _EmptyCard(text: 'No volunteer responses yet')
          else
            ...volunteers.map((v) => _ResponseTile(data: Map<String, dynamic>.from(v as Map), isVolunteer: true)),
          const SizedBox(height: 24),
          OutlinedButton.icon(
            onPressed: onCancel,
            icon: const Icon(Icons.cancel_outlined, color: Colors.red),
            label: const Text('Cancel SOS', style: TextStyle(color: Colors.red)),
          ),
          const SizedBox(height: 16),
        ],
      ),
    );
  }
}

class _StatPill extends StatelessWidget {
  const _StatPill({required this.label, required this.value});

  final String label;
  final String value;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
      decoration: BoxDecoration(
        color: Colors.white.withValues(alpha: 0.15),
        borderRadius: BorderRadius.circular(8),
      ),
      child: Column(
        children: [
          Text(value, style: const TextStyle(color: Colors.white, fontWeight: FontWeight.w800)),
          Text(label, style: const TextStyle(color: Colors.white70, fontSize: 10)),
        ],
      ),
    );
  }
}

class _EmptyCard extends StatelessWidget {
  const _EmptyCard({required this.text});

  final String text;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(12),
      ),
      child: Text(text, style: const TextStyle(color: Colors.black54)),
    );
  }
}

class _ResponseTile extends StatelessWidget {
  const _ResponseTile({required this.data, this.isVolunteer = false});

  final Map<String, dynamic> data;
  final bool isVolunteer;

  Color _statusColor(String? status) {
    final s = (status ?? 'PENDING').toUpperCase();
    if (s.contains('ACCEPT')) return const Color(0xFF16A34A);
    if (s.contains('REJECT') || s.contains('DECLIN')) return const Color(0xFFDC2626);
    return const Color(0xFFF59E0B);
  }

  @override
  Widget build(BuildContext context) {
    final name = data['name']?.toString() ?? 'Unknown';
    final status = data['status']?.toString() ?? 'PENDING';
    final deliveryStatus = data['deliveryStatus']?.toString();
    final deliveryNote = data['deliveryNote']?.toString();
    final subtitle = isVolunteer
        ? data['phone']?.toString()
        : '${data['relation'] ?? ''} ${data['phone'] ?? ''}'.trim();

    return Container(
      margin: const EdgeInsets.only(bottom: 8),
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: _statusColor(status).withValues(alpha: 0.3)),
      ),
      child: Row(
        children: [
          CircleAvatar(
            backgroundColor: _statusColor(status).withValues(alpha: 0.15),
            child: Icon(
              isVolunteer ? Icons.volunteer_activism : Icons.person,
              color: _statusColor(status),
              size: 20,
            ),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(name, style: const TextStyle(fontWeight: FontWeight.w600)),
                if (subtitle != null && subtitle.isNotEmpty)
                  Text(subtitle, style: const TextStyle(fontSize: 12, color: Colors.black54)),
                if (deliveryStatus != null && deliveryStatus.isNotEmpty)
                  Text(
                    'Delivery: $deliveryStatus${deliveryNote != null && deliveryNote.isNotEmpty ? ' — $deliveryNote' : ''}',
                    style: const TextStyle(fontSize: 11, color: Color(0xFF64748B)),
                  ),
              ],
            ),
          ),
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
            decoration: BoxDecoration(
              color: _statusColor(status).withValues(alpha: 0.12),
              borderRadius: BorderRadius.circular(8),
            ),
            child: Text(
              status,
              style: TextStyle(
                fontSize: 10,
                fontWeight: FontWeight.w700,
                color: _statusColor(status),
              ),
            ),
          ),
        ],
      ),
    );
  }
}
