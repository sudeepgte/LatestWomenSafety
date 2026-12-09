import 'package:flutter/widgets.dart';
import 'package:provider/provider.dart';

import '../services/api_client.dart';
import '../services/auth_state.dart';

/// Fills an address field from a 6-digit PIN when the address is still empty
/// or was previously filled by this lookup.
class PincodeAddressBinder {
  String _lastPin = '';
  String _lastFilled = '';

  void bind({
    required ApiClient api,
    required TextEditingController pincode,
    required TextEditingController address,
  }) {
    pincode.addListener(() {
      final pin = pincode.text.trim();
      if (!RegExp(r'^[1-9]\d{5}$').hasMatch(pin) || pin == _lastPin) return;
      _lastPin = pin;
      final current = address.text.trim();
      if (current.isNotEmpty && current != _lastFilled) return;
      api.get('/api/pincode/$pin').then((res) {
        final found = (res['address'] ?? '').toString().trim();
        if (found.isEmpty) return;
        final now = address.text.trim();
        if (now.isEmpty || now == _lastFilled) {
          address.text = found;
          _lastFilled = found;
        }
      }).catchError((_) {});
    });
  }
}

void bindPincodeAddress({
  required BuildContext context,
  required TextEditingController pincode,
  required TextEditingController address,
}) {
  WidgetsBinding.instance.addPostFrameCallback((_) {
    if (!context.mounted) return;
    PincodeAddressBinder().bind(
      api: context.read<AuthState>().api,
      pincode: pincode,
      address: address,
    );
  });
}
