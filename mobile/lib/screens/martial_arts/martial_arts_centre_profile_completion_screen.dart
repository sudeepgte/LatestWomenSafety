import 'dart:io';

import 'package:file_picker/file_picker.dart';
import '../../widgets/fdf_app_bar.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:http/http.dart' as http;
import 'package:image_picker/image_picker.dart';
import 'package:provider/provider.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../config/martial_arts_catalog.dart';
import '../../services/auth_state.dart';
import '../../widgets/pincode_address.dart';
import '../../services/centre_auth_service.dart';
import '../../widgets/bank_details_form.dart';
import '../../widgets/dynamic_location_hierarchy_picker.dart';
import '../../widgets/module_theme.dart';
import '../../widgets/profile_completion_actions.dart';
import '../../widgets/profile_completion_helpers.dart';
import '../../widgets/profile_location_picker.dart';
import '../../widgets/ux_feedback.dart';
import 'martial_arts_centre_dashboard_screen.dart';
import 'martial_arts_centre_pending_approval_screen.dart';

class MartialArtsCentreProfileCompletionScreen extends StatefulWidget {
  const MartialArtsCentreProfileCompletionScreen({super.key, this.onFinished});

  final void Function(BuildContext context)? onFinished;

  static const Color primary = Color(0xFFF43F5E);
  static const Color navy = Color(0xFF1E1B4B);

  @override
  State<MartialArtsCentreProfileCompletionScreen> createState() =>
      _MartialArtsCentreProfileCompletionScreenState();
}

