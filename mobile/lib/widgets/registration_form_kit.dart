import 'dart:async';
import 'dart:io';

import 'package:file_picker/file_picker.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:image_picker/image_picker.dart';
import 'package:open_file/open_file.dart';

import '../config/funding_catalog.dart';

enum RegInputType {
  text,
  email,
  phone,
  password,
  multiline,
  dropdown,
  chips,
  number,
  file,
  multiFile,
  section,
}

class RegFieldDef {
  const RegFieldDef({
    required this.key,
    required this.label,
    this.type = RegInputType.text,
    this.initial = '',
    this.options = const [],
    this.required = false,
    this.hint,
    this.helper,
    this.maxLines = 1,
    this.maxLength,
  });

  final String key;
  final String label;
  final RegInputType type;
  final String initial;
  final List<String> options;
  final bool required;
  final String? hint;
  final String? helper;
  final int maxLines;
  final int? maxLength;
}

class RegValidators {
  /// Matches member / mobile auth backend password rule.
  static final RegExp passwordRule =
      RegExp(r'^(?=.*[0-9])(?=.*[!@#$%^&*])[a-zA-Z0-9!@#$%^&*]{6,}$');

  static bool isEmail(String v) =>
      RegExp(r'^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$', caseSensitive: false).hasMatch(v.trim());

  static bool isPhone10(String v) => RegExp(r'^\d{10}$').hasMatch(v.trim());

  static bool isPasswordStrong(String p) => passwordRule.hasMatch(p);

  static bool isOptionalUrl(String v) {
    final t = v.trim();
    if (t.isEmpty) return true;
    // Accept www.site.com, site.com, https://site.com/...
    return RegExp(
      r'^(https?:\/\/)?(www\.)?([\w-]+\.)+[\w-]{2,}(\/[^\s]*)?$',
      caseSensitive: false,
    ).hasMatch(t);
  }

  static bool isPositiveNumber(String v) {
    final n = num.tryParse(v.trim());
    return n != null && n >= 0;
  }

  static String? emailError(String v) {
    if (v.trim().isEmpty) return 'Email is required';
    if (!isEmail(v)) return 'Enter a valid email address';
    return null;
  }

  static String? phoneError(String v, {String label = 'Phone'}) {
    if (v.trim().isEmpty) return '$label is required';
    if (!isPhone10(v)) return '$label must be exactly 10 digits';
    return null;
  }

  static String? passwordError(String v) {
    if (v.isEmpty) return 'Password is required';
    if (!isPasswordStrong(v)) {
      return 'At least 6 characters, including a number and a special character (!@#\$%^&*).';
    }
    return null;
  }

  static String? confirmPasswordError(String password, String confirm) {
    if (confirm.isEmpty) return 'Confirm password is required';
    if (confirm != password) return 'Passwords do not match';
    return null;
  }

  static String? nameError(String v, {String label = 'Full name'}) {
    final t = v.trim();
    if (t.isEmpty) return '$label is required';
    if (t.length < 2) return '$label must be at least 2 characters';
    if (!RegExp(r"^[a-zA-Z\s.'-]+$").hasMatch(t)) {
      return '$label must contain only letters and spaces';
    }
    return null;
  }

  static String? ifscError(String v) {
    final t = v.trim().toUpperCase();
    if (t.isEmpty) return 'IFSC code is required';
    if (!RegExp(r'^[A-Z]{4}0[A-Z0-9]{6}$').hasMatch(t)) {
      return 'Enter a valid 11-character IFSC code (e.g. HDFC0001234)';
    }
    return null;
  }

  static String? accountNumberError(String v) {
    final t = v.trim();
    if (t.isEmpty) return 'Bank account number is required';
    if (!RegExp(r'^\d{9,18}$').hasMatch(t)) {
      return 'Bank account number must be 9 to 18 digits';
    }
    return null;
  }

  static String? confirmAccountNumberError(String account, String confirm) {
    final c = confirm.trim();
    if (c.isEmpty) return 'Re-enter account number for confirmation';
    if (c != account.trim()) return 'Account numbers do not match';
    return null;
  }

  static String? upiIdError(String v, {bool required = false}) {
    final t = v.trim();
    if (t.isEmpty) {
      if (required) return 'UPI ID is required';
      return null;
    }
    if (!RegExp(r'^[\w.\-_]{2,256}@[a-zA-Z]{2,64}$').hasMatch(t)) {
      return 'Enter a valid UPI ID (e.g. name@okhdfcbank)';
    }
    return null;
  }

  static String? pincodeError(String v) {
    final t = v.trim();
    if (t.isEmpty) return 'PIN code is required';
    if (!RegExp(r'^[1-9]\d{5}$').hasMatch(t)) {
      return 'PIN code must be a valid 6-digit postal code';
    }
    return null;
  }

  static String? experienceError(String v) {
    final t = v.trim();
    if (t.isEmpty) return null;
    final n = int.tryParse(t);
    if (n == null || n < 0 || n > 70) {
      return 'Experience must be a valid number between 0 and 70';
    }
    return null;
  }

  static String? dobError(String v, {int minAge = 5}) {
    final t = v.trim();
    if (t.isEmpty) return 'Date of birth is required';
    final parsed = DateTime.tryParse(t);
    if (parsed == null) return 'Enter date in YYYY-MM-DD format';
    final now = DateTime.now();
    var age = now.year - parsed.year;
    if (now.month < parsed.month || (now.month == parsed.month && now.day < parsed.day)) {
      age--;
    }
    if (age < minAge) {
      return 'You should be at least $minAge years old';
    }
    if (age > 110) {
      return 'Enter a valid date of birth';
    }
    return null;
  }

