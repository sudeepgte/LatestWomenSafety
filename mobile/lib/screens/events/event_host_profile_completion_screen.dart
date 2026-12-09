import 'package:file_picker/file_picker.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:image_picker/image_picker.dart';
import 'package:provider/provider.dart';
import '../../widgets/fdf_app_bar.dart';

import '../../config/women_event_catalog.dart';
import '../../services/auth_state.dart';
import '../../widgets/pincode_address.dart';
import '../../services/event_host_auth_service.dart';
import '../../widgets/bank_details_form.dart';
import '../../widgets/module_theme.dart';
import '../../widgets/profile_completion_actions.dart';
import '../../widgets/profile_completion_helpers.dart';
import '../../widgets/profile_location_picker.dart';
import '../../widgets/registration_form_kit.dart';
import '../../widgets/ux_feedback.dart';
import 'event_host_dashboard_screen.dart';

class EventHostProfileCompletionScreen extends StatefulWidget {
  const EventHostProfileCompletionScreen({super.key, this.onFinished});

  final void Function(BuildContext context)? onFinished;

  static const Color primary = Color(0xFFF43F5E);
  static const Color navy = Color(0xFF0F172A);

  @override
  State<EventHostProfileCompletionScreen> createState() =>
      _EventHostProfileCompletionScreenState();
}

