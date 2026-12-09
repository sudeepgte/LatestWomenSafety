import 'package:file_picker/file_picker.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:image_picker/image_picker.dart';
import 'package:provider/provider.dart';
import '../../widgets/fdf_app_bar.dart';

import '../../config/glow_catalog.dart';
import '../../services/auth_state.dart';
import '../../widgets/pincode_address.dart';
import '../../services/glow_provider_auth_service.dart';
import '../../widgets/bank_details_form.dart';
import '../../widgets/module_theme.dart';
import '../../widgets/profile_completion_actions.dart';
import '../../widgets/profile_completion_helpers.dart';
import '../../widgets/profile_location_picker.dart';
import '../../widgets/ux_feedback.dart';
import 'glow_salon_dashboard_screen.dart';

class GlowSalonProfileCompletionScreen extends StatefulWidget {
  const GlowSalonProfileCompletionScreen({super.key, this.onFinished});

  final void Function(BuildContext context)? onFinished;

  static const Color primary = Color(0xFFF43F5E);
  static const Color navy = Color(0xFF1E1B4B);

  @override
  State<GlowSalonProfileCompletionScreen> createState() =>
      _GlowSalonProfileCompletionScreenState();
}

class _GlowSalonProfileCompletionScreenState extends State<GlowSalonProfileCompletionScreen> {
  final _name = TextEditingController();
  final _contact = TextEditingController();
  final _phone = TextEditingController();
  final _whatsapp = TextEditingController();
  final _year = TextEditingController();
  final _address = TextEditingController();
  final _city = TextEditingController();
  final _stateOther = TextEditingController();
  final _pincode = TextEditingController();
  final _mapLocation = TextEditingController();
  final _bio = TextEditingController();
  final _hygiene = TextEditingController();
  final _upi = TextEditingController();
  final _bank = TextEditingController();
  final _accountHolder = TextEditingController();
  final _accountNumber = TextEditingController();
  final _confirmAccountNumber = TextEditingController();
  final _ifsc = TextEditingController();
  final _bankName = TextEditingController();
  final _branchName = TextEditingController();
  String _accountType = 'Savings';
  final _serviceName = TextEditingController();
  final _servicePrice = TextEditingController(text: '499');

  String? _salonType;
  String? _designation;
  String? _state;
  String? _serviceCategory;
  String _serviceMode = 'SALON';
  int _duration = 30;
  int _buffer = 10;
  TimeOfDay? _openTime;
  TimeOfDay? _closeTime;
  TimeOfDay? _breakStart;
  TimeOfDay? _breakEnd;

  final Set<String> _categories = {};
  final Set<String> _audience = {};
  final Set<String> _facilities = {};
  final Set<String> _days = {};
  final Set<String> _blockedDates = {};
  bool _doorService = false;
  bool _femaleStaff = false;
  bool _hasFirstService = false;
  double? _lat;
  double? _lng;

  bool _loading = true;
  bool _saving = false;
  bool _submitting = false;
  bool _uploadingPhoto = false;
  bool _uploadingGallery = false;
  String? _error;
  Map<String, dynamic> _profile = {};

  GlowProviderAuthService get _svc => GlowProviderAuthService(context.read<AuthState>().api);

  @override
  void initState() {
    super.initState();
    _serviceCategory = GlowCatalog.categories.first.code;
    bindPincodeAddress(context: context, pincode: _pincode, address: _address);
    _load();
  }

  @override
  void dispose() {
    for (final c in [
      _name, _contact, _phone, _whatsapp, _year, _address, _city, _stateOther,
      _pincode, _mapLocation, _bio, _hygiene, _upi, _bank, _accountHolder,
      _accountNumber, _confirmAccountNumber, _ifsc, _bankName, _branchName,
      _serviceName, _servicePrice,
    ]) {
      c.dispose();
    }
    super.dispose();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    final res = await _svc.salonProfile();
    if (!mounted) return;
    if (res['success'] == true) {
      _applyProfile(Map<String, dynamic>.from(res));
      setState(() => _loading = false);
    } else {
      setState(() {
        _loading = false;
        _error = res['error']?.toString() ?? 'Failed to load profile';
      });
    }
  }

  String _pickOrOther(String raw, List<String> options, TextEditingController other) {
    final v = raw.trim();
    if (v.isEmpty) {
      other.clear();
      return '';
    }
    if (options.contains(v)) {
      other.clear();
      return v;
    }
    other.text = v;
    return 'Other';
  }