  /// Returns contextual, user-friendly helper instructions for any field.
  static String helperForField(String key, RegInputType type) {
    final k = key.toLowerCase();
    if (k.contains('email')) return 'Enter an active email address.';
    if (k.contains('phone') || type == RegInputType.phone) return 'Enter your 10-digit mobile number.';
    if (k.contains('confirmpassword')) return 'Re-enter your password to confirm.';
    if (k.contains('password')) return 'Must be at least 6 characters with a number and special character (!@#\$%^&*).';
    if (k.contains('name')) return 'Enter your full name as it appears on your official documents.';
    if (k.contains('experience')) return 'Enter your total years of professional experience.';
    if (k.contains('hospital') || k.contains('clinic')) return 'Enter the name of your clinic, hospital or workspace.';
    if (k.contains('address')) return 'Enter your street address or premises details.';
    if (k.contains('city')) return 'Select or enter your city or locality.';
    if (k.contains('state')) return 'Select your State or Union Territory.';
    if (k.contains('district')) return 'Select your administrative District.';
    if (k.contains('pincode') || k.contains('zip')) return 'Enter your 6-digit postal PIN code.';
    if (k.contains('fee') || k.contains('price') || k.contains('rate')) return 'Enter consultation/service fee in INR (₹).';
    if (k.contains('bio') || k.contains('about')) return 'Provide a brief summary of your background and expertise.';
    if (k.contains('qualification')) return 'Select or enter your highest degree or qualification.';
    if (k.contains('specialization')) return 'Choose your primary field of specialization.';
    if (k.contains('license') || k.contains('reg')) return 'Enter your official registration/license number.';
    if (k.contains('company') || k.contains('business')) return 'Enter registered business or organization name.';
    if (k.contains('website') || k.contains('url')) return 'Enter your website or portfolio link (e.g., https://...).';
    if (k.contains('account') || k.contains('bank')) return 'Enter your bank account number.';
    if (k.contains('ifsc')) return 'Enter your bank\'s 11-character IFSC code.';
    if (k.contains('upi')) return 'Enter your UPI ID (e.g. name@upi) for instant payouts.';
    if (k.contains('photo') || k.contains('image')) return 'Upload a clear profile photo in an accepted image format.';
    if (type == RegInputType.file || type == RegInputType.multiFile) return 'Upload a clear document in JPG, PNG or PDF format (max 5 MB).';
    if (type == RegInputType.dropdown) return 'Select an option from the list.';
    if (type == RegInputType.chips) return 'Select one or more applicable options.';
    if (type == RegInputType.number) return 'Enter a numeric value.';
    return 'Enter required information.';
  }

  static String? requiredText(String v, String label) {
    if (v.trim().isEmpty) return '$label is required';
    return null;
  }

  static int passwordScore(String p) {
    var s = 0;
    if (p.length >= 6) s++;
    if (p.length >= 10) s++;
    if (RegExp(r'[A-Z]').hasMatch(p)) s++;
    if (RegExp(r'[0-9]').hasMatch(p)) s++;
    if (RegExp(r'[^A-Za-z0-9]').hasMatch(p)) s++;
    return s.clamp(0, 4);
  }

  static String passwordLabel(int score) {
    switch (score) {
      case 0:
      case 1:
        return 'Weak';
      case 2:
        return 'Fair';
      case 3:
        return 'Good';
      default:
        return 'Strong';
    }
  }

  static Color passwordColor(int score) {
    switch (score) {
      case 0:
      case 1:
        return Colors.red;
      case 2:
        return Colors.orange;
      case 3:
        return Colors.lightGreen;
      default:
        return Colors.green;
    }
  }
}

class PasswordStrengthBar extends StatelessWidget {
  const PasswordStrengthBar({super.key, required this.password});
  final String password;

  @override
  Widget build(BuildContext context) {
    final score = RegValidators.passwordScore(password);
    return Padding(
      padding: const EdgeInsets.only(top: 6, bottom: 4),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          ClipRRect(
            borderRadius: BorderRadius.circular(4),
            child: LinearProgressIndicator(
              value: score / 4,
              minHeight: 6,
              backgroundColor: Colors.black12,
              color: RegValidators.passwordColor(score),
            ),
          ),
          const SizedBox(height: 4),
          Text(
            password.isEmpty ? 'Password strength' : 'Strength: ${RegValidators.passwordLabel(score)}',
            style: TextStyle(fontSize: 12, color: RegValidators.passwordColor(score)),
          ),
        ],
      ),
    );
  }
}

class ObscurePasswordField extends StatefulWidget {
  const ObscurePasswordField({
    super.key,
    required this.controller,
    required this.label,
    this.showStrength = false,
    this.onChanged,
    this.filled = false,
    this.prefixIcon,
    this.errorText,
    this.helperText,
  });

  final TextEditingController controller;
  final String label;
  final bool showStrength;
  final ValueChanged<String>? onChanged;
  final bool filled;
  final IconData? prefixIcon;
  final String? errorText;
  final String? helperText;

  @override
  State<ObscurePasswordField> createState() => _ObscurePasswordFieldState();
}