class _EventHostProfileCompletionScreenState
    extends State<EventHostProfileCompletionScreen> {
  final _name = TextEditingController();
  final _orgName = TextEditingController();
  final _phone = TextEditingController();
  final _whatsapp = TextEditingController();
  final _years = TextEditingController();
  final _address = TextEditingController();
  final _city = TextEditingController();
  final _stateOther = TextEditingController();
  final _pincode = TextEditingController();
  final _mapLocation = TextEditingController();
  final _bio = TextEditingController();
  final _upi = TextEditingController();
  final _bank = TextEditingController();
  final _accountHolder = TextEditingController();
  final _accountNumber = TextEditingController();
  final _confirmAccountNumber = TextEditingController();
  final _ifsc = TextEditingController();
  final _bankName = TextEditingController();
  final _branchName = TextEditingController();
  String _accountType = 'Savings';
  final _rate = TextEditingController(text: '500');
  final _credential = TextEditingController();

  String? _designation;
  String? _state;
  String? _sessionMode;
  int _duration = 60;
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
  double? _lat;
  double? _lng;

  bool _loading = true;
  bool _saving = false;
  bool _submitting = false;
  bool _uploadingPhoto = false;
  bool _uploadingLogo = false;
  bool _uploadingDoc = false;
  bool _uploadingGallery = false;
  String? _error;
  Map<String, dynamic> _profile = {};

  EventHostAuthService get _svc =>
      EventHostAuthService(context.read<AuthState>().api);

  @override
  void initState() {
    super.initState();
    for (final c in [_name, _orgName, _phone, _city, _bio, _years, _address, _stateOther]) {
      c.addListener(_onPreviewChanged);
    }
    bindPincodeAddress(context: context, pincode: _pincode, address: _address);
    _load();
  }

  void _onPreviewChanged() {
    if (mounted) setState(() {});
  }

  @override
  void dispose() {
    for (final c in [_name, _orgName, _phone, _city, _bio, _years, _address, _stateOther]) {
      c.removeListener(_onPreviewChanged);
    }
    for (final c in [
      _name, _orgName, _phone, _whatsapp, _years, _address, _city, _stateOther,
      _pincode, _mapLocation, _bio, _upi, _bank, _accountHolder, _accountNumber,
      _confirmAccountNumber, _ifsc, _bankName, _branchName, _rate, _credential,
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
    final res = await _svc.profile();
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
    _name.text = p['fullName']?.toString() ?? '';
    _orgName.text = p['organizerName']?.toString() ?? '';
    _phone.text = (p['phone']?.toString().isNotEmpty == true)
        ? p['phone'].toString()
        : (p['hostContact']?.toString() ?? '');
    _whatsapp.text = p['whatsappNumber']?.toString() ?? '';
    _years.text = (p['experienceYears'] ?? p['yearsExperience'])?.toString() ?? '';
    _credential.text = p['credentialNumber']?.toString() ?? p['barCouncilId']?.toString() ?? '';
    _designation = (p['designation']?.toString().isNotEmpty == true)
        ? p['designation'].toString()
        : ((p['organizerType']?.toString().isNotEmpty == true) ? p['organizerType'].toString() : null);
    _address.text = p['address']?.toString() ?? p['officeAddress']?.toString() ?? '';
    _city.text = p['city']?.toString() ?? '';
    _state = _pickOrOther(p['state']?.toString() ?? '', WomenEventCatalog.indianStates, _stateOther);
    if ((_state ?? '').isEmpty) _state = null;
    _pincode.text = p['pincode']?.toString() ?? '';
    _lat = p['latitude'] is num ? (p['latitude'] as num).toDouble() : double.tryParse('${p['latitude'] ?? ''}');
    _lng = p['longitude'] is num ? (p['longitude'] as num).toDouble() : double.tryParse('${p['longitude'] ?? ''}');
    if (_lat != null && _lng != null) {
      _mapLocation.text = 'https://maps.google.com/?q=$_lat,$_lng';
    }
    _categories
      ..clear()
      ..addAll(WomenEventCatalog.splitCsv(p['expertise'] ?? p['categoriesOffered'] ?? p['eventCategories']));
    _audience
      ..clear()
      ..addAll(WomenEventCatalog.splitCsv(p['audience']));
    _facilities
      ..clear()
      ..addAll(WomenEventCatalog.splitCsv(p['facilities']));
    _days
      ..clear()
      ..addAll(WomenEventCatalog.splitCsv(p['openDays']));
    _blockedDates
      ..clear()
      ..addAll(WomenEventCatalog.splitCsv(p['blockedDates']));
    _doorService = p['doorService'] == true || p['doorService']?.toString() == 'true';
    _openTime = WomenEventCatalog.parseTime(p['openTime']?.toString());
    _closeTime = WomenEventCatalog.parseTime(p['closeTime']?.toString());
    _breakStart = WomenEventCatalog.parseTime(p['breakStart']?.toString());
    _breakEnd = WomenEventCatalog.parseTime(p['breakEnd']?.toString());
    _bio.text = p['bio']?.toString() ?? p['hostBio']?.toString() ?? '';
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
    if (p['typicalPrice'] != null) {
      _rate.text = '${p['typicalPrice']}';
    }
    _duration = p['durationMinutes'] is num
        ? (p['durationMinutes'] as num).toInt()
        : (int.tryParse('${p['durationMinutes']}') ?? 60);
    _buffer = p['bufferMinutes'] is num
        ? (p['bufferMinutes'] as num).toInt()
        : (int.tryParse('${p['bufferMinutes']}') ?? 10);
    _sessionMode = p['sessionMode']?.toString();
    if ((_sessionMode ?? '').isEmpty) _sessionMode = WomenEventCatalog.sessionModes.first;
  }

  Map<String, dynamic> _profileBody() {
    final state = _state == 'Other' ? _stateOther.text.trim() : (_state ?? '');
    return {
      'fullName': _name.text.trim(),
      'organizerName': _orgName.text.trim(),
      'phone': _phone.text.trim(),
      'designation': _designation,
      'organizerType': _designation,
      'whatsappNumber': _whatsapp.text.trim(),
      'yearsExperience': _years.text.trim(),
      'experienceYears': int.tryParse(_years.text.trim()),
      'credentialNumber': _credential.text.trim(),
      'address': _address.text.trim(),
      'city': _city.text.trim(),
      'state': state,
      'pincode': _pincode.text.trim(),
      'latitude': _lat,
      'longitude': _lng,
      'categoriesOffered': _categories.toList(),
      'eventCategories': _categories.toList(),
      'expertise': _categories.toList(),
      'audience': _audience.toList(),
      'doorService': _doorService,
      'facilities': _facilities.toList(),
      'openDays': _days.toList(),
      'openTime': _openTime == null ? null : WomenEventCatalog.formatTime(_openTime!),
      'closeTime': _closeTime == null ? null : WomenEventCatalog.formatTime(_closeTime!),
      'breakStart': _breakStart == null ? null : WomenEventCatalog.formatTime(_breakStart!),
      'breakEnd': _breakEnd == null ? null : WomenEventCatalog.formatTime(_breakEnd!),
      'blockedDates': _blockedDates.toList(),
      'bio': _bio.text.trim(),
      'typicalPrice': double.tryParse(_rate.text.trim()) ?? 0,
      'sessionMode': _sessionMode,
      'durationMinutes': _duration,
      'bufferMinutes': _buffer,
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
    };
  }

  List<String> _validate({bool forSubmit = false}) {
    final List<String> errs = [];
    if (_name.text.trim().isEmpty) errs.add('1.1 Full name is required');
    if (_orgName.text.trim().isEmpty) errs.add('1.3 Organization name is required');
    if ((_designation ?? '').isEmpty) errs.add('1.2 Organizer type is required');
    final expErr = RegValidators.experienceError(_years.text);
    if (expErr != null) errs.add('1.7 $expErr');
    if (_phone.text.trim().length != 10) errs.add('1.5 Official phone must be 10 digits');
    if (_address.text.trim().isEmpty) errs.add('2.1 Address is required');
    if (_city.text.trim().isEmpty) errs.add('2.3 City is required');
    if ((_state ?? '').isEmpty) errs.add('2.4 State is required');
    if (_state == 'Other' && _stateOther.text.trim().isEmpty) errs.add('2.4 Enter state');
    if (_pincode.text.trim().length != 6) errs.add('2.5 Pincode must be 6 digits');
    final credText = _credential.text.trim();
    if (credText.isEmpty) errs.add('1.8 GST / NGO / CIN number is required');
    if (credText.length < 3) errs.add('1.8 GST / NGO / CIN number must be at least 3 characters');
    final bankErr = BankDetailsSection.validateBankDetails(
      accountHolderController: _accountHolder,
      accountNumberController: _accountNumber,
      confirmAccountNumberController: _confirmAccountNumber,
      ifscController: _ifsc,
      bankNameController: _bankName,
      branchNameController: _branchName,
      upiController: _upi,
    );
    if (bankErr != null) errs.add('9. $bankErr');
    if (_categories.isEmpty) errs.add('3.1 Select at least one category');
    if (_audience.isEmpty) errs.add('4.1 Target audience is required');
    if (_days.isEmpty) errs.add('6.1 Open days are required');
    if (_openTime == null) errs.add('6.2 Open time is required');
    if (_closeTime == null) errs.add('6.3 Close time is required');
    if (_bio.text.trim().isEmpty) errs.add('7.1 About organization is required');
    if ((_sessionMode ?? '').isEmpty) errs.add('8. Session mode is required');
    if (double.tryParse(_rate.text.trim()) == null) errs.add('8. Typical ticket price is required');
    if (forSubmit && _profile['canSubmitForVerification'] == false) {
      final msg = _profile['nextStepGuidance']?.toString();
      if (msg != null && msg.isNotEmpty) errs.add(msg);
    }
    return errs;
  }

  void _showValidationPopup(List<String> errors) {
    if (!mounted) return;
    showDialog<void>(
      context: context,
      builder: (ctx) => AlertDialog(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
        title: Row(
          children: const [
            Icon(Icons.error_outline_rounded, color: Colors.red, size: 24),
            SizedBox(width: 8),
            Expanded(
              child: Text(
                'Incomplete Required Fields',
                style: TextStyle(
                  fontSize: 16,
                  fontWeight: FontWeight.bold,
                  color: EventHostProfileCompletionScreen.navy,
                ),
              ),
            ),
          ],
        ),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Text(
              'Please complete the following required fields before submitting:',
              style: TextStyle(fontSize: 13, color: Color(0xFF475569)),
            ),
            const SizedBox(height: 12),
            Flexible(
              child: SingleChildScrollView(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: errors
                      .map(
                        (e) => Padding(
                          padding: const EdgeInsets.only(bottom: 6),
                          child: Row(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              const Text('• ', style: TextStyle(color: Colors.red, fontWeight: FontWeight.bold)),
                              Expanded(
                                child: Text(
                                  e,
                                  style: const TextStyle(
                                    fontSize: 12,
                                    color: Color(0xFF1E293B),
                                    fontWeight: FontWeight.w600,
                                  ),
                                ),
                              ),
                            ],
                          ),
                        ),
                      )
                      .toList(),
                ),
              ),
            ),
          ],
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(ctx).pop(),
            child: const Text(
              'OK',
              style: TextStyle(
                fontWeight: FontWeight.bold,
                color: EventHostProfileCompletionScreen.primary,
              ),
            ),
          ),
        ],
      ),
    );
  }

  void _finish() {
    if (!mounted) return;
    if (widget.onFinished != null) {
      widget.onFinished!(context);
    } else {
      Navigator.of(context).pushAndRemoveUntil(
        MaterialPageRoute(builder: (_) => const EventHostDashboardScreen()),
        (_) => false,
      );
    }
  }

  Future<void> _saveProfile() async {
    final errs = _validate();
    if (errs.isNotEmpty) {
      _showValidationPopup(errs);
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
          final res = await _svc.updateProfile(_profileBody());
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
    final errs = _validate(forSubmit: true);
    if (errs.isNotEmpty) {
      _showValidationPopup(errs);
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
          final saveRes = await _svc.updateProfile(_profileBody());
          if (saveRes['success'] == true) {
            _applyProfile(Map<String, dynamic>.from(saveRes));
          }
          final res = await _svc.submitVerification();
          if (res['success'] != true) {
            throw Exception(res['error']?.toString() ?? 'Submit failed');
          }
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
    final picked = await showTimePicker(context: context, initialTime: current ?? const TimeOfDay(hour: 9, minute: 0));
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

  Future<void> _uploadFile({required String kind}) async {
    String? path;
    try {
      final img = await ImagePicker().pickImage(source: ImageSource.gallery, imageQuality: 80);
      path = img?.path;
    } catch (_) {}
    path ??= (await FilePicker.platform.pickFiles(type: FileType.any))?.files.single.path;
    if (path == null || path.isEmpty) return;
    setState(() {
      if (kind == 'photo') _uploadingPhoto = true;
      if (kind == 'logo') _uploadingLogo = true;
      if (kind == 'document') _uploadingDoc = true;
      if (kind == 'gallery') _uploadingGallery = true;
    });
    try {
      final res = await _svc.uploadPhotos(
        profilePath: kind == 'photo' ? path : null,
        logoPath: kind == 'logo' ? path : null,
        documentPath: kind == 'document' ? path : null,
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
          _uploadingLogo = false;
          _uploadingDoc = false;
          _uploadingGallery = false;
        });
      }
    }
  }

  void _skip() => _finish();

  @override
  Widget build(BuildContext context) {
    final pct = (_profile['profileCompletionPct'] is num) ? (_profile['profileCompletionPct'] as num).toDouble() : 0.0;
    final missing = WomenEventCatalog.splitCsv(_profile['missingItems']);
    final guidance = _profile['nextStepGuidance']?.toString();
    final canSubmit = _profile['canSubmitForVerification'] == true;
    return Scaffold(
      backgroundColor: const Color(0xFFF8FAFC),
      appBar: FdfAppBar(
        backgroundColor: Colors.white,
        foregroundColor: EventHostProfileCompletionScreen.navy,
        title: const Text('Complete Host Profile', maxLines: 1, overflow: TextOverflow.ellipsis, style: TextStyle(fontWeight: FontWeight.w700)),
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
                  statusLabel: _profile['partnerProfileStatusLabel']?.toString() ?? 'Pending',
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
                _applicationPreview(),
                const SizedBox(height: 12),
                FilledButton(
                  onPressed: (_submitting || !canSubmit) ? null : _submit,
                  style: FilledButton.styleFrom(
                    backgroundColor: EventHostProfileCompletionScreen.primary,
                    minimumSize: const Size.fromHeight(48),
                  ),
                  child: _submitting
                      ? const SizedBox(width: 20, height: 20, child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white))
                      : Text(canSubmit ? 'Submit for Verification' : 'Complete required items to submit'),
                ),
                const SizedBox(height: 16),
                _uploadTile('Profile photo', _profile['profileImageUrl']?.toString() ?? _profile['profilePhotoPath']?.toString(), _uploadingPhoto, () => _uploadFile(kind: 'photo')),
                const SizedBox(height: 12),
                _section('1', 'Host identity', [
                  _field(_name, '1.1', 'Full name', required: true),
                  _field(_orgName, '1.3', 'Organizer name', required: true),
                  _dropdown(
                    number: '1.2',
                    label: 'Organizer type',
                    value: _designation,
                    options: WomenEventCatalog.designations,
                    required: true,
                    onChanged: (v) => setState(() => _designation = v),
                  ),
                  _field(_phone, '1.5', 'Official phone', required: true, keyboardType: TextInputType.phone, maxLength: 10, inputFormatters: [FilteringTextInputFormatter.digitsOnly]),
                  _field(_whatsapp, '1.6', 'WhatsApp', keyboardType: TextInputType.phone, maxLength: 10, inputFormatters: [FilteringTextInputFormatter.digitsOnly]),
                  _field(_years, '1.7', 'Years of experience', keyboardType: TextInputType.number, maxLength: 2, inputFormatters: [FilteringTextInputFormatter.digitsOnly]),
                  _field(
                    _credential,
                    '1.8',
                    'GST / NGO / CIN number',
                    required: true,
                    hint: 'GST, NGO registration, or CIN',
                    maxLength: 21,
                    textCapitalization: TextCapitalization.characters,
                    inputFormatters: [
                      FilteringTextInputFormatter.allow(RegExp(r'[a-zA-Z0-9/\-]')),
                      LengthLimitingTextInputFormatter(21),
                    ],
                  ),
                ]),
                _section('2', 'Location', [
                  _field(_address, '2.1', 'Address', required: true),
                  _field(_city, '2.3', 'City', required: true),
                  _dropdown(number: '2.4', label: 'State', value: _state, options: WomenEventCatalog.indianStates, required: true, onChanged: (v) => setState(() => _state = v)),
                  if (_state == 'Other') _field(_stateOther, '2.4', 'Enter state', required: true),
                  _field(_pincode, '2.5', 'Pincode', required: true, keyboardType: TextInputType.number, maxLength: 6, inputFormatters: [FilteringTextInputFormatter.digitsOnly]),
                  _field(_mapLocation, '2.6', 'Google Maps location', hint: 'Paste Maps link (optional)'),
                  const SizedBox(height: 8),
                  ProfileLocationPicker(
                    lat: _lat,
                    lng: _lng,
                    mapLinkController: _mapLocation,
                    pinLabel: '2.7 Pin office on map',
                    onPinned: (lat, lng) => setState(() {
                      _lat = lat;
                      _lng = lng;
                    }),
                    onError: (msg) => setState(() => _error = msg),
                  ),
                ]),
                _section('3', 'Event categories', [
                  const Text('3.1 Categories *', style: TextStyle(fontSize: 13, color: Color(0xFF64748B))),
                  const SizedBox(height: 8),
                  Wrap(
                    spacing: 8,
                    runSpacing: 8,
                    children: WomenEventCatalog.expertise.map((c) {
                      final on = _categories.contains(c);
                      return FilterChip(
                        label: Text(c),
                        selected: on,
                        onSelected: (v) => setState(() {
                          if (v) {
                            _categories.add(c);
                          } else {
                            _categories.remove(c);
                          }
                        }),
                      );
                    }).toList(),
                  ),
                ]),
                _section('4', 'Who I serve', [
                  const Text('4.1 Audience *', style: TextStyle(fontSize: 13, color: Color(0xFF64748B))),
                  const SizedBox(height: 8),
                  _chips(WomenEventCatalog.audiences, _audience),
                  SwitchListTile(
                    contentPadding: EdgeInsets.zero,
                    title: const Text('4.2 Door / on-site events'),
                    value: _doorService,
                    onChanged: (v) => setState(() => _doorService = v),
                  ),
                ]),
                _section('5', 'Facilities', [
                  const Text('5.1 Venue amenities', style: TextStyle(fontSize: 13, color: Color(0xFF64748B))),
                  const SizedBox(height: 8),
                  _chips(WomenEventCatalog.facilities, _facilities),
                ]),
                _section('6', 'Hours & calendar', [
                  const Text('6.1 Open days *', style: TextStyle(fontSize: 13, color: Color(0xFF64748B))),
                  const SizedBox(height: 8),
                  Wrap(
                    spacing: 8,
                    children: WomenEventCatalog.days.map((d) {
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
                _section('7', 'About you', [
                  _field(_bio, '7.1', 'About', required: true, maxLines: 4),
                ]),
                _section('8', 'Typical event offering', [
                  _dropdown(
                    number: '8.1',
                    label: 'Event mode',
                    value: _sessionMode,
                    options: WomenEventCatalog.sessionModes,
                    required: true,
                    onChanged: (v) => setState(() => _sessionMode = v),
                  ),
                  _dropdown(
                    number: '8.2',
                    label: 'Duration (minutes)',
                    value: '$_duration',
                    options: WomenEventCatalog.durations.map((e) => '$e').toList(),
                    required: true,
                    onChanged: (v) => setState(() => _duration = int.tryParse(v ?? '60') ?? 60),
                  ),
                  _dropdown(
                    number: '8.3',
                    label: 'Buffer (minutes)',
                    value: '$_buffer',
                    options: WomenEventCatalog.buffers.map((e) => '$e').toList(),
                    onChanged: (v) => setState(() => _buffer = int.tryParse(v ?? '10') ?? 10),
                  ),
                  _field(_rate, '8.4', 'Typical ticket (₹, 0 = free)', required: true, keyboardType: TextInputType.number),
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
                  title: 'Finance & Payout Bank Details',
                ),
                _section('10', 'Documents & Proofs (optional)', [
                  const Text('Upload official credentials, brand logo, and ID proof.', style: TextStyle(color: Color(0xFF64748B), fontSize: 13)),
                  const SizedBox(height: 10),
                  _uploadTile('10.2 Brand logo', _profile['logoUrl']?.toString() ?? _profile['logoPath']?.toString(), _uploadingLogo, () => _uploadFile(kind: 'logo')),
                  _uploadTile('10.3 Important document / ID proof', _profile['documentPath']?.toString(), _uploadingDoc, () => _uploadFile(kind: 'document')),
                ]),
                _section('11', 'Event photos (optional)', [
                  const Text('Photos help attendees choose you.', style: TextStyle(color: Color(0xFF64748B), fontSize: 13)),
                  const SizedBox(height: 10),
                  _uploadTile(
                    '11.1 Gallery photo',
                    (_profile['galleryPhotos'] is List && (_profile['galleryPhotos'] as List).isNotEmpty)
                        ? (_profile['galleryPhotos'] as List).last.toString()
                        : null,
                    _uploadingGallery,
                    () => _uploadFile(kind: 'gallery'),
                  ),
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

  String _previewDash(String? v) {
    if (v == null || v.trim().isEmpty) return 'Not provided';
    return v.trim();
  }

  Widget _applicationPreview() {
    final locParts = [
      _city.text.trim(),
      if (_state == 'Other') _stateOther.text.trim() else (_state ?? '').trim(),
    ].where((e) => e.isNotEmpty).toList();
    return Card(
      elevation: 0,
      color: Colors.white,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(16),
        side: const BorderSide(color: Color(0xFFE2E8F0)),
      ),
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Text(
              'Application preview',
              style: TextStyle(
                fontWeight: FontWeight.w800,
                fontSize: 15,
                color: EventHostProfileCompletionScreen.navy,
              ),
            ),
            const SizedBox(height: 4),
            const Text(
              'This is what admin will review. Only fields you have entered are shown.',
              style: TextStyle(fontSize: 12, color: Color(0xFF64748B)),
            ),
            const SizedBox(height: 12),
            _previewRow('Name', _previewDash(_name.text)),
            _previewRow('Organization', _previewDash(_orgName.text)),
            _previewRow('Type', _previewDash(_designation)),
            _previewRow('Phone', _previewDash(_phone.text)),
            _previewRow('Location', locParts.isEmpty ? 'Not provided' : locParts.join(', ')),
            _previewRow(
              'Categories',
              _categories.isEmpty ? 'Not provided' : _categories.join(', '),
            ),
            _previewRow(
              'Experience',
              _years.text.trim().isEmpty ? 'Not provided' : '${_years.text.trim()} years',
            ),
            _previewRow('Bio', _previewDash(_bio.text)),
          ],
        ),
      ),
    );
  }

  Widget _previewRow(String label, String value) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 8),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          SizedBox(
            width: 110,
            child: Text(
              label,
              style: const TextStyle(fontSize: 12, color: Color(0xFF64748B), fontWeight: FontWeight.w600),
            ),
          ),
          Expanded(
            child: Text(
              value,
              style: const TextStyle(
                fontSize: 13,
                fontWeight: FontWeight.w600,
                color: EventHostProfileCompletionScreen.navy,
              ),
            ),
          ),
        ],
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
    String? helper,
    String? errorText,
    bool required = false,
    int? maxLength,
    List<TextInputFormatter>? inputFormatters,
    TextCapitalization textCapitalization = TextCapitalization.none,
  }) {
    final resolvedHelper = helper ?? ProfileFieldHelper.helperForLabel(label);
    return Padding(
      padding: const EdgeInsets.only(bottom: 10),
      child: TextField(
        controller: controller,
        keyboardType: keyboardType,
        textCapitalization: textCapitalization,
        maxLines: maxLines,
        maxLength: maxLength,
        inputFormatters: inputFormatters,
        decoration: InputDecoration(
          labelText: '$number $label${required ? ' *' : ''}',
          hintText: hint,
          helperText: resolvedHelper,
          helperMaxLines: 2,
          errorText: errorText,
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
    String? helper,
  }) {
    final items = [...options];
    if (value != null && value.isNotEmpty && !items.contains(value)) items.add(value);
    final resolvedHelper = helper ?? 'Select $label from the list.';
    return Padding(
      padding: const EdgeInsets.only(bottom: 10),
      child: DropdownButtonFormField<String>(
        initialValue: value != null && items.contains(value) ? value : null,
        decoration: InputDecoration(
          labelText: '$number $label${required ? ' *' : ''}',
          helperText: resolvedHelper,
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
        subtitle: Text(value == null ? 'Tap to pick' : WomenEventCatalog.formatTime(value)),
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
