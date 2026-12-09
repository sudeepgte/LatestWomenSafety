import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:geolocator/geolocator.dart';
import 'package:provider/provider.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../../services/auth_state.dart';
import '../../widgets/fdf_app_bar.dart';
import '../../widgets/registration_form_kit.dart';
import 'login_screen.dart';

class RegisterScreen extends StatefulWidget {
  const RegisterScreen({super.key});

  @override
  State<RegisterScreen> createState() => _RegisterScreenState();
}

class _RegisterScreenState extends State<RegisterScreen> {
  final _formKey = GlobalKey<FormState>();
  final _name = TextEditingController();
  final _email = TextEditingController();
  final _phone = TextEditingController();
  final _password = TextEditingController();
  final _confirm = TextEditingController();
  final _address = TextEditingController();
  final _dob = TextEditingController();

  String? _gender;
  String _language = 'English';
  String? _photoName;
  String? _photoPath;
  bool _terms = false;
  bool _emailOtpOk = false;
  bool _locating = false;
  bool _submitting = false;

  static const _languages = ['English', 'Hindi', 'Marathi', 'Tamil', 'Telugu', 'Kannada', 'Bengali', 'Gujarati', 'Other'];

  @override
  void dispose() {
    _name.dispose();
    _email.dispose();
    _phone.dispose();
    _password.dispose();
    _confirm.dispose();
    _address.dispose();
    _dob.dispose();
    super.dispose();
  }

  List<String> _missingRequiredFields() {
    final missing = <String>[];
    final nameErr = RegValidators.nameError(_name.text);
    if (nameErr != null) missing.add(nameErr);
    final emailErr = RegValidators.emailError(_email.text);
    if (emailErr != null) missing.add(emailErr);
    if (!_emailOtpOk) missing.add('Verify the email OTP');
    final phoneErr = RegValidators.phoneError(_phone.text, label: 'Phone');
    if (phoneErr != null) missing.add(phoneErr);
    final dobErr = RegValidators.dobError(_dob.text);
    if (dobErr != null) missing.add(dobErr);
    final passErr = RegValidators.passwordError(_password.text);
    if (passErr != null) missing.add(passErr);
    final confirmErr = RegValidators.confirmPasswordError(_password.text, _confirm.text);
    if (confirmErr != null) missing.add(confirmErr);
    if (_address.text.trim().isEmpty) missing.add('Home address is required');
    if (!_terms) missing.add('Accept the Terms & Conditions and Privacy Policy');
    return missing;
  }

  bool get _canSubmit => !_submitting && _missingRequiredFields().isEmpty;

  Future<void> _pickDob() async {
    final now = DateTime.now();
    final picked = await showDatePicker(
      context: context,
      initialDate: DateTime(now.year - 20, now.month, now.day),
      firstDate: DateTime(1950),
      lastDate: DateTime(now.year - 5, now.month, now.day),
      helpText: 'You should be at least 5 years old',
    );
    if (picked == null) return;
    setState(() {
      _dob.text =
          '${picked.year.toString().padLeft(4, '0')}-${picked.month.toString().padLeft(2, '0')}-${picked.day.toString().padLeft(2, '0')}';
    });
  }