class _ObscurePasswordFieldState extends State<ObscurePasswordField> {
  bool _obscure = true;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        TextField(
          controller: widget.controller,
          obscureText: _obscure,
          onChanged: (v) {
            widget.onChanged?.call(v);
            if (widget.showStrength) setState(() {});
          },
          decoration: InputDecoration(
            labelText: widget.label,
            errorText: widget.errorText,
            helperText: widget.helperText,
            helperMaxLines: 2,
            filled: widget.filled,
            fillColor: widget.filled ? Colors.white : null,
            prefixIcon: widget.prefixIcon == null
                ? null
                : Icon(widget.prefixIcon, color: const Color(0xFFBE123C)),
            suffixIcon: IconButton(
              tooltip: _obscure ? 'Show password' : 'Hide password',
              onPressed: () => setState(() => _obscure = !_obscure),
              icon: Icon(_obscure ? Icons.visibility_outlined : Icons.visibility_off_outlined),
            ),
            border: widget.filled ? OutlineInputBorder(borderRadius: BorderRadius.circular(14)) : null,
            enabledBorder: widget.filled
                ? OutlineInputBorder(
                    borderRadius: BorderRadius.circular(14),
                    borderSide: BorderSide(color: Colors.grey.shade300),
                  )
                : null,
            focusedBorder: widget.filled
                ? OutlineInputBorder(
                    borderRadius: BorderRadius.circular(14),
                    borderSide: const BorderSide(color: Color(0xFFF43F5E), width: 1.5),
                  )
                : null,
          ),
        ),
        if (widget.showStrength) PasswordStrengthBar(password: widget.controller.text),
      ],
    );
  }
}

class ChipMultiSelect extends StatelessWidget {
  const ChipMultiSelect({
    super.key,
    required this.label,
    required this.options,
    required this.selected,
    required this.onChanged,
  });

  final String label;
  final List<String> options;
  final Set<String> selected;
  final ValueChanged<Set<String>> onChanged;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(top: 8, bottom: 4),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(label, style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 13)),
          const SizedBox(height: 6),
          Wrap(
            spacing: 6,
            runSpacing: 4,
            children: options.map((o) {
              final on = selected.contains(o);
              return FilterChip(
                label: Text(o, style: const TextStyle(fontSize: 12)),
                selected: on,
                onSelected: (v) {
                  final next = {...selected};
                  if (v) {
                    next.add(o);
                  } else {
                    next.remove(o);
                  }
                  onChanged(next);
                },
              );
            }).toList(),
          ),
        ],
      ),
    );
  }
}

class FileUploadTile extends StatelessWidget {
  const FileUploadTile({
    super.key,
    required this.label,
    required this.fileName,
    required this.onPick,
    this.filePath,
    this.onClear,
    this.onPreview,
    this.hint = 'JPG, PNG or PDF up to 5 MB',
    this.helper,
    this.optional = true,
  });

  final String label;
  final String? fileName;
  final String? filePath;
  final Future<void> Function() onPick;
  final VoidCallback? onClear;
  final Future<void> Function()? onPreview;
  final String hint;
  final String? helper;
  final bool optional;

  @override
  Widget build(BuildContext context) {
    final picked = fileName != null && fileName!.isNotEmpty;
    return Card(
      margin: const EdgeInsets.symmetric(vertical: 6),
      child: Padding(
        padding: const EdgeInsets.fromLTRB(12, 10, 8, 10),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Row(
              children: [
                Icon(
                  picked ? Icons.check_circle : Icons.upload_file_outlined,
                  color: picked ? Colors.green : Colors.black54,
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        '$label${optional ? ' (optional)' : ' *'}',
                        style: const TextStyle(fontWeight: FontWeight.w600),
                      ),
                      const SizedBox(height: 2),
                      Text(
                        picked ? fileName! : hint,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(fontSize: 12, color: Colors.black54),
                      ),
                    ],
                  ),
                ),
              ],
            ),
            const SizedBox(height: 8),
            if (!picked)
              Align(
                alignment: Alignment.centerLeft,
                child: TextButton.icon(
                  onPressed: onPick,
                  icon: const Icon(Icons.upload_file_outlined, size: 18),
                  label: const Text('Upload'),
                ),
              )
            else
              Wrap(
                spacing: 4,
                children: [
                  TextButton.icon(
                    onPressed: () async {
                      if (onPreview != null) {
                        await onPreview!();
                        return;
                      }
                      await _defaultPreview(context);
                    },
                    icon: const Icon(Icons.visibility_outlined, size: 18),
                    label: const Text('View'),
                  ),
                  TextButton.icon(
                    onPressed: onPick,
                    icon: const Icon(Icons.edit_outlined, size: 18),
                    label: const Text('Replace'),
                  ),
                  TextButton.icon(
                    onPressed: onClear,
                    icon: const Icon(Icons.delete_outline, size: 18, color: Colors.red),
                    label: const Text('Delete', style: TextStyle(color: Colors.red)),
                  ),
                ],
              ),
            if (helper != null && helper!.isNotEmpty) ...[
              const SizedBox(height: 6),
              Text(helper!, style: TextStyle(fontSize: 12, color: Colors.grey.shade600, height: 1.2)),
            ],
          ],
        ),
      ),
    );
  }

  Future<void> _defaultPreview(BuildContext context) async {
    final path = filePath;
    final name = fileName ?? 'Document';
    final lower = name.toLowerCase();
    final isImage = lower.endsWith('.jpg') ||
        lower.endsWith('.jpeg') ||
        lower.endsWith('.png') ||
        lower.endsWith('.heic') ||
        lower.endsWith('.webp');

    if (path != null && path.isNotEmpty) {
      try {
        await OpenFile.open(path);
        return;
      } catch (_) {
        // Fall through to in-app dialog.
      }
    }

    if (!context.mounted) return;
    await showDialog<void>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: Text(name),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            if (path != null && path.isNotEmpty && isImage)
              ClipRRect(
                borderRadius: BorderRadius.circular(8),
                child: Image.file(
                  File(path),
                  height: 220,
                  fit: BoxFit.contain,
                  errorBuilder: (_, __, ___) => const Icon(Icons.broken_image_outlined, size: 48),
                ),
              )
            else ...[
              Icon(
                lower.endsWith('.pdf') ? Icons.picture_as_pdf_outlined : Icons.description_outlined,
                size: 48,
                color: const Color(0xFFF43F5E),
              ),
              const SizedBox(height: 8),
              Text(name, textAlign: TextAlign.center, style: const TextStyle(fontWeight: FontWeight.w600)),
              const SizedBox(height: 4),
              Text(
                path == null || path.isEmpty
                    ? 'File selected for upload. Re-pick to enable full preview on this device.'
                    : 'Ready for submission',
                textAlign: TextAlign.center,
                style: const TextStyle(fontSize: 12, color: Colors.black54),
              ),
            ],
          ],
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('Close')),
        ],
      ),
    );
  }
}

