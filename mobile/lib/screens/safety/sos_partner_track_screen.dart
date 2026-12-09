import 'dart:async';

import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../services/auth_state.dart';
import '../../widgets/fdf_app_bar.dart';
import '../../widgets/safety_map.dart';

/// Live map for an emergency contact. Stays on until the sender turns SOS off.
class SosPartnerTrackScreen extends StatefulWidget {
  const SosPartnerTrackScreen({
    super.key,
    required this.sosId,
    required this.senderName,
  });

  final int sosId;
  final String senderName;

  @override
  State<SosPartnerTrackScreen> createState() => _SosPartnerTrackScreenState();
}

class _SosPartnerTrackScreenState extends State<SosPartnerTrackScreen> {
  Timer? _timer;
  double? _lat;
  double? _lng;
  String? _mapsLink;
  String _status = 'ACTIVE';
  bool _live = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _refresh();
    _timer = Timer.periodic(const Duration(seconds: 5), (_) => _refresh());
  }

  @override
  void dispose() {
    _timer?.cancel();
    super.dispose();
  }

  Future<void> _refresh() async {
    try {
      final res = await context.read<AuthState>().api.get('/api/sos/track/${widget.sosId}');
      if (!mounted) return;
      if (res['success'] != true) {
        setState(() => _error = res['error']?.toString() ?? 'Could not load location');
        return;
      }
      final lat = res['latitude'];
      final lng = res['longitude'];
      setState(() {
        _error = null;
        _live = res['active'] == true;
        _status = res['status']?.toString() ?? _status;
        _mapsLink = res['mapsLink']?.toString();
        _lat = lat is num ? lat.toDouble() : double.tryParse('$lat');
        _lng = lng is num ? lng.toDouble() : double.tryParse('$lng');
      });
      if (!_live) _timer?.cancel();
    } catch (e) {
      if (mounted) setState(() => _error = '$e');
    }
  }

  Future<void> _openMaps() async {
    final link = _mapsLink;
    if (link == null || link.isEmpty) return;
    final uri = Uri.parse(link);
    if (await canLaunchUrl(uri)) {
      await launchUrl(uri, mode: LaunchMode.externalApplication);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: FdfAppBar(title: Text('${widget.senderName} · live')),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          Container(
            padding: const EdgeInsets.all(14),
            decoration: BoxDecoration(
              color: _live ? const Color(0xFFB71C1C) : const Color(0xFF166534),
              borderRadius: BorderRadius.circular(14),
            ),
            child: Text(
              _live
                  ? '${widget.senderName} is in danger. Live location stays on until they turn SOS off.'
                  : 'SOS ended ($_status). Live location has stopped.',
              style: const TextStyle(color: Colors.white, fontWeight: FontWeight.w700, height: 1.35),
            ),
          ),
          if (_error != null) ...[
            const SizedBox(height: 12),
            Text(_error!, style: const TextStyle(color: Colors.red)),
          ],
          if (_lat != null && _lng != null) ...[
            const SizedBox(height: 16),
            SafetyMapView(
              height: 320,
              userLat: _lat,
              userLng: _lng,
              pins: [
                MapPin(
                  id: 'partner_${widget.sosId}',
                  lat: _lat!,
                  lng: _lng!,
                  title: widget.senderName,
                  snippet: _live ? 'Live SOS location' : 'Last SOS location',
                  isUser: true,
                ),
              ],
            ),
          ],
          const SizedBox(height: 16),
          FilledButton.icon(
            onPressed: _mapsLink == null ? null : _openMaps,
            icon: const Icon(Icons.navigation),
            label: const Text('Open their location'),
          ),
        ],
      ),
    );
  }
}
