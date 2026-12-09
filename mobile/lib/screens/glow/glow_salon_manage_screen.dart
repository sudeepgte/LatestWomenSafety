import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../services/auth_state.dart';
import '../../services/glow_provider_auth_service.dart';
import '../../widgets/fdf_app_bar.dart';

/// Salon owner pages that the desktop dashboard already exposes.
class GlowSalonManageScreen extends StatefulWidget {
  const GlowSalonManageScreen({super.key, required this.section});

  final String section;

  @override
  State<GlowSalonManageScreen> createState() => _GlowSalonManageScreenState();
}

class _GlowSalonManageScreenState extends State<GlowSalonManageScreen> {
  late final GlowProviderAuthService _auth;
  bool _loading = true;
  String? _error;
  List<Map<String, dynamic>> _items = [];

  static const _titles = {
    'offers': 'Offers',
    'packages': 'Packages',
    'stylists': 'Stylists',
    'reviews': 'Reviews',
    'help': 'Help & Support',
  };

  @override
  void initState() {
    super.initState();
    _auth = GlowProviderAuthService(context.read<AuthState>().api);
    _load();
  }

  Future<void> _load() async {
    if (widget.section == 'help') {
      setState(() => _loading = false);
      return;
    }
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final res = await _auth.salonSection(widget.section);
      if (!mounted) return;
      if (res['success'] == true) {
        final raw = res['items'];
        _items = raw is List
            ? raw.whereType<Map>().map((e) => Map<String, dynamic>.from(e)).toList()
            : [];
      } else {
        _error = res['error']?.toString() ?? 'Could not load this section';
      }
    } catch (e) {
      _error = '$e';
    }
    if (mounted) setState(() => _loading = false);
  }

  @override
  Widget build(BuildContext context) {
    final title = _titles[widget.section] ?? 'Salon';
    return Scaffold(
      appBar: FdfAppBar(title: Text(title), showHome: false),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : widget.section == 'help'
              ? ListView(
                  padding: const EdgeInsets.all(16),
                  children: const [
                    Text(
                      'Help & Support',
                      style: TextStyle(fontWeight: FontWeight.w800, fontSize: 18),
                    ),
                    SizedBox(height: 8),
                    Text(
                      'For booking, payout, or account help, use the same support channel as the salon website. '
                      'Include your salon name and the booking number so the team can match your account.',
                    ),
                    SizedBox(height: 16),
                    Text('Cancellation policy'),
                    SizedBox(height: 4),
                    Text(
                      'Free cancellation until 2 hours before the appointment. After that the fee is not refunded. '
                      'If the salon cancels a paid booking, the member wallet is credited once.',
                    ),
                  ],
                )
              : _error != null
                  ? Center(
                      child: Column(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Padding(padding: const EdgeInsets.all(16), child: Text(_error!, textAlign: TextAlign.center)),
                          TextButton(onPressed: _load, child: const Text('Retry')),
                        ],
                      ),
                    )
                  : _items.isEmpty
                      ? const Center(child: Text('Nothing here yet'))
                      : RefreshIndicator(
                          onRefresh: _load,
                          child: ListView.separated(
                            padding: const EdgeInsets.all(16),
                            itemCount: _items.length,
                            separatorBuilder: (_, __) => const SizedBox(height: 8),
                            itemBuilder: (_, i) {
                              final item = _items[i];
                              final name = item['title']?.toString()
                                  ?? item['name']?.toString()
                                  ?? '${item['firstName'] ?? ''} ${item['lastName'] ?? ''}'.trim();
                              final detail = item['description']?.toString()
                                  ?? item['bio']?.toString()
                                  ?? item['reply']?.toString()
                                  ?? '';
                              final extra = item['rating'] != null
                                  ? '${item['rating']}★'
                                  : (item['price'] != null ? '₹${item['price']}' : '');
                              return Card(
                                child: ListTile(
                                  title: Text(name.isEmpty ? title : name),
                                  subtitle: Text([detail, extra].where((e) => e.isNotEmpty).join(' · ')),
                                ),
                              );
                            },
                          ),
                        ),
    );
  }
}