class OtpVerifyRow extends StatefulWidget {
  const OtpVerifyRow({
    super.key,
    required this.label,
    required this.verified,
    required this.onVerified,
    this.onReset,
    this.onSend,
    this.onVerify,
  });

  final String label;
  final bool verified;
  final VoidCallback onVerified;
  final VoidCallback? onReset;
  /// When set, sends a real OTP. Return true on success.
  final Future<bool> Function()? onSend;
  /// When set, verifies OTP. Return null on success, or an error message.
  final Future<String?> Function(String otp)? onVerify;

  @override
  State<OtpVerifyRow> createState() => _OtpVerifyRowState();
}

class _OtpVerifyRowState extends State<OtpVerifyRow> {
  static const _cooldownSeconds = 30;
  final _otp = TextEditingController();
  final _otpFocus = FocusNode();
  bool _sent = false;
  bool _sending = false;
  bool _verifying = false;
  int _resendIn = 0;
  Timer? _resendTimer;

  @override
  void dispose() {
    _resendTimer?.cancel();
    _otp.dispose();
    _otpFocus.dispose();
    super.dispose();
  }

  void _startResendCooldown() {
    _resendTimer?.cancel();
    setState(() => _resendIn = _cooldownSeconds);
    _resendTimer = Timer.periodic(const Duration(seconds: 1), (timer) {
      if (!mounted) {
        timer.cancel();
        return;
      }
      if (_resendIn <= 1) {
        timer.cancel();
        setState(() => _resendIn = 0);
      } else {
        setState(() => _resendIn -= 1);
      }
    });
  }