class _MartialArtsCentreProfileCompletionScreenState
    extends State<MartialArtsCentreProfileCompletionScreen> {
  final _name = TextEditingController();
  final _contact = TextEditingController();
  final _phone = TextEditingController();
  final _whatsapp = TextEditingController();
  final _yearStarted = TextEditingController();
  final _area = TextEditingController();
  final _city = TextEditingController();
  final _stateOther = TextEditingController();
  final _pincode = TextEditingController();
  final _mapLocation = TextEditingController();
  final _about = TextEditingController();
  final _howWeTeach = TextEditingController();
  final _startingFee = TextEditingController();
  final _upi = TextEditingController();
  final _bank = TextEditingController();
  final _accountHolder = TextEditingController();
  final _accountNumber = TextEditingController();
  final _confirmAccountNumber = TextEditingController();
  final _ifsc = TextEditingController();
  final _bankName = TextEditingController();
  final _branchName = TextEditingController();
  String _accountType = 'Savings';
  final _batchName = TextEditingController();
  final _batchInstructor = TextEditingController();
  final _batchFee = TextEditingController(text: '0');
  final _batchAdmission = TextEditingController(text: '0');
  final _batchCapacity = TextEditingController(text: '20');

  String? _centreType;
  String? _designation;
  String? _affiliation;
  String? _state;
  String? _batchStyle;
  String _batchMode = 'Offline';
  String _trialType = 'None';
  int _duration = 60;
  int _buffer = 0;
  TimeOfDay? _openTime;
  TimeOfDay? _closeTime;
  TimeOfDay? _breakStart;
  TimeOfDay? _breakEnd;
  TimeOfDay _batchStart = const TimeOfDay(hour: 6, minute: 0);
  TimeOfDay _batchEnd = const TimeOfDay(hour: 7, minute: 0);

  final Set<String> _styles = {};
  final Set<String> _audience = {};
  final Set<String> _ageGroups = {};
  final Set<String> _facilities = {};
  final Set<String> _offers = {};
  final Set<String> _days = {};
  final Set<String> _batchDays = {};
  final Set<String> _blockedDates = {};
  bool _womenOnly = false;
  bool _femaleInstructor = false;
  bool _trialAvailable = false;
  double? _lat;
  double? _lng;

  bool _loading = true;
  bool _saving = false;
  bool _submitting = false;
  bool _uploadingPhoto = false;
  bool _uploadingCert = false;
  bool _uploadingGallery = false;
  String? _error;
  Map<String, dynamic> _profile = {};
  int _batchCount = 0;

  CentreAuthService get _svc => CentreAuthService(context.read<AuthState>().api);
  String get _baseUrl => context.read<AuthState>().api.baseUrl;

  @override
  void initState() {
    super.initState();
    bindPincodeAddress(context: context, pincode: _pincode, address: _area);
    _load();
  }

  @override
  void dispose() {
    for (final c in [
      _name, _contact, _phone, _whatsapp, _yearStarted, _area, _city, _stateOther,
      _pincode, _mapLocation, _about, _howWeTeach, _startingFee, _upi, _bank,
      _accountHolder, _accountNumber, _confirmAccountNumber, _ifsc, _bankName,
      _branchName, _batchName, _batchInstructor, _batchFee, _batchAdmission, _batchCapacity,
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
      final meta = await _svc.dashboardMeta();
      if (mounted && meta['success'] == true) {
        final batches = meta['batches'];
        if (batches is List) {
          _batchCount = batches.where((b) => b is Map && b['isBatch'] != false).length;
        }
      }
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
    _phone.text = p['phoneNumber']?.toString() ?? '';
    _whatsapp.text = p['whatsappNumber']?.toString() ?? '';
    _yearStarted.text = p['yearStarted']?.toString() ?? '';
    _centreType = (p['centreType']?.toString().isNotEmpty == true) ? p['centreType'].toString() : null;
    _designation = (p['designation']?.toString().isNotEmpty == true) ? p['designation'].toString() : null;
    _affiliation = (p['affiliation']?.toString().isNotEmpty == true) ? p['affiliation'].toString() : null;
    _area.text = p['area']?.toString().isNotEmpty == true
        ? p['area'].toString()
        : (p['location']?.toString() ?? '');
    _city.text = p['city']?.toString() ?? '';
    _state = _pickOrOther(p['state']?.toString() ?? '', MartialArtsCatalog.indianStates, _stateOther);
    if ((_state ?? '').isEmpty) _state = null;
    _pincode.text = p['pincode']?.toString() ?? '';
    _mapLocation.text = p['googleMapLocation']?.toString() ?? '';
    _lat = p['centreLat'] is num ? (p['centreLat'] as num).toDouble() : double.tryParse('${p['centreLat'] ?? ''}');
    _lng = p['centreLng'] is num ? (p['centreLng'] as num).toDouble() : double.tryParse('${p['centreLng'] ?? ''}');
    _styles
      ..clear()
      ..addAll(MartialArtsCatalog.splitCsv(p['stylesTaught']));
    _audience
      ..clear()
      ..addAll(MartialArtsCatalog.splitCsv(p['audience']));
    _ageGroups
      ..clear()
      ..addAll(MartialArtsCatalog.splitCsv(p['ageGroups']));
    _facilities
      ..clear()
      ..addAll(MartialArtsCatalog.splitCsv(p['facilities']));
    _offers
      ..clear()
      ..addAll(MartialArtsCatalog.splitCsv(p['whatWeOffer']));
    _days
      ..clear()
      ..addAll(MartialArtsCatalog.splitCsv(p['availableDays']).map((e) => e.toUpperCase()));
    _blockedDates
      ..clear()
      ..addAll(MartialArtsCatalog.splitCsv(p['blockedDates']));
    _womenOnly = p['womenOnlyBatches'] == true;
    _femaleInstructor = p['femaleInstructor'] == true;
    _trialAvailable = p['trialAvailable'] == true;
    _openTime = MartialArtsCatalog.parseTime(p['openTime']?.toString());
    _closeTime = MartialArtsCatalog.parseTime(p['closeTime']?.toString());
    _breakStart = MartialArtsCatalog.parseTime(p['breakStart']?.toString());
    _breakEnd = MartialArtsCatalog.parseTime(p['breakEnd']?.toString());
    _about.text = p['about']?.toString() ?? '';
    _howWeTeach.text = p['howWeTeach']?.toString() ?? '';
    _startingFee.text = p['startingFee']?.toString() ?? '';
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
    if (_batchName.text.isEmpty && _name.text.isNotEmpty) {
      _batchName.text = '${_name.text.trim()} — Beginner';
    }
    if (_batchInstructor.text.isEmpty) {
      _batchInstructor.text = _contact.text.isNotEmpty ? _contact.text : _name.text;
    }
    _batchStyle ??= MartialArtsCatalog.styles.first;
    if (_batchDays.isEmpty) _batchDays.addAll(_days);
  }

  String get _resolvedState =>
      _state == 'Other' ? _stateOther.text.trim() : (_state ?? '').trim();

  Map<String, dynamic> _profileBody() => {
        'name': _name.text.trim(),
        'centreType': _centreType,
        'contactPerson': _contact.text.trim(),
        'designation': _designation,
        'phoneNumber': _phone.text.trim(),
        'whatsappNumber': _whatsapp.text.trim(),
        'yearStarted': int.tryParse(_yearStarted.text.trim()),
        'affiliation': _affiliation,
        'location': _area.text.trim(),
        'area': _area.text.trim(),
        'city': _city.text.trim(),
        'state': _resolvedState,
        'pincode': _pincode.text.trim(),
        'googleMapLocation': _mapLocation.text.trim(),
        if (_lat != null) 'centreLat': _lat,
        if (_lng != null) 'centreLng': _lng,
        'stylesTaught': _styles.toList(),
        'audience': _audience.toList(),
        'womenOnlyBatches': _womenOnly,
        'femaleInstructor': _femaleInstructor,
        'ageGroups': _ageGroups.toList(),
        'facilities': _facilities.toList(),
        'availableDays': _days.toList(),
        'openTime': _openTime == null ? '' : MartialArtsCatalog.formatTime(_openTime!),
        'closeTime': _closeTime == null ? '' : MartialArtsCatalog.formatTime(_closeTime!),
        'breakStart': _breakStart == null ? '' : MartialArtsCatalog.formatTime(_breakStart!),
        'breakEnd': _breakEnd == null ? '' : MartialArtsCatalog.formatTime(_breakEnd!),
        'blockedDates': _blockedDates.join(','),
        'about': _about.text.trim(),
        'howWeTeach': _howWeTeach.text.trim(),
        'whatWeOffer': _offers.toList(),
        'startingFee': double.tryParse(_startingFee.text.trim()),
        'trialAvailable': _trialAvailable,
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

  String? _validate({bool forSubmit = false}) {
    if (_name.text.trim().isEmpty) return '1.1 Centre name is required';
    if ((_centreType ?? '').isEmpty) return '1.2 Centre type is required';
    if (_contact.text.trim().isEmpty) return '1.3 Owner / manager is required';
    if (!RegExp(r'^\d{10}$').hasMatch(_phone.text.trim())) return '1.5 Official phone must be 10 digits';
    final yrStr = _yearStarted.text.trim();
    if (yrStr.isNotEmpty) {
      final yr = int.tryParse(yrStr);
      final currentYr = DateTime.now().year;
      if (yr == null || yr < 1850 || yr > currentYr) return '1.7 Year started must be between 1850 and $currentYr';
    }
    if (_area.text.trim().isEmpty) return '2.1 Hall / landmark is required';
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
    if (_styles.isEmpty) return '3.1 Select at least one style';
    if (_audience.isEmpty) return '4.1 Select who can join';
    if (_days.isEmpty) return '6.1 Select open days';
    if (_openTime == null) return '6.2 Open time is required';
    if (_closeTime == null) return '6.3 Close time is required';
    if (_about.text.trim().isEmpty) return '7.1 About the centre is required';
    if (_howWeTeach.text.trim().isEmpty) return '7.2 How we teach is required';
    if (_offers.isEmpty) return '7.3 Select what you offer';
    return null;
  }

  void _handleNavigationAfterSave(Map<String, dynamic> res) {
    _profile = res;
    final status = (res['centreProfileStatus'] ?? _profile['centreProfileStatus'] ?? '').toString().toUpperCase();
    final isApproved = res['approved'] == true || status == 'APPROVED';

    ScaffoldMessenger.of(context).showSnackBar(
      const SnackBar(
        content: Text('Profile saved successfully!'),
        backgroundColor: Color(0xFF16A34A),
        duration: Duration(seconds: 2),
      ),
    );

    if (isApproved) {
      if (widget.onFinished != null) {
        widget.onFinished!(context);
      } else if (Navigator.of(context).canPop()) {
        Navigator.of(context).pop(true);
      } else {
        Navigator.of(context).pushReplacement(
          MaterialPageRoute(builder: (_) => const MartialArtsCentreDashboardScreen()),
        );
      }
      return;
    }

    if (status == 'PENDING_ADMIN_APPROVAL') {
      Navigator.of(context).pushReplacement(
        MaterialPageRoute(
          builder: (_) => MartialArtsCentrePendingApprovalScreen(initialProfile: res),
        ),
      );
      return;
    }

    if (widget.onFinished != null) {
      widget.onFinished!(context);
    } else if (Navigator.of(context).canPop()) {
      Navigator.of(context).pop(true);
    } else {
      Navigator.of(context).pushReplacement(
        MaterialPageRoute(builder: (_) => const MartialArtsCentreDashboardScreen()),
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
      Map<String, dynamic>? updated;
      await ActionFeedback.run(
        context,
        loadingLabel: 'Saving…',
        doneLabel: 'Saved',
        action: () async {
          final res = await _svc.updateProfile(_profileBody());
          if (res['success'] != true) {
            throw Exception(res['error']?.toString() ?? 'Failed to save profile');
          }
          updated = Map<String, dynamic>.from(res);
          _applyProfile(updated!);
        },
      );
      if (!mounted) return;
      if (updated != null) {
        _handleNavigationAfterSave(updated!);
      }
    } catch (e) {
      if (mounted) setState(() => _error = e.toString().replaceFirst('Exception: ', ''));
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  Future<void> _createFirstBatch() async {
    if (_batchName.text.trim().isEmpty || _batchInstructor.text.trim().isEmpty) {
      setState(() => _error = '8.1 Program name and 8.4 instructor are required');
      return;
    }
    if (_batchDays.isEmpty) {
      setState(() => _error = '8.3 Select batch days');
      return;
    }
    final endM = _batchEnd.hour * 60 + _batchEnd.minute;
    final startM = _batchStart.hour * 60 + _batchStart.minute;
    if (endM <= startM) {
      setState(() => _error = '8. Batch end time must be after start time');
      return;
    }
    setState(() {
      _saving = true;
      _error = null;
    });
    final res = await _svc.saveBatch({
      'name': _batchName.text.trim(),
      'style': _batchStyle ?? MartialArtsCatalog.styles.first,
      'instructor': _batchInstructor.text.trim(),
      'availableDays': _batchDays.join(','),
      'timeSlot':
          '${MartialArtsCatalog.formatTime(_batchStart)}-${MartialArtsCatalog.formatTime(_batchEnd)}',
      'fee': double.tryParse(_batchFee.text.trim()) ?? 0,
      'admissionFee': double.tryParse(_batchAdmission.text.trim()) ?? 0,
      'capacity': (int.tryParse(_batchCapacity.text.trim()) ?? 20).clamp(5, 100),
      'batchType': _batchMode,
      'status': 'Active',
      'trialType': _trialType,
      'durationMinutes': _duration,
      'bufferMinutes': _buffer,
    });
    if (!mounted) return;
    setState(() => _saving = false);
    if (res['success'] == true) {
      setState(() => _batchCount = 1);
      await _load();
    } else {
      setState(() => _error = res['error']?.toString() ?? 'Could not create program');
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
      Map<String, dynamic> updatedProfile = _profile;
      await ActionFeedback.run(
        context,
        loadingLabel: 'Submitting…',
        doneLabel: 'Submitted',
        action: () async {
          final saveRes = await _svc.updateProfile(_profileBody());
          if (saveRes['success'] == true) {
            _applyProfile(Map<String, dynamic>.from(saveRes));
            updatedProfile = Map<String, dynamic>.from(saveRes);
          }
          final currentStatus = (updatedProfile['centreProfileStatus'] ?? '').toString().toUpperCase();
          if (currentStatus != 'PENDING_ADMIN_APPROVAL' && currentStatus != 'APPROVED') {
            final res = await _svc.submitVerification();
            if (res['success'] != true) {
              final msg = res['error']?.toString() ?? res['message']?.toString() ?? '';
              if (!msg.toLowerCase().contains('already')) {
                throw Exception(msg.isNotEmpty ? msg : 'Submit failed');
              }
            }
            final refreshRes = await _svc.profile();
            if (refreshRes['success'] == true) {
              _applyProfile(Map<String, dynamic>.from(refreshRes));
              updatedProfile = Map<String, dynamic>.from(refreshRes);
            }
          }
        },
      );
      if (!mounted) return;
      await showVerificationSubmittedSheet(context);
      if (!mounted) return;
      if (widget.onFinished != null) {
        widget.onFinished!(context);
      } else {
        Navigator.of(context).pushReplacement(
          MaterialPageRoute(
            builder: (_) => MartialArtsCentrePendingApprovalScreen(initialProfile: updatedProfile),
          ),
        );
      }
    } catch (e) {
      if (mounted) setState(() => _error = e.toString().replaceFirst('Exception: ', ''));
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  Future<void> _pickClock(void Function(TimeOfDay t) apply, TimeOfDay? current) async {
    final picked = await showTimePicker(
      context: context,
      initialTime: current ?? const TimeOfDay(hour: 6, minute: 0),
    );
    if (picked != null) setState(() => apply(picked));
  }

  void _skip() => ProfileCompletionActions.skip(context, widget.onFinished);

  Future<void> _addBlockedDate() async {
    final d = await showDatePicker(
      context: context,
      initialDate: DateTime.now(),
      firstDate: DateTime.now(),
      lastDate: DateTime.now().add(const Duration(days: 365)),
    );
    if (d == null) return;
    final key =
        '${d.year.toString().padLeft(4, '0')}-${d.month.toString().padLeft(2, '0')}-${d.day.toString().padLeft(2, '0')}';
    setState(() => _blockedDates.add(key));
  }

  Future<void> _uploadFile({required String kind}) async {
    File? file;
    if (kind == 'cert') {
      final picked = await FilePicker.platform.pickFiles(
        type: FileType.custom,
        allowedExtensions: const ['jpg', 'jpeg', 'png', 'pdf'],
      );
      if (picked == null || picked.files.isEmpty || picked.files.first.path == null) return;
      file = File(picked.files.first.path!);
    } else if (kind == 'gallery') {
      final picked = await ImagePicker().pickMultiImage(imageQuality: 85);
      if (picked.isEmpty) return;
      final files = <http.MultipartFile>[];
      for (final photo in picked.take(8)) {
        final lower = photo.path.toLowerCase();
        if (!(lower.endsWith('.jpg') || lower.endsWith('.jpeg') || lower.endsWith('.png') || lower.endsWith('.webp'))) {
          continue;
        }
        files.add(await http.MultipartFile.fromPath('galleryPhotos', photo.path));
      }
      if (files.isEmpty) {
        setState(() => _error = 'Choose JPG, PNG, or WEBP photos');
        return;
      }
      setState(() => _uploadingGallery = true);
      final res = await _svc.updateSettings(
        fields: {
          'name': _name.text.trim().isEmpty ? (_profile['name']?.toString() ?? 'Centre') : _name.text.trim(),
          'email': _profile['email']?.toString() ?? '',
          if (_phone.text.trim().isNotEmpty) 'phoneNumber': _phone.text.trim(),
        },
        files: files,
      );
      if (!mounted) return;
      setState(() => _uploadingGallery = false);
      if (res['success'] == true) {
        await _load();
      } else {
        setState(() => _error = res['error']?.toString() ?? 'Upload failed');
      }
      return;
    } else {
      final picked = await ImagePicker().pickImage(source: ImageSource.gallery, imageQuality: 85);
      if (picked == null) return;
      file = File(picked.path);
    }
    setState(() {
      if (kind == 'photo') _uploadingPhoto = true;
      if (kind == 'cert') _uploadingCert = true;
      if (kind == 'gallery') _uploadingGallery = true;
    });
    final field = kind == 'cert'
        ? 'certificate'
        : kind == 'gallery'
            ? 'galleryPhotos'
            : 'profileImage';
    final multipart = await http.MultipartFile.fromPath(field, file.path);
    final res = await _svc.updateSettings(
      fields: {
        'name': _name.text.trim().isEmpty ? (_profile['name']?.toString() ?? 'Centre') : _name.text.trim(),
        'email': _profile['email']?.toString() ?? '',
        if (_phone.text.trim().isNotEmpty) 'phoneNumber': _phone.text.trim(),
      },
      files: [multipart],
    );
    if (!mounted) return;
    setState(() {
      _uploadingPhoto = false;
      _uploadingCert = false;
      _uploadingGallery = false;
    });
    if (res['success'] == true) {
      await _load();
    } else {
      setState(() => _error = res['error']?.toString() ?? 'Upload failed');
    }
  }

  Future<void> _preview(String? path) async {
    if (path == null || path.isEmpty) return;
    final url = path.startsWith('http') ? path : '$_baseUrl$path';
    final uri = Uri.parse(url);
    if (await canLaunchUrl(uri)) {
      await launchUrl(uri, mode: LaunchMode.externalApplication);
    }
  }

  @override
  Widget build(BuildContext context) {
    final pct = (_profile['profileCompletionPct'] is num)
        ? (_profile['profileCompletionPct'] as num).toDouble()
        : double.tryParse('${_profile['profileCompletionPct']}') ?? 0;
    final status = _profile['centreProfileStatus']?.toString() ?? 'PROFILE_INCOMPLETE';
    final statusLabel = (_profile['centreProfileStatusLabel'] ?? status).toString();
    final missing = (_profile['missingItems'] is List)
        ? (_profile['missingItems'] as List).map((e) => e.toString()).toList()
        : <String>[];
    final canSubmit = _profile['canSubmitForVerification'] == true;
    final guidance = _profile['nextStepGuidance']?.toString() ?? '';
    final changesNote = _profile['changesRequestedNote']?.toString();
    final rejectionReason = _profile['rejectionReason']?.toString();

    return Scaffold(
      backgroundColor: const Color(0xFFF8FAFC),
      appBar: FdfAppBar(
        backgroundColor: Colors.white,
        foregroundColor: MartialArtsCentreProfileCompletionScreen.navy,
        title: const Text('Complete Centre Profile', maxLines: 1, overflow: TextOverflow.ellipsis, style: TextStyle(fontWeight: FontWeight.w700)),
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
                  Container(
                    margin: const EdgeInsets.only(bottom: 14),
                    padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
                    decoration: BoxDecoration(
                      color: const Color(0xFFFEF2F2),
                      borderRadius: BorderRadius.circular(12),
                      border: Border.all(color: const Color(0xFFFCA5A5)),
                    ),
                    child: Row(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        const Padding(
                          padding: EdgeInsets.only(top: 2),
                          child: Icon(Icons.error_outline_rounded, color: Color(0xFFDC2626), size: 22),
                        ),
                        const SizedBox(width: 10),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              const Text(
                                'Operation could not be completed',
                                style: TextStyle(
                                  fontWeight: FontWeight.w700,
                                  fontSize: 14,
                                  color: Color(0xFF991B1B),
                                ),
                              ),
                              const SizedBox(height: 4),
                              Text(
                                _error!,
                                style: const TextStyle(
                                  fontSize: 13,
                                  color: Color(0xFFB91C1C),
                                  height: 1.3,
                                ),
                              ),
                              const SizedBox(height: 8),
                              SizedBox(
                                height: 32,
                                child: OutlinedButton.icon(
                                  onPressed: (_saving || _loading)
                                      ? null
                                      : () {
                                          if (_profile.isEmpty) {
                                            _load();
                                          } else {
                                            _saveProfile();
                                          }
                                        },
                                  style: OutlinedButton.styleFrom(
                                    foregroundColor: const Color(0xFFDC2626),
                                    side: const BorderSide(color: Color(0xFFDC2626)),
                                    padding: const EdgeInsets.symmetric(horizontal: 12),
                                    shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
                                  ),
                                  icon: const Icon(Icons.refresh_rounded, size: 16),
                                  label: const Text('Retry', style: TextStyle(fontWeight: FontWeight.w700, fontSize: 13)),
                                ),
                              ),
                            ],
                          ),
                        ),
                        IconButton(
                          icon: const Icon(Icons.close, size: 18, color: Color(0xFF991B1B)),
                          padding: EdgeInsets.zero,
                          constraints: const BoxConstraints(),
                          onPressed: () => setState(() => _error = null),
                          tooltip: 'Dismiss',
                        ),
                      ],
                    ),
                  ),
                ],
                if (changesNote != null && changesNote.isNotEmpty) ...[
                  Container(
                    padding: const EdgeInsets.all(14),
                    margin: const EdgeInsets.only(bottom: 12),
                    decoration: BoxDecoration(
                      color: const Color(0xFFFFF7ED),
                      borderRadius: BorderRadius.circular(12),
                      border: Border.all(color: const Color(0xFFFDBA74)),
                    ),
                    child: Row(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        const Icon(Icons.warning_amber_rounded, color: Color(0xFFEA580C)),
                        const SizedBox(width: 10),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              const Text(
                                'Changes Requested by Admin',
                                style: TextStyle(fontWeight: FontWeight.w800, color: Color(0xFF9A3412)),
                              ),
                              const SizedBox(height: 4),
                              Text(changesNote, style: const TextStyle(fontSize: 13, color: Color(0xFF7C2D12))),
                            ],
                          ),
                        ),
                      ],
                    ),
                  ),
                ],
                if (rejectionReason != null && rejectionReason.isNotEmpty) ...[
                  Container(
                    padding: const EdgeInsets.all(14),
                    margin: const EdgeInsets.only(bottom: 12),
                    decoration: BoxDecoration(
                      color: const Color(0xFFFEF2F2),
                      borderRadius: BorderRadius.circular(12),
                      border: Border.all(color: const Color(0xFFFCA5A5)),
                    ),
                    child: Row(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        const Icon(Icons.error_outline, color: Color(0xFFDC2626)),
                        const SizedBox(width: 10),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              const Text(
                                'Profile Needs Correction',
                                style: TextStyle(fontWeight: FontWeight.w800, color: Color(0xFF991B1B)),
                              ),
                              const SizedBox(height: 4),
                              Text(rejectionReason, style: const TextStyle(fontSize: 13, color: Color(0xFF7F1D1D))),
                            ],
                          ),
                        ),
                      ],
                    ),
                  ),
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
                  onPressed: (_submitting || !canSubmit) ? null : _submit,
                  style: FilledButton.styleFrom(
                    backgroundColor: MartialArtsCentreProfileCompletionScreen.primary,
                    minimumSize: const Size.fromHeight(48),
                  ),
                  child: _submitting
                      ? const SizedBox(
                          width: 20,
                          height: 20,
                          child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white),
                        )
                      : Text(canSubmit ? 'Submit for Verification' : 'Complete required items to submit'),
                ),
                const SizedBox(height: 16),
                _section('0', 'Centre Logo & Thumbnail *', [
                  const Text(
                    'Upload an official logo or centre front photo. This appears as your centre thumbnail across mobile & web search results.',
                    style: TextStyle(color: Color(0xFF64748B), fontSize: 13),
                  ),
                  const SizedBox(height: 10),
                  if (_profile['profilePhoto'] != null && _profile['profilePhoto'].toString().trim().isNotEmpty) ...[
                    Center(
                      child: ClipRRect(
                        borderRadius: BorderRadius.circular(12),
                        child: Image.network(
                          '$_baseUrl${_profile['profilePhoto']}',
                          width: 120,
                          height: 120,
                          fit: BoxFit.cover,
                          errorBuilder: (_, __, ___) => const Icon(Icons.business, size: 60, color: Color(0xFF94A3B8)),
                        ),
                      ),
                    ),
                    const SizedBox(height: 10),
                  ],
                  _uploadTile(
                    '0.1 Choose Centre Logo / Thumbnail',
                    _profile['profilePhoto']?.toString(),
                    _uploadingPhoto,
                    () => _uploadFile(kind: 'photo'),
                  ),
                ]),
                _section('1', 'Centre identity', [
                  _field(_name, '1.1', 'Centre name', required: true),
                  _dropdown(
                    number: '1.2',
                    label: 'Centre type',
                    value: _centreType,
                    options: MartialArtsCatalog.centreTypes,
                    required: true,
                    onChanged: (v) => setState(() => _centreType = v),
                  ),
                  _field(_contact, '1.3', 'Owner / manager', required: true),
                  _dropdown(
                    number: '1.4',
                    label: 'Designation',
                    value: _designation,
                    options: MartialArtsCatalog.designations,
                    onChanged: (v) => setState(() => _designation = v),
                  ),
                  _field(
                    _phone,
                    '1.5',
                    'Official phone',
                    required: true,
                    keyboardType: TextInputType.phone,
                    maxLength: 10,
                    inputFormatters: [FilteringTextInputFormatter.digitsOnly],
                  ),
                  _field(
                    _whatsapp,
                    '1.6',
                    'WhatsApp',
                    keyboardType: TextInputType.phone,
                    maxLength: 10,
                    inputFormatters: [FilteringTextInputFormatter.digitsOnly],
                  ),
                  _field(
                    _yearStarted,
                    '1.7',
                    'Year started',
                    keyboardType: TextInputType.number,
                    maxLength: 4,
                    inputFormatters: [FilteringTextInputFormatter.digitsOnly],
                  ),
                  _dropdown(
                    number: '1.8',
                    label: 'Affiliation',
                    value: _affiliation,
                    options: MartialArtsCatalog.affiliations,
                    onChanged: (v) => setState(() => _affiliation = v),
                  ),
                ]),
                _section('2', 'Location & Premises Address', [
                  DynamicLocationHierarchyPicker(
                    api: context.read<AuthState>().api,
                    initialCountry: 'India',
                    initialState: _state,
                    initialDistrict: _city.text.isNotEmpty ? _city.text : null,
                    initialFullAddress: _area.text.isNotEmpty ? _area.text : null,
                    initialCity: _city.text.isNotEmpty ? _city.text : null,
                    isRequired: true,
                    onLocationChanged: ({required country, required state, required district, String? city, String? fullAddress}) {
                      setState(() {
                        _state = state;
                        if (district.isNotEmpty) _city.text = district;
                        if (fullAddress != null && fullAddress.isNotEmpty) _area.text = fullAddress;
                      });
                    },
                  ),
                  const SizedBox(height: 12),
                  _field(
                    _pincode,
                    '2.5',
                    'Pincode',
                    required: true,
                    keyboardType: TextInputType.number,
                    maxLength: 6,
                    inputFormatters: [FilteringTextInputFormatter.digitsOnly],
                  ),
                  _field(_mapLocation, '2.6', 'Google Maps location', hint: 'Paste Maps link (optional)'),
                  const SizedBox(height: 8),
                  ProfileLocationPicker(
                    lat: _lat,
                    lng: _lng,
                    mapLinkController: _mapLocation,
                    pinLabel: '2.7 Pin centre on map',
                    onPinned: (lat, lng) => setState(() {
                      _lat = lat;
                      _lng = lng;
                    }),
                    onError: (msg) => setState(() => _error = msg),
                  ),
                ]),
                _section('3', 'Styles taught', [
                  const Text('3.1 Martial arts styles *', style: TextStyle(fontSize: 13, color: Color(0xFF64748B))),
                  const SizedBox(height: 8),
                  _chips(MartialArtsCatalog.styles, _styles),
                ]),
                _section('4', 'Who can join', [
                  const Text('4.1 Audience *', style: TextStyle(fontSize: 13, color: Color(0xFF64748B))),
                  const SizedBox(height: 8),
                  _chips(MartialArtsCatalog.audiences, _audience),
                  SwitchListTile(
                    contentPadding: EdgeInsets.zero,
                    title: const Text('4.2 Women-only batches'),
                    value: _womenOnly,
                    onChanged: (v) => setState(() => _womenOnly = v),
                  ),
                  SwitchListTile(
                    contentPadding: EdgeInsets.zero,
                    title: const Text('4.3 Female instructor available'),
                    value: _femaleInstructor,
                    onChanged: (v) => setState(() => _femaleInstructor = v),
                  ),
                  const Text('4.4 Age groups', style: TextStyle(fontSize: 13, color: Color(0xFF64748B))),
                  const SizedBox(height: 8),
                  _chips(MartialArtsCatalog.ageGroups, _ageGroups),
                ]),
                _section('5', 'Facilities', [
                  const Text('5.1 Amenities', style: TextStyle(fontSize: 13, color: Color(0xFF64748B))),
                  const SizedBox(height: 8),
                  _chips(MartialArtsCatalog.facilities, _facilities),
                ]),
                _section('6', 'Hours & calendar', [
                  const Text('6.1 Open days *', style: TextStyle(fontSize: 13, color: Color(0xFF64748B))),
                  const SizedBox(height: 8),
                  Wrap(
                    spacing: 8,
                    children: MartialArtsCatalog.days.map((d) {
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
                  OutlinedButton.icon(
                    onPressed: _addBlockedDate,
                    icon: const Icon(Icons.event_busy),
                    label: const Text('6.6 Add leave / blocked date'),
                  ),
                  if (_blockedDates.isNotEmpty)
                    Wrap(
                      spacing: 6,
                      children: _blockedDates
                          .map((d) => InputChip(
                                label: Text(d),
                                onDeleted: () => setState(() => _blockedDates.remove(d)),
                              ))
                          .toList(),
                    ),
                ]),
                _section('7', 'About the centre', [
                  _field(_about, '7.1', 'About', required: true, maxLines: 4),
                  _field(_howWeTeach, '7.2', 'How we teach', required: true, maxLines: 3),
                  const Text('7.3 What we offer *', style: TextStyle(fontSize: 13, color: Color(0xFF64748B))),
                  const SizedBox(height: 8),
                  _chips(MartialArtsCatalog.offers, _offers),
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
                  sectionNumber: '8',
                ),
                _section('9', 'Pricing overview', [
                  _field(_startingFee, '9.1', 'Starting monthly fee (₹)', keyboardType: TextInputType.number),
                ]),
                _section('10', 'Documents (optional)', [
                  const Text(
                    'Uploads are optional. You can add them later.',
                    style: TextStyle(color: Color(0xFF64748B), fontSize: 13),
                  ),
                  const SizedBox(height: 10),
                  _uploadTile(
                    '10.1 Trainer / affiliation certificate',
                    _profile['certificatePath']?.toString(),
                    _uploadingCert,
                    () => _uploadFile(kind: 'cert'),
                  ),
                ]),
                _section('11', 'Centre photos (optional)', [
                  const Text(
                    'Hall, mats, and entrance photos help members choose you.',
                    style: TextStyle(color: Color(0xFF64748B), fontSize: 13),
                  ),
                  const SizedBox(height: 10),
                  _uploadTile(
                    '11.1 Add gallery photos',
                    null,
                    _uploadingGallery,
                    () => _uploadFile(kind: 'gallery'),
                  ),
                  if (_profile['galleryPhotos'] is List && (_profile['galleryPhotos'] as List).isNotEmpty)
                    Wrap(
                      spacing: 8,
                      runSpacing: 8,
                      children: [
                        for (final raw in (_profile['galleryPhotos'] as List))
                          SizedBox(
                            width: 72,
                            height: 72,
                            child: ClipRRect(
                              borderRadius: BorderRadius.circular(8),
                              child: Image.network(
                                raw.toString().startsWith('http') ? raw.toString() : '$_baseUrl${raw.toString()}',
                                fit: BoxFit.cover,
                                errorBuilder: (_, __, ___) => const ColoredBox(
                                  color: Color(0xFFF1F5F9),
                                  child: Icon(Icons.image_outlined),
                                ),
                              ),
                            ),
                          ),
                      ],
                    ),
                ]),
                const SizedBox(height: 8),
                FilledButton(
                  onPressed: _saving ? null : _saveProfile,
                  child: _saving ? const CircularProgressIndicator(strokeWidth: 2, color: Colors.white) : const Text('Save Profile'),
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
        isExpanded: true,
        initialValue: value != null && items.contains(value) ? value : null,
        decoration: InputDecoration(
          labelText: '$number $label${required ? ' *' : ''}',
          helperText: ProfileFieldHelper.instructionForField(label: label, required: required),
          helperMaxLines: 2,
          border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
          filled: true,
          fillColor: Colors.white,
        ),
        items: items.map((o) => DropdownMenuItem(value: o, child: Text(o, overflow: TextOverflow.ellipsis))).toList(),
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

  Widget _timeTile(String label, TimeOfDay? value, void Function(TimeOfDay t) onPicked) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 8),
      child: ListTile(
        contentPadding: EdgeInsets.zero,
        title: Text(label),
        subtitle: Text(value == null ? 'Tap to pick' : MartialArtsCatalog.formatTime(value)),
        trailing: const Icon(Icons.schedule),
        onTap: () => _pickClock(onPicked, value),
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
      subtitle: Text(uploaded ? 'Uploaded' : 'JPG, PNG or PDF · optional'),
      trailing: uploaded
          ? IconButton(icon: const Icon(Icons.visibility_outlined), onPressed: () => _preview(path))
          : const Icon(Icons.chevron_right),
      onTap: loading ? null : onTap,
    );
  }
}