  Future<void> _useGps() async {
    setState(() => _locating = true);
    try {
      var permission = await Geolocator.checkPermission();
      if (permission == LocationPermission.denied) {
        permission = await Geolocator.requestPermission();
      }
      if (permission == LocationPermission.denied ||
          permission == LocationPermission.deniedForever) {
        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(content: Text('Location permission is required for GPS.')),
          );
        }
        return;
      }
      final pos = await Geolocator.getCurrentPosition(
        locationSettings: const LocationSettings(accuracy: LocationAccuracy.high),
      );
      setState(() {
        final maps = 'https://maps.google.com/?q=${pos.latitude},${pos.longitude}';
        if (_address.text.trim().isEmpty) {
          _address.text = maps;
        } else if (!_address.text.contains('maps.google.com')) {
          _address.text = '${_address.text.trim()}\n$maps';
        } else {
          _address.text = maps;
        }
      });
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Could not fetch location: $e')),
        );
      }
    } finally {
      if (mounted) setState(() => _locating = false);
    }
  }

  Future<void> _submit() async {
    final missing = _missingRequiredFields();
    if (missing.isNotEmpty) {
      _formKey.currentState?.validate();
      await showMissingRequiredFieldsDialog(context, missing);
      return;
    }
    if (!_formKey.currentState!.validate()) return;

    setState(() => _submitting = true);
    final auth = context.read<AuthState>();
    final reachable = await auth.pingServer();
    if (!mounted) return;
    if (!reachable) {
      setState(() => _submitting = false);
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(
            'Cannot reach ${auth.apiBaseUrl}. Check your internet connection and try again.',
          ),
        ),
      );
      return;
    }

    final result = await auth.register(
      fullName: _name.text.trim(),
      email: _email.text.trim(),
      phoneNumber: _phone.text.trim(),
      password: _password.text,
      homeAddress: _address.text.trim(),
      gender: _gender,
      dob: _dob.text.trim(),
      preferredLanguage: _language,
    );
    if (!mounted) return;
    setState(() => _submitting = false);

    if (result == null) {
      final err = auth.error ?? 'Registration failed';
      if (err.toLowerCase().contains('email not verified')) {
        setState(() => _emailOtpOk = false);
      }
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(err)),
      );
      return;
    }

    final emailText = _email.text.trim();
    final prefs = await SharedPreferences.getInstance();
    if (_photoPath != null && _photoPath!.trim().isNotEmpty) {
      await prefs.setString('pending_profile_photo_path', _photoPath!.trim());
      await prefs.setString('pending_profile_photo_email', emailText.toLowerCase());
    } else if ((prefs.getString('pending_profile_photo_email') ?? '') == emailText.toLowerCase()) {
      await prefs.remove('pending_profile_photo_path');
      await prefs.remove('pending_profile_photo_email');
    }
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(
      const SnackBar(
        content: Text('Registration successful! Please sign in to continue.'),
        backgroundColor: Color(0xFF10B981),
      ),
    );
    await showRegistrationSuccessDialog(
      context,
      message: result['message']?.toString() ??
          'Registration successful. Please sign in to access your dashboard.',
      onDone: () {
        if (!mounted) return;
        Navigator.of(context).pushReplacement(
          MaterialPageRoute(
            builder: (_) => LoginScreen(initialEmail: emailText),
          ),
        );
      },
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFFF8FAFC),
      appBar: const FdfAppBar(
        title: Text('Create account'),
      ),
      body: SafeArea(
        child: Form(
          key: _formKey,
          autovalidateMode: AutovalidateMode.onUserInteraction,
          child: ListView(
            padding: const EdgeInsets.all(24),
            children: [
              Text(
                'Register for Fight D Fear',
                style: Theme.of(context).textTheme.titleLarge?.copyWith(
                      fontWeight: FontWeight.w700,
                    ),
              ),
              const SizedBox(height: 8),
              const Text(
                'New accounts need admin verification before login works.',
                style: TextStyle(color: Colors.black54),
              ),
              const SizedBox(height: 20),
              FileUploadTile(
                label: 'Profile photo',
                fileName: _photoName,
                optional: true,
                helper: 'Upload a clear profile photo in an accepted image format (JPG/PNG).',
                onPick: () async {
                  final picked = await pickImageUpload();
                  if (picked != null) {
                    setState(() {
                      _photoName = picked.name;
                      _photoPath = picked.path;
                    });
                  }
                },
              ),
              const SizedBox(height: 8),
              TextFormField(
                key: const ValueKey('register_name_input'),
                controller: _name,
                textCapitalization: TextCapitalization.words,
                onChanged: (_) => setState(() {}),
                decoration: const InputDecoration(
                  labelText: 'Full name *',
                  helperText: 'Enter your full name as it appears on your official documents.',
                  helperMaxLines: 2,
                  border: OutlineInputBorder(),
                ),
                validator: (v) => RegValidators.nameError(v ?? ''),
              ),
              const SizedBox(height: 12),
              TextFormField(
                key: const ValueKey('register_email_input'),
                controller: _email,
                keyboardType: TextInputType.emailAddress,
                onChanged: (_) => setState(() {
                  _emailOtpOk = false;
                }),
                decoration: const InputDecoration(
                  labelText: 'Email *',
                  helperText: 'Use any valid email address for account alerts.',
                  helperMaxLines: 2,
                  border: OutlineInputBorder(),
                ),
                validator: (v) => RegValidators.emailError(v ?? ''),
              ),
              OtpVerifyRow(
                key: const ValueKey('register_email_otp'),
                label: 'Email',
                verified: _emailOtpOk,
                onVerified: () => setState(() => _emailOtpOk = true),
                onReset: () => setState(() => _emailOtpOk = false),
                onSend: () async {
                  final email = _email.text.trim();
                  if (!RegValidators.isEmail(email)) {
                    ScaffoldMessenger.of(context).showSnackBar(
                      const SnackBar(content: Text('Enter a valid email address')),
                    );
                    return false;
                  }
                  try {
                    final res = await context.read<AuthState>().api.post(
                      '/api/auth/otp/send-email',
                      auth: false,
                      body: {'email': email.toLowerCase()},
                      timeout: const Duration(seconds: 45),
                    );
                    if (res['success'] == true) return true;
                    if (mounted) {
                      ScaffoldMessenger.of(context).showSnackBar(
                        SnackBar(content: Text(res['error']?.toString() ?? 'Failed to send OTP')),
                      );
                    }
                    return false;
                  } catch (e) {
                    if (mounted) {
                      final err = e.toString().contains('TimeoutException')
                          ? 'Server timed out. Make sure backend is running on ${context.read<AuthState>().apiBaseUrl}'
                          : 'Failed to send OTP: $e';
                      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(err)));
                    }
                    return false;
                  }
                },
                onVerify: (otp) async {
                  try {
                    final res = await context.read<AuthState>().api.post(
                      '/api/auth/otp/verify-email',
                      auth: false,
                      body: {
                        'email': _email.text.trim().toLowerCase(),
                        'otp': otp.trim(),
                      },
                      timeout: const Duration(seconds: 15),
                    );
                    if (res['success'] == true) return null;
                    return res['error']?.toString() ?? 'Invalid or expired OTP';
                  } catch (e) {
                    return 'Verification failed: $e';
                  }
                },
              ),
              const SizedBox(height: 8),
              TextFormField(
                key: const ValueKey('register_phone_input'),
                controller: _phone,
                keyboardType: TextInputType.phone,
                inputFormatters: [
                  FilteringTextInputFormatter.digitsOnly,
                  LengthLimitingTextInputFormatter(10),
                ],
                onChanged: (_) => setState(() {}),
                decoration: const InputDecoration(
                  labelText: 'Phone (10 digits) *',
                  helperText: 'Enter your 10-digit mobile number.',
                  helperMaxLines: 2,
                  border: OutlineInputBorder(),
                ),
                validator: (v) => RegValidators.phoneError(v ?? ''),
              ),
              const SizedBox(height: 12),
              TextFormField(
                key: const ValueKey('register_dob_input'),
                controller: _dob,
                readOnly: true,
                onTap: _pickDob,
                onChanged: (_) => setState(() {}),
                decoration: InputDecoration(
                  labelText: 'Date of birth *',
                  hintText: 'YYYY-MM-DD',
                  helperText: 'You should be at least 5 years old.',
                  helperMaxLines: 2,
                  border: const OutlineInputBorder(),
                  suffixIcon: IconButton(
                    icon: const Icon(Icons.calendar_today_outlined),
                    onPressed: _pickDob,
                  ),
                ),
                validator: (v) => RegValidators.dobError(v ?? ''),
              ),
              const SizedBox(height: 12),
              DropdownButtonFormField<String>(
                key: const ValueKey('register_gender_dropdown'),
                value: _gender,
                decoration: const InputDecoration(
                  labelText: 'Gender (optional)',
                  helperText: 'Fight D Fear is dedicated to women. Select Female or Other.',
                  helperMaxLines: 2,
                  border: OutlineInputBorder(),
                ),
                items: const [
                  DropdownMenuItem(value: 'FEMALE', child: Text('Female')),
                  DropdownMenuItem(value: 'OTHER', child: Text('Other')),
                ],
                onChanged: (v) => setState(() => _gender = v),
              ),
              const SizedBox(height: 12),
              DropdownButtonFormField<String>(
                key: const ValueKey('register_language_dropdown'),
                value: _language,
                decoration: const InputDecoration(
                  labelText: 'Preferred language *',
                  helperText: 'Select your preferred language for notifications and safety messages.',
                  helperMaxLines: 2,
                  border: OutlineInputBorder(),
                ),
                items: _languages
                    .map((g) => DropdownMenuItem(value: g, child: Text(g)))
                    .toList(),
                onChanged: (v) => setState(() => _language = v ?? _language),
              ),
              const SizedBox(height: 12),
              TextFormField(
                key: const ValueKey('register_address_input'),
                controller: _address,
                maxLines: 2,
                onChanged: (_) => setState(() {}),
                decoration: InputDecoration(
                  labelText: 'Current location / address *',
                  hintText: 'Address or Google Maps link',
                  helperText: 'Enter your residential address or choose your location using GPS.',
                  helperMaxLines: 2,
                  border: const OutlineInputBorder(),
                  suffixIcon: IconButton(
                    tooltip: 'Use GPS',
                    onPressed: _locating ? null : _useGps,
                    icon: _locating
                        ? const SizedBox(
                            width: 18,
                            height: 18,
                            child: CircularProgressIndicator(strokeWidth: 2),
                          )
                        : const Icon(Icons.my_location),
                  ),
                ),
                validator: (v) =>
                    (v == null || v.trim().isEmpty) ? 'Location / address is required' : null,
              ),
              const SizedBox(height: 4),
              Align(
                alignment: Alignment.centerLeft,
                child: TextButton.icon(
                  onPressed: _locating ? null : _useGps,
                  icon: const Icon(Icons.gps_fixed, size: 18),
                  label: Text(_locating ? 'Fetching GPS…' : 'Use current GPS location'),
                ),
              ),
              const SizedBox(height: 8),
              ObscurePasswordField(
                key: const ValueKey('register_password_input'),
                controller: _password,
                label: 'Password *',
                showStrength: true,
                helperText: 'Must be at least 6 characters with a number and special character (!@#\$%^&*).',
                onChanged: (_) => setState(() {}),
              ),
              if (_password.text.isNotEmpty &&
                  !RegExp(r'^(?=.*[0-9])(?=.*[!@#$%^&*])[a-zA-Z0-9!@#$%^&*]{6,}$')
                      .hasMatch(_password.text))
                const Padding(
                  padding: EdgeInsets.only(bottom: 8),
                  child: Text(
                    'Min 6 chars with a number and special character (!@#\$%^&*)',
                    style: TextStyle(color: Colors.red, fontSize: 12),
                  ),
                ),
              ObscurePasswordField(
                key: const ValueKey('register_confirm_password_input'),
                controller: _confirm,
                label: 'Confirm password *',
                helperText: 'Re-enter your password to confirm matching.',
                onChanged: (_) => setState(() {}),
              ),
              if (_confirm.text.isNotEmpty && _confirm.text != _password.text)
                const Padding(
                  padding: EdgeInsets.only(bottom: 8),
                  child: Text(
                    'Passwords do not match',
                    style: TextStyle(color: Colors.red, fontSize: 12),
                  ),
                ),
              LegalAgreementTile(
                value: _terms,
                errorText: _terms ? null : 'Required to register',
                onChanged: (v) => setState(() => _terms = v ?? false),
              ),
              const SizedBox(height: 8),
              FilledButton(
                onPressed: _submitting ? null : _submit,
                style: FilledButton.styleFrom(
                  backgroundColor: const Color(0xFFB71C1C),
                  disabledBackgroundColor: Colors.grey.shade300,
                  padding: const EdgeInsets.symmetric(vertical: 14),
                ),
                child: _submitting
                    ? const SizedBox(
                        height: 20,
                        width: 20,
                        child: CircularProgressIndicator(
                          strokeWidth: 2,
                          color: Colors.white,
                        ),
                      )
                    : const Text('Register'),
              ),
              const SizedBox(height: 8),
              Text(
                _canSubmit
                    ? 'Ready to submit'
                    : 'Tap Register to see any fields you still need to fill.',
                style: TextStyle(fontSize: 12, color: Colors.grey.shade700),
                textAlign: TextAlign.center,
              ),
            ],
          ),
        ),
      ),
    );
  }
}