  void _revealOtpField({bool focus = true}) {
    final wasHidden = !_sent;
    if (!_sent) {
      setState(() => _sent = true);
    }
    if (focus && wasHidden) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (!mounted) return;
        _otpFocus.requestFocus();
      });
    }
  }

  Future<void> _handleSend() async {
    if (_sending || _verifying) return;
    if (widget.onSend != null) {
      setState(() => _sending = true);
      var ok = false;
      try {
        ok = await widget.onSend!();
      } catch (e) {
        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(content: Text('Failed to send OTP: $e')),
          );
        }
      } finally {
        if (mounted) setState(() => _sending = false);
      }
      if (!mounted) return;
      if (ok) {
        _startResendCooldown();
        // Only reveal OTP field after a successful send.
        _revealOtpField();
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('OTP sent to your ${widget.label.toLowerCase()}')),
        );
        if (!_otpFocus.hasFocus) {
          WidgetsBinding.instance.addPostFrameCallback((_) {
            if (mounted) _otpFocus.requestFocus();
          });
        }
      }
      return;
    }
    _startResendCooldown();
    _revealOtpField();
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(content: Text('Demo OTP sent for ${widget.label}. Use 123456.')),
    );
  }

  Future<void> _handleVerify() async {
    if (_verifying) return;
    final code = _otp.text.trim();
    if (code.isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Enter the OTP code')),
      );
      _otpFocus.requestFocus();
      return;
    }
    if (widget.onVerify != null) {
      setState(() => _verifying = true);
      String? err;
      try {
        err = await widget.onVerify!(code);
      } catch (e) {
        err = 'Verification failed: $e';
      } finally {
        if (mounted) setState(() => _verifying = false);
      }
      if (!mounted) return;
      if (err == null) {
        widget.onVerified();
      } else {
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(err)));
        _otpFocus.requestFocus();
      }
      return;
    }
    if (code == '123456') {
      widget.onVerified();
    } else {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Invalid OTP. Demo code is 123456.')),
      );
      _otpFocus.requestFocus();
    }
  }

  @override
  Widget build(BuildContext context) {
    if (widget.verified) {
      return ListTile(
        dense: true,
        contentPadding: EdgeInsets.zero,
        leading: const Icon(Icons.verified, color: Colors.green),
        title: Text('${widget.label} verified'),
        trailing: widget.onReset == null
            ? null
            : TextButton(
                onPressed: () {
                  setState(() {
                    _sent = false;
                    _otp.clear();
                  });
                  widget.onReset!();
                },
                child: const Text('Change', style: TextStyle(fontSize: 12, color: Color(0xFFF43F5E))),
              ),
      );
    }
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        const SizedBox(height: 4),
        Text(
          '${widget.label} OTP verification',
          style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 13),
        ),
        const SizedBox(height: 8),
        SizedBox(
          height: 48,
          child: FilledButton.tonal(
            onPressed: (_sending || _verifying || _resendIn > 0) ? null : () {
              FocusManager.instance.primaryFocus?.unfocus();
              _handleSend();
            },
            style: FilledButton.styleFrom(
              minimumSize: const Size.fromHeight(48),
              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
            ),
            child: _sending
                ? const Row(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      SizedBox(
                        width: 18,
                        height: 18,
                        child: CircularProgressIndicator(strokeWidth: 2),
                      ),
                      SizedBox(width: 10),
                      Text('Sending OTP…'),
                    ],
                  )
                : Text(_resendIn > 0
                    ? 'Resend in ${_resendIn}s'
                    : (_sent ? 'Resend OTP' : 'Send OTP')),
          ),
        ),
        if (_sent) ...[
          const SizedBox(height: 10),
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Expanded(
                child: TextField(
                  controller: _otp,
                  focusNode: _otpFocus,
                  autofocus: true,
                  enabled: !_verifying,
                  keyboardType: TextInputType.number,
                  textInputAction: TextInputAction.done,
                  onSubmitted: (_) {
                    if (!_verifying) _handleVerify();
                  },
                  inputFormatters: [
                    FilteringTextInputFormatter.digitsOnly,
                    LengthLimitingTextInputFormatter(8),
                  ],
                  decoration: InputDecoration(
                    labelText: 'Enter OTP',
                    hintText: widget.onVerify == null ? '123456' : '6-digit code',
                    helperText: _sending
                        ? 'Sending code… you can type it as soon as it arrives'
                        : null,
                    filled: true,
                    fillColor: Colors.white,
                    border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
                  ),
                ),
              ),
              const SizedBox(width: 8),
              SizedBox(
                height: 56,
                child: FilledButton(
                  onPressed: _verifying ? null : _handleVerify,
                  style: FilledButton.styleFrom(
                    minimumSize: const Size(96, 56),
                    shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                  ),
                  child: _verifying
                      ? const SizedBox(
                          width: 18,
                          height: 18,
                          child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white),
                        )
                      : const Text('Verify'),
                ),
              ),
            ],
          ),
        ],
      ],
    );
  }
}

bool _isAllowedDocumentName(String name) {
  final lower = name.toLowerCase();
  return lower.endsWith('.jpg') ||
      lower.endsWith('.jpeg') ||
      lower.endsWith('.png') ||
      lower.endsWith('.pdf');
}

Future<String?> pickImageName({bool fromCamera = false}) async {
  if (!fromCamera) {
    return pickDocumentName();
  }
  final picker = ImagePicker();
  final file = await picker.pickImage(
    source: ImageSource.camera,
    imageQuality: 80,
  );
  if (file == null) return null;
  final name = file.name;
  if (!_isAllowedDocumentName(name) && !name.toLowerCase().endsWith('.heic')) {
    throw Exception('Only JPG, PNG, or PDF files are allowed');
  }
  return name;
}

/// Picks JPG / PNG / PDF and returns display name + local path for preview.
class PickedUpload {
  const PickedUpload({required this.name, this.path});
  final String name;
  final String? path;
}

Future<PickedUpload?> pickDocumentUpload() async {
  final result = await FilePicker.platform.pickFiles(
    type: FileType.custom,
    allowedExtensions: const ['jpg', 'jpeg', 'png', 'pdf'],
    withData: false,
  );
  if (result == null || result.files.isEmpty) return null;
  final file = result.files.first;
  final name = file.name;
  if (!_isAllowedDocumentName(name)) {
    throw Exception('Only JPG, PNG, or PDF files are allowed');
  }
  return PickedUpload(name: name, path: file.path);
}

Future<PickedUpload?> pickImageUpload({bool fromCamera = false}) async {
  if (!fromCamera) return pickDocumentUpload();
  final picker = ImagePicker();
  final file = await picker.pickImage(source: ImageSource.camera, imageQuality: 80);
  if (file == null) return null;
  final name = file.name;
  if (!_isAllowedDocumentName(name) && !name.toLowerCase().endsWith('.heic')) {
    throw Exception('Only JPG, PNG, or PDF files are allowed');
  }
  return PickedUpload(name: name, path: file.path);
}

/// Picks JPG / PNG / PDF via system file picker (supports multi-certificate uploads).
Future<String?> pickDocumentName() async {
  final picked = await pickDocumentUpload();
  return picked?.name;
}