  void _applyProfile(Map<String, dynamic> p) {
    _profile = p;
    _name.text = p['name']?.toString() ?? '';
    _contact.text = p['contactPerson']?.toString() ?? '';
    _phone.text = p['phone']?.toString() ?? '';
    _whatsapp.text = p['whatsappNumber']?.toString() ?? '';
    _year.text = p['establishedYear']?.toString() ?? '';
    _salonType = (p['salonType']?.toString().isNotEmpty == true) ? p['salonType'].toString() : null;
    _designation = (p['designation']?.toString().isNotEmpty == true) ? p['designation'].toString() : null;
    _address.text = p['address']?.toString() ?? '';
    _city.text = p['city']?.toString() ?? '';
    _state = _pickOrOther(p['state']?.toString() ?? '', GlowCatalog.indianStates, _stateOther);
    if ((_state ?? '').isEmpty) _state = null;
    _pincode.text = p['pincode']?.toString() ?? '';
    _lat = p['latitude'] is num ? (p['latitude'] as num).toDouble() : double.tryParse('${p['latitude'] ?? ''}');
    _lng = p['longitude'] is num ? (p['longitude'] as num).toDouble() : double.tryParse('${p['longitude'] ?? ''}');
    if (_lat != null && _lng != null) {
      _mapLocation.text = 'https://maps.google.com/?q=$_lat,$_lng';
    }
    _categories
      ..clear()
      ..addAll(GlowCatalog.splitCsv(p['categoriesOffered']));
    _audience
      ..clear()
      ..addAll(GlowCatalog.splitCsv(p['audience']));
    _facilities
      ..clear()
      ..addAll(GlowCatalog.splitCsv(p['facilities']));
    _days
      ..clear()
      ..addAll(GlowCatalog.splitCsv(p['openDays']).map((e) => e.toUpperCase()));
    _blockedDates
      ..clear()
      ..addAll(GlowCatalog.splitCsv(p['blockedDates']));
    _doorService = p['doorService'] == true;
    _femaleStaff = p['femaleStaff'] == true;
    _openTime = GlowCatalog.parseTime(p['openTime']?.toString());
    _closeTime = GlowCatalog.parseTime(p['closeTime']?.toString());
    _breakStart = GlowCatalog.parseTime(p['breakStart']?.toString());
    _breakEnd = GlowCatalog.parseTime(p['breakEnd']?.toString());
    _bio.text = p['bio']?.toString() ?? '';
    _hygiene.text = p['hygieneNotes']?.toString() ?? '';
    _upi.text = p['upiId']?.toString() ?? '';
    _bank.text = p['bankDetails']?.toString() ?? '';
    BankDetailsSection.populateFromProfile(
      profile: p,
      accountHolderController: _accountHolder,
      accountNumberController: _accountNumber,
      confirmAccountNumberController: _confirmAccountNumber,
      ifscController: _ifsc,
      bankNameController: _bankName,
      branchNameController: _branchName,
      upiController: _upi,
      setAccountType: (t) => setState(() => _accountType = t),
    );
    final firstName = p['firstServiceName']?.toString() ?? '';
    _hasFirstService = firstName.isNotEmpty;
    if (firstName.isNotEmpty) _serviceName.text = firstName;
    if (p['firstServiceCategory'] != null) {
      _serviceCategory = GlowCatalog.byCode(p['firstServiceCategory']?.toString())?.code ?? _serviceCategory;
    }
    if (p['firstServiceDuration'] is num) _duration = (p['firstServiceDuration'] as num).toInt();
    if (p['firstServiceBuffer'] is num) _buffer = (p['firstServiceBuffer'] as num).toInt();
    if (p['firstServicePrice'] != null) _servicePrice.text = '${p['firstServicePrice']}';
    if (p['firstServiceMode']?.toString().isNotEmpty == true) {
      _serviceMode = p['firstServiceMode'].toString().toUpperCase();
    }
  }

  String get _resolvedState =>
      _state == 'Other' ? _stateOther.text.trim() : (_state ?? '').trim();

  Map<String, dynamic> _profileBody() => {
        'name': _name.text.trim(),
        'salonType': _salonType,
        'contactPerson': _contact.text.trim(),
        'designation': _designation,
        'phone': _phone.text.trim(),
        'whatsappNumber': _whatsapp.text.trim(),
        'establishedYear': int.tryParse(_year.text.trim()),
        'address': _address.text.trim(),
        'city': _city.text.trim(),
        'state': _resolvedState,
        'pincode': _pincode.text.trim(),
        if (_lat != null) 'latitude': _lat,
        if (_lng != null) 'longitude': _lng,
        'categoriesOffered': _categories.toList(),
        'audience': _audience.join(','),
        'doorService': _doorService,
        'femaleStaff': _femaleStaff,
        'facilities': _facilities.toList(),
        'openDays': _days.toList(),
        'openTime': _openTime == null ? '' : GlowCatalog.formatTime(_openTime!),
        'closeTime': _closeTime == null ? '' : GlowCatalog.formatTime(_closeTime!),
        'breakStart': _breakStart == null ? '' : GlowCatalog.formatTime(_breakStart!),
        'breakEnd': _breakEnd == null ? '' : GlowCatalog.formatTime(_breakEnd!),
        'blockedDates': _blockedDates.join(','),
        'bio': _bio.text.trim(),
        'hygieneNotes': _hygiene.text.trim(),
        'upiId': _upi.text.trim(),
        ...BankDetailsSection.buildPayload(
          accountHolder: _accountHolder.text,
          accountNumber: _accountNumber.text,
          ifsc: _ifsc.text,
          bankName: _bankName.text,
          branch: _branchName.text,
          accountType: _accountType,
          upiId: _upi.text,
        ),
        if (!_hasFirstService && _serviceName.text.trim().isNotEmpty) ...{
          'firstServiceName': _serviceName.text.trim(),
          'firstServiceCategory': _serviceCategory,
          'firstServiceDuration': _duration,
          'firstServiceBuffer': _buffer,
          'firstServicePrice': double.tryParse(_servicePrice.text.trim()) ?? GlowCatalog.defaultPrice(_serviceCategory ?? 'HAIR'),
          'firstServiceMode': _serviceMode,
        },
      };

