import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../services/api_client.dart';
import '../services/auth_state.dart';

/// Online / offline switch shared by provider dashboards.
/// Online profiles and services stay visible to users. Offline hides them.
class ProviderOnlineButton extends StatefulWidget {
  const ProviderOnlineButton({
    super.key,
    required this.role,
    required this.type,
    this.initialOnline = true,
  });

  final AuthRole role;
  final String type;
  final bool initialOnline;

  @override
  State<ProviderOnlineButton> createState() => _ProviderOnlineButtonState();
}

class _ProviderOnlineButtonState extends State<ProviderOnlineButton> {
  late bool _online = widget.initialOnline;
  bool _busy = false;

  Future<void> _set(bool value) async {
    if (_busy) return;
    setState(() {
      _online = value;
      _busy = true;
    });
    final api = context.read<AuthState>().api;
    final body = {'type': widget.type, 'online': value};
    Map<String, dynamic> res;
    try {
      res = await _post(api, body);
    } catch (_) {
      res = {'success': false};
    }
    if (!mounted) return;
    if (res['success'] != true) {
      setState(() => _online = !value);
    } else if (res['online'] is bool) {
      _online = res['online'] as bool;
    }
    setState(() => _busy = false);
  }

  Future<Map<String, dynamic>> _post(ApiClient api, Map<String, dynamic> body) {
    switch (widget.role) {
      case AuthRole.doctor:
        return api.post('/api/provider/online', body: body, auth: false, doctorAuth: true);
      case AuthRole.centre:
        return api.post('/api/provider/online', body: body, auth: false, centreAuth: true);
      case AuthRole.salon:
        return api.post('/api/provider/online', body: body, auth: false, salonAuth: true);
      case AuthRole.stylist:
        return api.post('/api/provider/online', body: body, auth: false, stylistAuth: true);
      case AuthRole.fitnessTrainer:
        return api.post('/api/provider/online', body: body, auth: false, fitnessTrainerAuth: true);
      case AuthRole.eventHost:
        return api.post('/api/provider/online', body: body, auth: false, eventHostAuth: true);
      case AuthRole.investor:
        return api.post('/api/provider/online', body: body, auth: false, investorAuth: true);
      case AuthRole.entrepreneur:
        return api.post('/api/provider/online', body: body, auth: false, entrepreneurAuth: true);
      case AuthRole.womenJobs:
        return api.post('/api/provider/online', body: body, auth: false, womenJobsAuth: true);
      case AuthRole.financialEducator:
        return api.post('/api/provider/online', body: body, auth: false, financialEducatorAuth: true);
      case AuthRole.marketplaceProvider:
        return api.post('/api/provider/online', body: body, auth: false, marketplaceProviderAuth: true);
      case AuthRole.womenLawyer:
        return api.post('/api/provider/online', body: body, auth: false, womenLawyerAuth: true);
      case AuthRole.creator:
        return api.post('/api/provider/online', body: body, auth: false, creatorAuth: true);
      case AuthRole.member:
      case AuthRole.admin:
        return api.post('/api/provider/online', body: body, auth: true);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        Text(_online ? 'Online' : 'Offline', style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w700)),
        Switch(
          value: _online,
          activeThumbColor: const Color(0xFF16A34A),
          onChanged: _busy ? null : _set,
        ),
      ],
    );
  }
}