/// Lists the exact required fields the user still needs to fill.
Future<void> showMissingRequiredFieldsDialog(
  BuildContext context,
  List<String> fields,
) async {
  final items = fields.map((e) => e.trim()).where((e) => e.isNotEmpty).toSet().toList();
  if (items.isEmpty || !context.mounted) return;
  await showDialog<void>(
    context: context,
    builder: (ctx) => AlertDialog(
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
      title: const Row(
        children: [
          Icon(Icons.error_outline_rounded, color: Color(0xFFB71C1C)),
          SizedBox(width: 8),
          Expanded(
            child: Text(
              'Fill these fields',
              style: TextStyle(fontWeight: FontWeight.w700),
            ),
          ),
        ],
      ),
      content: SizedBox(
        width: double.maxFinite,
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Text(
              'These still need to be completed before you can register:',
              style: TextStyle(fontSize: 13, color: Color(0xFF475569)),
            ),
            const SizedBox(height: 12),
            Flexible(
              child: SingleChildScrollView(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    for (final item in items)
                      Padding(
                        padding: const EdgeInsets.only(bottom: 8),
                        child: Row(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            const Text(
                              '• ',
                              style: TextStyle(color: Color(0xFFB71C1C), fontWeight: FontWeight.bold),
                            ),
                            Expanded(
                              child: Text(item, style: const TextStyle(fontWeight: FontWeight.w600)),
                            ),
                          ],
                        ),
                      ),
                  ],
                ),
              ),
            ),
          ],
        ),
      ),
      actions: [
        FilledButton(
          onPressed: () => Navigator.pop(ctx),
          child: const Text('OK'),
        ),
      ],
    ),
  );
}

Future<bool> showRegistrationPreviewDialog(
  BuildContext context, {
  required String title,
  required List<MapEntry<String, String>> rows,
}) async {
  final ok = await showDialog<bool>(
    context: context,
    builder: (ctx) => AlertDialog(
      title: Text(title),
      content: SizedBox(
        width: double.maxFinite,
        child: ListView(
          shrinkWrap: true,
          children: [
            const Text(
              'Review your details before submitting.',
              style: TextStyle(fontSize: 13, color: Colors.black54),
            ),
            const SizedBox(height: 12),
            ...rows.where((e) => e.value.trim().isNotEmpty).map(
                  (e) => Padding(
                    padding: const EdgeInsets.only(bottom: 8),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(e.key, style: const TextStyle(fontSize: 11, color: Colors.black54)),
                        Text(e.value, style: const TextStyle(fontWeight: FontWeight.w600)),
                      ],
                    ),
                  ),
                ),
          ],
        ),
      ),
      actions: [
        TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Edit')),
        FilledButton(onPressed: () => Navigator.pop(ctx, true), child: const Text('Confirm & submit')),
      ],
    ),
  );
  return ok == true;
}

/// Multi-file upload with checkmarks and optional preview names.
class MultiFileUploadTile extends StatelessWidget {
  const MultiFileUploadTile({
    super.key,
    required this.label,
    required this.files,
    required this.onAdd,
    required this.onRemove,
    this.required = false,
    this.hint = 'JPG, PNG or PDF up to 5 MB',
    this.helper,
  });

  final String label;
  final List<String> files;
  final Future<void> Function() onAdd;
  final ValueChanged<int> onRemove;
  final bool required;
  final String hint;
  final String? helper;

  @override
  Widget build(BuildContext context) {
    return Card(
      margin: const EdgeInsets.symmetric(vertical: 6),
      child: Padding(
        padding: const EdgeInsets.fromLTRB(12, 10, 12, 10),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Row(
              children: [
                Expanded(
                  child: Text(
                    '$label${required ? ' *' : ' (optional)'}',
                    style: const TextStyle(fontWeight: FontWeight.w600),
                  ),
                ),
                TextButton.icon(
                  onPressed: onAdd,
                  icon: const Icon(Icons.upload_file_outlined, size: 18),
                  label: const Text('Add'),
                ),
              ],
            ),
            Text(hint, style: const TextStyle(fontSize: 12, color: Colors.black54)),
            if (files.isEmpty)
              const Padding(
                padding: EdgeInsets.only(top: 6),
                child: Text('No files uploaded yet', style: TextStyle(fontSize: 12)),
              )
            else
              ...files.asMap().entries.map((e) {
                return ListTile(
                  dense: true,
                  contentPadding: EdgeInsets.zero,
                  leading: const Icon(Icons.check_circle, color: Colors.green, size: 20),
                  title: Text(e.value, overflow: TextOverflow.ellipsis),
                  subtitle: const Text('Tap to preview', style: TextStyle(fontSize: 11)),
                  onTap: () {
                    showDialog<void>(
                      context: context,
                      builder: (ctx) => AlertDialog(
                        title: const Text('Document preview'),
                        content: Column(
                          mainAxisSize: MainAxisSize.min,
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            const Icon(Icons.description_outlined, size: 40),
                            const SizedBox(height: 8),
                            Text(e.value, style: const TextStyle(fontWeight: FontWeight.w600)),
                            const SizedBox(height: 4),
                            Text(
                              e.value.toLowerCase().endsWith('.pdf')
                                  ? 'PDF document ready for submission'
                                  : 'Image document ready for submission',
                              style: const TextStyle(fontSize: 12, color: Colors.black54),
                            ),
                          ],
                        ),
                        actions: [
                          TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('Close')),
                        ],
                      ),
                    );
                  },
                  trailing: IconButton(
                    icon: const Icon(Icons.close, size: 18),
                    onPressed: () => onRemove(e.key),
                  ),
                );
              }),
            if (helper != null && helper!.isNotEmpty) ...[
              const SizedBox(height: 6),
              Text(helper!, style: TextStyle(fontSize: 12, color: Colors.grey.shade600, height: 1.2)),
            ],
          ],
        ),
      ),
    );
  }
}