  String? _validate({bool forSubmit = false}) {
    if (_name.text.trim().isEmpty) return '1.1 Salon name is required';
    if ((_salonType ?? '').isEmpty) return '1.2 Salon type is required';
    if (!RegExp(r'^\d{10}$').hasMatch(_phone.text.trim())) return '1.4 Official phone must be 10 digits';
    final yrStr = _year.text.trim();
    if (yrStr.isNotEmpty) {
      final yr = int.tryParse(yrStr);
      final currentYr = DateTime.now().year;
      if (yr == null || yr < 1850 || yr > currentYr) return '1.6 Established year must be between 1850 and $currentYr';
    }
    if (_address.text.trim().isEmpty) return '2.1 Landmark / address is required';
    if (_city.text.trim().isEmpty) return '2.3 City is required';
    if (_resolvedState.isEmpty) return '2.4 State is required';
    if (!RegExp(r'^\d{6}$').hasMatch(_pincode.text.trim())) return '2.5 Pincode must be 6 digits';
    final bankErr = BankDetailsSection.validateBankDetails(
      accountHolderController: _accountHolder,
      accountNumberController: _accountNumber,
      confirmAccountNumberController: _confirmAccountNumber,
      ifscController: _ifsc,
      bankNameController: _bankName,
      branchNameController: _branchName,
      upiController: _upi,
    );
    if (bankErr != null) return '9. $bankErr';
    if (_categories.isEmpty) return '3.1 Select at least one category';
    if (_audience.isEmpty) return '4.1 Select who we serve';
    if (_days.isEmpty) return '6.1 Select open days';
    if (_openTime == null) return '6.2 Open time is required';
    if (_closeTime == null) return '6.3 Close time is required';
    if (_bio.text.trim().isEmpty) return '7.1 About the salon is required';
    if (forSubmit && !_hasFirstService && _serviceName.text.trim().isEmpty) {
      return '8. Add at least one service';
    }
    return null;
  }

  void _finish() {
    if (!mounted) return;
    if (widget.onFinished != null) {
      widget.onFinished!(context);
    } else {
      Navigator.of(context).pushAndRemoveUntil(
        MaterialPageRoute(builder: (_) => const GlowSalonDashboardScreen()),
        (_) => false,
      );
    }
  }