Future<void> showRegistrationSuccessDialog(
  BuildContext context, {
  required String message,
  VoidCallback? onDone,
}) async {
  await showDialog<void>(
    context: context,
    barrierDismissible: false,
    builder: (ctx) => AlertDialog(
      icon: const Icon(Icons.check_circle, color: Colors.green, size: 48),
      title: const Text('Registration submitted'),
      content: Text(message),
      actions: [
        FilledButton(
          onPressed: () => Navigator.of(ctx).pop(),
          child: const Text('Continue to Login'),
        ),
      ],
    ),
  );
  final done = onDone;
  if (done != null) {
    // Wait until the dialog route is gone. Navigating in the same tap as pop
    // is ignored while the navigator is locked, so the user stays on this page.
    WidgetsBinding.instance.addPostFrameCallback((_) => done());
  }
}

/// Common option lists used across portals.
class RegOptions {
  static const orgTypes = [
    'NGO',
    'Company',
    'Educational Institution',
    'Government Department',
    'Community Organization',
    'Women Self Help Group',
    'Startup',
    'Fitness Organization',
    'Healthcare Organization',
    'Event Management Company',
    'Charity Foundation',
    'Sports Club',
    'Youth Organization',
  ];

  static const eventCategories = [
    'Women Safety',
    'Women Empowerment',
    'Self Defence',
    'Health Camp',
    'Blood Donation',
    'Yoga',
    'Marathon',
    'Mental Wellness',
    'Career Fair',
    'Startup Meetup',
    'Business Networking',
    'Education Workshop',
    'Coding Bootcamp',
    'Cultural Event',
    'Music Festival',
    'Art Exhibition',
    'Fashion Show',
    'Entrepreneurship',
    'Leadership Training',
    'Financial Literacy',
    'Legal Awareness',
    'Parenting',
    'Community Service',
  ];

  static const investorTypes = [
    'Angel Investor',
    'Venture Capital',
    'Private Investor',
    'Corporate Investor',
  ];

  static const investmentInterests = [
    'Technology',
    'Healthcare',
    'Education',
    'Women-led Startups',
    'FinTech',
    'AI',
    'Fashion',
    'Food',
  ];

  static const investmentRanges = [
    '₹1L–₹10L',
    '₹10L–₹50L',
    '₹50L–₹1Cr',
    '₹1Cr+',
  ];

  static const businessCategories = FundingCatalog.categories;

  static const startupStages = ['Idea', 'Prototype', 'Early Revenue', 'Growth'];

  static const workTypes = ['Full-time', 'Part-time', 'Freelance'];

  static const availabilitySlots = ['Morning', 'Afternoon', 'Evening'];

  static const jobSkills = [
    'Cooking',
    'Cleaning',
    'Childcare',
    'Elder Care',
    'Tutoring',
    'Tailoring',
    'Beauty',
    'Customer Service',
    'Driving',
    'Computer Basics',
  ];

  static const jobCategories = [
    'Caregiver',
    'Babysitting',
    'Housekeeping',
    'Cooking',
    'Beauty & Salon',
    'Healthcare',
    'Teaching',
    'Office Jobs',
    'Retail',
    'Hospitality',
    'Customer Support',
    'Delivery & Logistics',
    'Domestic Help',
    'Tailoring & Fashion',
    'Digital Jobs',
    'Freelancing',
    'Entrepreneurship',
  ];

  static const marketplaceCategories = [
    'Tutor',
    'Tailor',
    'Home Cook',
    'Catering Service',
    'Event Planner',
    'Babysitter',
    'Pet Care',
    'Dietitian',
    'Home Cleaner',
    'Interior Designer',
    'Handicraft Seller',
    'Digital Marketing Consultant',
    'Home Baker',
    'Language Trainer',
    'Women Products',
    'Fitness Zumba',
    'Beautician',
    'Makeup Artist',
    'Mehendi Artist',
    'Photographer',
    'Yoga Trainer',
    'Fitness Trainer',
    'Dance Instructor',
    'Music Teacher',
    'Craft Seller',
    'Handmade Products',
    'Boutique',
    'Fashion Designer',
    'Freelancer',
    'Graphic Designer',
    'Content Writer',
  ];

  static const serviceTypes = ['Online', 'Offline', 'Both'];

  static const deliveryOptions = ['Pickup', 'Local Delivery', 'Courier'];

  static const weekDaysShort = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

  static const weekDaysFull = [
    'Monday',
    'Tuesday',
    'Wednesday',
    'Thursday',
    'Friday',
    'Saturday',
    'Sunday',
  ];

  static const salonServices = [
    'Hair Services',
    'Skin Care',
    'Makeup',
    'Nail Care',
    'Spa & Massage',
    'Waxing',
    'Threading',
    'Eye & Brow',
    'Bridal Services',
    'Mehendi',
    'Wellness',
    'Cosmetic Treatments',
    'Special Packages',
    'Training & Workshops',
  ];

  static const doctorAvailability = [
    '9:00 AM – 1:00 PM',
    '2:00 PM – 5:00 PM',
    '6:00 PM – 8:00 PM',
  ];

  static const doctorWorkingDays = [
    'Monday',
    'Tuesday',
    'Wednesday',
    'Thursday',
    'Friday',
    'Saturday',
    'Sunday',
  ];

  static const consultationModes = [
    'In Clinic',
    'Online',
    'Home Visit',
  ];

  static const doctorLanguages = [
    'English',
    'Hindi',
    'Kannada',
    'Tamil',
    'Telugu',
    'Marathi',
    'Malayalam',
    'Bengali',
  ];

  static const medicalCouncils = [
    'NMC',
    'KMC',
    'MMC',
    'TMC',
    'DMC',
    'Other',
  ];

  static const doctorSpecialServices = [
    'High-Risk Pregnancy',
    'Fertility',
    'PCOS Care',
    'Menopause Care',
    'Adolescent Health',
    'Prenatal Care',
  ];

  static const centreTypes = ['Clinic', 'Hospital', 'NGO', 'Counselling Centre', 'Training Centre'];

  static const programModes = ['Online', 'Offline', 'Hybrid'];

  static const difficultyLevels = ['Beginner', 'Intermediate', 'Advanced'];

  static const ageGroups = ['18–25', '26–40', '41–55', 'All ages'];

  static const programDurations = ['1 month', '3 months', '6 months', '12 months'];

  static const fitnessSpecializations = [
    'Gym Training',
    'Zumba',
    'Dance Fitness',
    'Yoga',
    'Aerobics',
    'Pilates',
    'Strength Training',
    'Cardio Training',
    'CrossFit',
    'Functional Training',
    'HIIT',
    'Weight Loss Programs',
    'Weight Gain Programs',
    'Personal Training',
    'Prenatal & Postnatal Fitness',
    'Meditation & Mindfulness',
    'Nutrition & Diet Consultation',
    'Home Workout Sessions',
  ];

  static const martialArtsPrograms = [
    'Karate',
    'Taekwondo',
    'Judo',
    'Kung Fu',
    'Self-Defence',
    'MMA',
    'Boxing',
    'Kickboxing',
    'Muay Thai',
    'Krav Maga',
    'Other',
  ];

  static const indianStates = [
    'Andhra Pradesh',
    'Delhi',
    'Gujarat',
    'Karnataka',
    'Kerala',
    'Maharashtra',
    'Punjab',
    'Rajasthan',
    'Tamil Nadu',
    'Telangana',
    'Uttar Pradesh',
    'West Bengal',
    'Other',
  ];
}

/// Checkbox with tappable Terms and Privacy links used on every mobile register form.
class LegalAgreementTile extends StatelessWidget {
  const LegalAgreementTile({
    super.key,
    required this.value,
    required this.onChanged,
    this.errorText,
  });

  final bool value;
  final ValueChanged<bool?> onChanged;
  final String? errorText;

  static void _open(BuildContext context, String title, String body) {
    showDialog<void>(
      context: context,
      builder: (ctx) => AlertDialog(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
        title: Text(title, style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 18)),
        content: SingleChildScrollView(child: Text(body, style: const TextStyle(height: 1.45, fontSize: 14))),
        actions: [
          FilledButton(
            style: FilledButton.styleFrom(backgroundColor: const Color(0xFFF43F5E)),
            onPressed: () => Navigator.pop(ctx),
            child: const Text('Close'),
          ),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Checkbox(
              value: value,
              activeColor: const Color(0xFFF43F5E),
              onChanged: onChanged,
            ),
            Expanded(
              child: Padding(
                padding: const EdgeInsets.only(top: 10),
                child: Text.rich(
                  TextSpan(
                    style: const TextStyle(fontSize: 13, color: Color(0xFF0F172A), height: 1.4),
                    children: [
                      const TextSpan(text: 'I agree to the '),
                      WidgetSpan(
                        alignment: PlaceholderAlignment.baseline,
                        baseline: TextBaseline.alphabetic,
                        child: GestureDetector(
                          onTap: () => _open(
                            context,
                            'Terms & Conditions',
                            'By creating a FightDFear account you agree to give accurate details, use the app for personal safety and bookings, and follow the community rules. You can review or close your account from your profile.',
                          ),
                          child: const Text(
                            'Terms & Conditions',
                            style: TextStyle(
                              color: Color(0xFFF43F5E),
                              fontWeight: FontWeight.w700,
                              decoration: TextDecoration.underline,
                              fontSize: 13,
                            ),
                          ),
                        ),
                      ),
                      const TextSpan(text: ' and '),
                      WidgetSpan(
                        alignment: PlaceholderAlignment.baseline,
                        baseline: TextBaseline.alphabetic,
                        child: GestureDetector(
                          onTap: () => _open(
                            context,
                            'Privacy Policy',
                            'FightDFear stores the details you submit so it can run safety alerts, bookings, and account verification. We use that information to operate the website and the app. We do not sell your personal information.',
                          ),
                          child: const Text(
                            'Privacy Policy',
                            style: TextStyle(
                              color: Color(0xFFF43F5E),
                              fontWeight: FontWeight.w700,
                              decoration: TextDecoration.underline,
                              fontSize: 13,
                            ),
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ],
        ),
        if (errorText != null)
          Padding(
            padding: const EdgeInsets.only(left: 12, bottom: 8),
            child: Text(errorText!, style: const TextStyle(color: Colors.red, fontSize: 12)),
          ),
      ],
    );
  }
}