  Future<void> _saveProfile() async {
    final err = _validate();
    if (err != null) {
      setState(() => _error = err);
      return;
    }
    setState(() {
      _saving = true;
      _error = null;
    });
    try {
      await ActionFeedback.run(
        context,
        loadingLabel: 'Saving…',
        doneLabel: 'Saved',
        action: () async {
          final body = _profileBody();
          body['submitForVerification'] = true;
          final res = await _svc.updateSalonProfile(body);
          if (res['success'] != true) {
            throw Exception(res['error']?.toString() ?? 'Failed to save profile');
          }
          _applyProfile(Map<String, dynamic>.from(res));
        },
      );
      if (mounted) _finish();
    } catch (e) {
      if (mounted) setState(() => _error = e.toString().replaceFirst('Exception: ', ''));
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  Future<void> _submit() async {
    final err = _validate(forSubmit: true);
    if (err != null) {
      setState(() => _error = err);
      return;
    }
    setState(() {
      _submitting = true;
      _error = null;
    });
    try {
      await ActionFeedback.run(
        context,
        loadingLabel: 'Submitting…',
        doneLabel: 'Submitted',
        action: () async {
          final body = _profileBody();
          body['submitForVerification'] = true;
          final saveRes = await _svc.updateSalonProfile(body);
          if (saveRes['success'] == true) _applyProfile(Map<String, dynamic>.from(saveRes));
          final currentStatus = (_profile['partnerProfileStatus'] ?? '').toString().toUpperCase();
          if (currentStatus != 'PENDING_ADMIN_APPROVAL' && _profile['canSubmitForVerification'] != true) {
            throw Exception('Complete all mandatory fields before submitting');
          }
          final res = await _svc.submitSalonVerification();
          if (res['success'] != true) {
            throw Exception(res['error']?.toString() ?? 'Submit failed');
          }
          await _load();
        },
      );
      if (!mounted) return;
      await showVerificationSubmittedSheet(context);
      if (!mounted) return;
      _finish();
    } catch (e) {
      if (mounted) setState(() => _error = e.toString().replaceFirst('Exception: ', ''));
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  Future<void> _pickClock(void Function(TimeOfDay t) apply, TimeOfDay? current) async {
    final picked = await showTimePicker(context: context, initialTime: current ?? const TimeOfDay(hour: 10, minute: 0));
    if (picked != null) setState(() => apply(picked));
  }

  Future<void> _addBlockedDate() async {
    final picked = await showDatePicker(
      context: context,
      initialDate: DateTime.now().add(const Duration(days: 1)),
      firstDate: DateTime.now(),
      lastDate: DateTime.now().add(const Duration(days: 365)),
    );
    if (picked == null) return;
    final key = '${picked.year}-${picked.month.toString().padLeft(2, '0')}-${picked.day.toString().padLeft(2, '0')}';
    setState(() => _blockedDates.add(key));
  }

  String _mediaUrl(String? path) {
    if (path == null || path.isEmpty) return '';
    if (path.startsWith('http')) return path;
    try {
      final base = context.read<AuthState>().api.baseUrl;
      return path.startsWith('/') ? '$base$path' : '$base/$path';
    } catch (_) {
      return path;
    }
  }

  Future<void> _pickAndUploadGalleryPhotos() async {
    List<String> paths = [];
    try {
      final imgs = await ImagePicker().pickMultiImage(imageQuality: 80);
      if (imgs.isNotEmpty) {
        paths = imgs.map((e) => e.path).toList();
      }
    } catch (_) {}
    if (paths.isEmpty) {
      try {
        final img = await ImagePicker().pickImage(source: ImageSource.gallery, imageQuality: 80);
        if (img != null && img.path.isNotEmpty) {
          paths = [img.path];
        }
      } catch (_) {}
    }
    if (paths.isEmpty) {
      try {
        final result = await FilePicker.platform.pickFiles(type: FileType.image, allowMultiple: true);
        if (result != null && result.files.isNotEmpty) {
          paths = result.files.where((f) => f.path != null).map((f) => f.path!).toList();
        }
      } catch (_) {}
    }
    if (paths.isEmpty) return;

    setState(() {
      _uploadingGallery = true;
      _error = null;
    });
    try {
      final res = await _svc.uploadPhotos(galleryPaths: paths);
      if (!mounted) return;
      if (res['success'] == true) {
        await _load();
      } else {
        setState(() => _error = res['error']?.toString() ?? 'Gallery upload failed');
      }
    } catch (e) {
      if (mounted) setState(() => _error = '$e');
    } finally {
      if (mounted) setState(() => _uploadingGallery = false);
    }
  }

  Future<void> _deleteGalleryPhoto(String photoUrl) async {
    final confirm = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Delete Photo'),
        content: const Text('Are you sure you want to remove this photo from your gallery?'),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Cancel')),
          FilledButton(
            style: FilledButton.styleFrom(backgroundColor: const Color(0xFFE11D48)),
            onPressed: () => Navigator.pop(ctx, true),
            child: const Text('Delete'),
          ),
        ],
      ),
    );
    if (confirm != true) return;

    setState(() {
      _uploadingGallery = true;
      _error = null;
    });
    try {
      final res = await _svc.deleteGalleryPhoto(photoUrl);
      if (!mounted) return;
      if (res['success'] == true) {
        if (_profile['galleryPhotos'] is List) {
          (_profile['galleryPhotos'] as List).removeWhere((e) => e.toString() == photoUrl);
        }
        await _load();
      } else {
        setState(() => _error = res['error']?.toString() ?? 'Failed to delete photo');
      }
    } catch (e) {
      if (mounted) setState(() => _error = '$e');
    } finally {
      if (mounted) setState(() => _uploadingGallery = false);
    }
  }

  Future<void> _uploadFile({required String kind}) async {
    String? path;
    try {
      final img = await ImagePicker().pickImage(source: ImageSource.gallery, imageQuality: 80);
      path = img?.path;
    } catch (_) {}
    path ??= (await FilePicker.platform.pickFiles(type: FileType.image))?.files.single.path;
    if (path == null || path.isEmpty) return;
    setState(() {
      if (kind == 'photo') _uploadingPhoto = true;
      if (kind == 'gallery') _uploadingGallery = true;
    });
    try {
      final res = await _svc.uploadPhotos(
        profilePath: kind == 'photo' ? path : null,
        galleryPath: kind == 'gallery' ? path : null,
      );
      if (!mounted) return;
      if (res['success'] == true) {
        await _load();
      } else {
        setState(() => _error = res['error']?.toString() ?? 'Upload failed');
      }
    } finally {
      if (mounted) {
        setState(() {
          _uploadingPhoto = false;
          _uploadingGallery = false;
        });
      }
    }
  }


  void _skip() => ProfileCompletionActions.skip(context, widget.onFinished);

  @override
  Widget build(BuildContext context) {
    final pct = (_profile['profileCompletionPct'] is num) ? (_profile['profileCompletionPct'] as num).toDouble() : 0.0;
    final statusLabel = _profile['partnerProfileStatusLabel']?.toString() ?? 'Pending';
    final missing = GlowCatalog.splitCsv(_profile['missingItems']);
    final guidance = _profile['nextStepGuidance']?.toString();
    final canSubmit = _profile['canSubmitForVerification'] == true;

    return Scaffold(
      backgroundColor: const Color(0xFFF8FAFC),
      appBar: FdfAppBar(
        backgroundColor: Colors.white,
        foregroundColor: GlowSalonProfileCompletionScreen.navy,
        title: const Text('Complete Salon Profile', maxLines: 1, overflow: TextOverflow.ellipsis, style: TextStyle(fontWeight: FontWeight.w700)),
      actions: ProfileCompletionActions.appBar(
        onSkip: _loading ? null : _skip,
        onSave: (_loading || _saving) ? null : _saveProfile,
        saving: _saving,
      ),
      ),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : ListView(
              padding: const EdgeInsets.fromLTRB(16, 12, 16, 40),
              children: [
                if (_error != null) ...[
                  Text(_error!, style: const TextStyle(color: Colors.red)),
                  const SizedBox(height: 8),
                ],
                ProfileCompletionCard(
                  percent: pct,
                  statusLabel: statusLabel,
                  hint: ProfileCompletionCard.hintFromMissing(missing, guidance: guidance),
                  actionLabel: '',
                  onAction: () {},
                  showActionButton: false,
                  trailing: missing.isEmpty
                      ? null
                      : Wrap(
                          spacing: 6,
                          runSpacing: 6,
                          children: missing
                              .map((m) => Chip(
                                    label: Text(m, style: const TextStyle(fontSize: 12)),
                                    backgroundColor: const Color(0xFFFFF7ED),
                                  ))
                              .toList(),
                        ),
                ),
                const SizedBox(height: 12),
                FilledButton(
                  onPressed: (_submitting || (!canSubmit && _profile['partnerProfileStatus'] != 'READY_FOR_VERIFICATION' && _profile['partnerProfileStatus'] != 'PENDING_ADMIN_APPROVAL')) ? null : _submit,
                  style: FilledButton.styleFrom(
                    backgroundColor: GlowSalonProfileCompletionScreen.primary,
                    minimumSize: const Size.fromHeight(48),
                  ),
                  child: _submitting
                      ? const SizedBox(width: 20, height: 20, child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white))
                      : Text(canSubmit ? 'Submit for Verification' : 'Complete required items to submit'),
                ),
                const SizedBox(height: 16),
                _uploadTile('Profile photo', _profile['profileImageUrl']?.toString(), _uploadingPhoto, () => _uploadFile(kind: 'photo')),
                const SizedBox(height: 12),
                _section('1', 'Salon identity', [
                  _field(_name, '1.1', 'Salon name', required: true),
                  _dropdown(
                    number: '1.2',
                    label: 'Salon type',
                    value: _salonType,
                    options: GlowCatalog.salonTypes,
                    required: true,
                    onChanged: (v) => setState(() => _salonType = v),
                  ),
                  _dropdown(
                    number: '1.3',
                    label: 'Designation',
                    value: _designation,
                    options: GlowCatalog.designations,
                    onChanged: (v) => setState(() => _designation = v),
                  ),
                  _field(_phone, '1.4', 'Official phone', required: true, keyboardType: TextInputType.phone, maxLength: 10, inputFormatters: [FilteringTextInputFormatter.digitsOnly]),
                  _field(_whatsapp, '1.5', 'WhatsApp', keyboardType: TextInputType.phone, maxLength: 10, inputFormatters: [FilteringTextInputFormatter.digitsOnly]),
                  _field(_year, '1.6', 'Year started', keyboardType: TextInputType.number, maxLength: 4, inputFormatters: [FilteringTextInputFormatter.digitsOnly]),
                ]),
                _section('2', 'Location', [
                  _field(_address, '2.1', 'Landmark / address', required: true),
                  _field(_city, '2.3', 'City', required: true),
                  _dropdown(number: '2.4', label: 'State', value: _state, options: GlowCatalog.indianStates, required: true, onChanged: (v) => setState(() => _state = v)),
                  if (_state == 'Other') _field(_stateOther, '2.4', 'Enter state', required: true),
                  _field(_pincode, '2.5', 'Pincode', required: true, keyboardType: TextInputType.number, maxLength: 6, inputFormatters: [FilteringTextInputFormatter.digitsOnly]),
                  _field(_mapLocation, '2.6', 'Google Maps location', hint: 'Paste Maps link (optional)'),
                  const SizedBox(height: 8),
                  ProfileLocationPicker(
                    lat: _lat,
                    lng: _lng,
                    mapLinkController: _mapLocation,
                    pinLabel: '2.7 Pin salon on map',
                    onPinned: (lat, lng) => setState(() {
                      _lat = lat;
                      _lng = lng;
                    }),
                    onError: (msg) => setState(() => _error = msg),
                  ),
                ]),
                _section('3', 'Categories', [
                  const Text('3.1 Services you offer *', style: TextStyle(fontSize: 13, color: Color(0xFF64748B))),
                  const SizedBox(height: 8),
                  Wrap(
                    spacing: 8,
                    runSpacing: 8,
                    children: GlowCatalog.categories.map((c) {
                      final on = _categories.contains(c.code);
                      return FilterChip(
                        avatar: Icon(c.icon, size: 16),
                        label: Text(c.label),
                        selected: on,
                        onSelected: (v) => setState(() {
                          if (v) {
                            _categories.add(c.code);
                          } else {
                            _categories.remove(c.code);
                          }
                        }),
                      );
                    }).toList(),
                  ),
                ]),
                _section('4', 'Who we serve', [
                  const Text('4.1 Audience *', style: TextStyle(fontSize: 13, color: Color(0xFF64748B))),
                  const SizedBox(height: 8),
                  _chips(GlowCatalog.audiences, _audience),
                  SwitchListTile(
                    contentPadding: EdgeInsets.zero,
                    title: const Text('4.2 Door / home service'),
                    value: _doorService,
                    onChanged: (v) => setState(() => _doorService = v),
                  ),
                  SwitchListTile(
                    contentPadding: EdgeInsets.zero,
                    title: const Text('4.3 Female staff available'),
                    value: _femaleStaff,
                    onChanged: (v) => setState(() => _femaleStaff = v),
                  ),
                ]),
                _section('5', 'Facilities', [
                  const Text('5.1 Amenities', style: TextStyle(fontSize: 13, color: Color(0xFF64748B))),
                  const SizedBox(height: 8),
                  _chips(GlowCatalog.facilities, _facilities),
                ]),
                _section('6', 'Hours & calendar', [
                  const Text('6.1 Open days *', style: TextStyle(fontSize: 13, color: Color(0xFF64748B))),
                  const SizedBox(height: 8),
                  Wrap(
                    spacing: 8,
                    children: GlowCatalog.days.map((d) {
                      final on = _days.contains(d);
                      return FilterChip(
                        label: Text(d.substring(0, 3)),
                        selected: on,
                        onSelected: (v) => setState(() {
                          if (v) {
                            _days.add(d);
                          } else {
                            _days.remove(d);
                          }
                        }),
                      );
                    }).toList(),
                  ),
                  const SizedBox(height: 10),
                  _timeTile('6.2 Open time *', _openTime, (t) => _openTime = t),
                  _timeTile('6.3 Close time *', _closeTime, (t) => _closeTime = t),
                  _timeTile('6.4 Break start', _breakStart, (t) => _breakStart = t),
                  _timeTile('6.5 Break end', _breakEnd, (t) => _breakEnd = t),
                  const SizedBox(height: 8),
                  OutlinedButton.icon(onPressed: _addBlockedDate, icon: const Icon(Icons.event_busy), label: const Text('6.6 Add leave / blocked date')),
                  if (_blockedDates.isNotEmpty)
                    Wrap(
                      spacing: 6,
                      children: _blockedDates
                          .map((d) => InputChip(label: Text(d), onDeleted: () => setState(() => _blockedDates.remove(d))))
                          .toList(),
                    ),
                ]),
                _section('7', 'About the salon', [
                  _field(_bio, '7.1', 'About', required: true, maxLines: 4),
                  _field(_hygiene, '7.2', 'Hygiene & safety notes', maxLines: 2),
                ]),
                _section('8', 'First service', [
                  Text(
                    _hasFirstService
                        ? 'You already have a service. Add more from the Services tab after approval.'
                        : 'Add at least one service to submit.',
                    style: const TextStyle(color: Color(0xFF64748B), fontSize: 13),
                  ),
                  if (!_hasFirstService) ...[
                    const SizedBox(height: 10),
                    _field(_serviceName, '8.1', 'Service name', required: true),
                    _dropdown(
                      number: '8.2',
                      label: 'Category',
                      value: GlowCatalog.labelFor(_serviceCategory),
                      options: GlowCatalog.categories.map((c) => c.label).toList(),
                      required: true,
                      onChanged: (v) {
                        final match = GlowCatalog.categories.where((c) => c.label == v);
                        setState(() {
                          _serviceCategory = match.isEmpty ? 'HAIR' : match.first.code;
                          if (_serviceName.text.trim().isEmpty) {
                            _servicePrice.text = '${GlowCatalog.defaultPrice(_serviceCategory!)}';
                            _duration = GlowCatalog.defaultDuration(_serviceCategory!);
                          }
                        });
                      },
                    ),
                    _dropdown(
                      number: '8.3',
                      label: 'Duration (minutes)',
                      value: '$_duration',
                      options: GlowCatalog.durations.map((e) => '$e').toList(),
                      required: true,
                      onChanged: (v) => setState(() => _duration = int.tryParse(v ?? '30') ?? 30),
                    ),
                    _dropdown(
                      number: '8.4',
                      label: 'Buffer (minutes)',
                      value: '$_buffer',
                      options: GlowCatalog.buffers.map((e) => '$e').toList(),
                      onChanged: (v) => setState(() => _buffer = int.tryParse(v ?? '10') ?? 10),
                    ),
                    _field(_servicePrice, '8.5', 'Price (₹)', required: true, keyboardType: TextInputType.number),
                    _dropdown(
                      number: '8.6',
                      label: 'Mode',
                      value: _serviceMode,
                      options: GlowCatalog.serviceModes,
                      required: true,
                      onChanged: (v) => setState(() => _serviceMode = v ?? 'SALON'),
                    ),
                  ],
                ]),
                BankDetailsSection(
                  accountHolderController: _accountHolder,
                  accountNumberController: _accountNumber,
                  confirmAccountNumberController: _confirmAccountNumber,
                  ifscController: _ifsc,
                  bankNameController: _bankName,
                  branchNameController: _branchName,
                  upiController: _upi,
                  accountType: _accountType,
                  onAccountTypeChanged: (t) => setState(() => _accountType = t),
                  sectionNumber: '9',
                ),
                _section('10', 'Documents (optional)', [
                  const Text('Certificates are optional. You can add them later.', style: TextStyle(color: Color(0xFF64748B), fontSize: 13)),
                ]),
                _section('11', 'Salon gallery photos (optional)', [
                  const Text('Interior, chair, and storefront photos help clients choose you. You can upload multiple photos and manage them anytime.',
                      style: TextStyle(color: Color(0xFF64748B), fontSize: 13)),
                  const SizedBox(height: 12),
                  Builder(builder: (ctx) {
                    final photos = (_profile['galleryPhotos'] is List)
                        ? (_profile['galleryPhotos'] as List).map((e) => e.toString()).where((e) => e.isNotEmpty).toList()
                        : <String>[];
                    return Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        if (photos.isNotEmpty) ...[
                          GridView.builder(
                            shrinkWrap: true,
                            physics: const NeverScrollableScrollPhysics(),
                            itemCount: photos.length,
                            gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
                              crossAxisCount: 3,
                              crossAxisSpacing: 10,
                              mainAxisSpacing: 10,
                              childAspectRatio: 1.0,
                            ),
                            itemBuilder: (ctx, idx) {
                              final p = photos[idx];
                              final url = _mediaUrl(p);
                              return Stack(
                                fit: StackFit.expand,
                                children: [
                                  ClipRRect(
                                    borderRadius: BorderRadius.circular(10),
                                    child: url.isNotEmpty
                                        ? Image.network(
                                            url,
                                            fit: BoxFit.cover,
                                            errorBuilder: (_, __, ___) => Container(
                                              color: Colors.grey.shade200,
                                              child: const Icon(Icons.broken_image, color: Colors.grey),
                                            ),
                                          )
                                        : Container(color: Colors.grey.shade200),
                                  ),
                                  Positioned(
                                    top: 4,
                                    right: 4,
                                    child: InkWell(
                                      onTap: _uploadingGallery ? null : () => _deleteGalleryPhoto(p),
                                      borderRadius: BorderRadius.circular(16),
                                      child: Container(
                                        padding: const EdgeInsets.all(4),
                                        decoration: const BoxDecoration(
                                          color: Color(0xFFBE123C),
                                          shape: BoxShape.circle,
                                        ),
                                        child: const Icon(Icons.delete_outline, size: 16, color: Colors.white),
                                      ),
                                    ),
                                  ),
                                ],
                              );
                            },
                          ),
                          const SizedBox(height: 12),
                        ] else ...[
                          Container(
                            width: double.infinity,
                            padding: const EdgeInsets.symmetric(vertical: 24, horizontal: 16),
                            decoration: BoxDecoration(
                              color: const Color(0xFFF8FAFC),
                              borderRadius: BorderRadius.circular(12),
                              border: Border.all(color: const Color(0xFFE2E8F0)),
                            ),
                            child: Column(
                              children: const [
                                Icon(Icons.photo_library_outlined, size: 36, color: Color(0xFF94A3B8)),
                                SizedBox(height: 8),
                                Text('No gallery photos uploaded yet',
                                    style: TextStyle(fontWeight: FontWeight.w600, color: Color(0xFF475569))),
                                SizedBox(height: 4),
                                Text('Tap Add Photos to select multiple images from your device',
                                    style: TextStyle(fontSize: 12, color: Color(0xFF94A3B8)),
                                    textAlign: TextAlign.center),
                              ],
                            ),
                          ),
                          const SizedBox(height: 12),
                        ],
                        OutlinedButton.icon(
                          onPressed: _uploadingGallery ? null : _pickAndUploadGalleryPhotos,
                          icon: _uploadingGallery
                              ? const SizedBox(width: 18, height: 18, child: CircularProgressIndicator(strokeWidth: 2))
                              : const Icon(Icons.add_photo_alternate_outlined),
                          label: Text(photos.isEmpty ? 'Add Photos' : 'Add More Photos (${photos.length} uploaded)'),
                          style: OutlinedButton.styleFrom(
                            minimumSize: const Size.fromHeight(46),
                            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
                          ),
                        ),
                      ],
                    );
                  }),
                ]),
                const SizedBox(height: 8),
                FilledButton(
                  onPressed: _saving ? null : _saveProfile,
                  child: _saving
                      ? const CircularProgressIndicator(strokeWidth: 2, color: Colors.white)
                      : const Text('Save Profile'),
                ),
              ],
            ),
    );
  }

  Widget _section(String number, String title, List<Widget> children) {
    return Card(
      margin: const EdgeInsets.only(bottom: 12),
      child: Padding(
        padding: const EdgeInsets.all(14),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Text('$number. $title', style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 16)),
            const SizedBox(height: 12),
            ...children,
          ],
        ),
      ),
    );
  }

  Widget _field(
    TextEditingController controller,
    String number,
    String label, {
    TextInputType? keyboardType,
    int maxLines = 1,
    String? hint,
    bool required = false,
    int? maxLength,
    List<TextInputFormatter>? inputFormatters,
  }) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 10),
      child: TextField(
        controller: controller,
        keyboardType: keyboardType,
        maxLines: maxLines,
        maxLength: maxLength,
        inputFormatters: inputFormatters,
        decoration: InputDecoration(
          labelText: '$number $label${required ? ' *' : ''}',
          hintText: hint,
          helperText: ProfileFieldHelper.instructionForField(label: label, hint: hint, required: required),
          helperMaxLines: 2,
          counterText: maxLength != null ? '' : null,
          border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
          filled: true,
          fillColor: Colors.white,
        ),
      ),
    );
  }

  Widget _dropdown({
    required String number,
    required String label,
    required String? value,
    required List<String> options,
    required ValueChanged<String?> onChanged,
    bool required = false,
  }) {
    final items = [...options];
    if (value != null && value.isNotEmpty && !items.contains(value)) items.add(value);
    return Padding(
      padding: const EdgeInsets.only(bottom: 10),
      child: DropdownButtonFormField<String>(
        initialValue: value != null && items.contains(value) ? value : null,
        decoration: InputDecoration(
          labelText: '$number $label${required ? ' *' : ''}',
          helperText: ProfileFieldHelper.instructionForField(label: label, required: required),
          helperMaxLines: 2,
          border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
          filled: true,
          fillColor: Colors.white,
        ),
        items: items.map((o) => DropdownMenuItem(value: o, child: Text(o))).toList(),
        onChanged: onChanged,
      ),
    );
  }

  Widget _chips(List<String> options, Set<String> selected) {
    return Wrap(
      spacing: 8,
      runSpacing: 8,
      children: options.map((item) {
        final on = selected.contains(item);
        return FilterChip(
          label: Text(item),
          selected: on,
          onSelected: (v) => setState(() {
            if (v) {
              selected.add(item);
            } else {
              selected.remove(item);
            }
          }),
        );
      }).toList(),
    );
  }

  Widget _timeTile(String label, TimeOfDay? value, void Function(TimeOfDay t) apply) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 8),
      child: ListTile(
        contentPadding: EdgeInsets.zero,
        title: Text(label),
        subtitle: Text(value == null ? 'Tap to pick' : GlowCatalog.formatTime(value)),
        trailing: const Icon(Icons.schedule),
        onTap: () => _pickClock(apply, value),
      ),
    );
  }

  Widget _uploadTile(String title, String? path, bool loading, VoidCallback onTap) {
    final uploaded = path != null && path.trim().isNotEmpty;
    return ListTile(
      contentPadding: EdgeInsets.zero,
      leading: loading
          ? const SizedBox(width: 24, height: 24, child: CircularProgressIndicator(strokeWidth: 2))
          : Icon(uploaded ? Icons.check_circle : Icons.upload_file, color: ModuleTheme.primary),
      title: Text(title, style: const TextStyle(fontWeight: FontWeight.w700)),
      subtitle: Text(uploaded ? 'Uploaded' : 'JPG or PNG · optional'),
      trailing: const Icon(Icons.chevron_right),
      onTap: loading ? null : onTap,
    );
  }
}
