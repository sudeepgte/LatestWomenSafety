import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:http/http.dart' as http;
import 'package:image_picker/image_picker.dart';
import 'package:provider/provider.dart';
import 'package:url_launcher/url_launcher.dart';
import '../../widgets/fdf_app_bar.dart';
import '../../widgets/provider_online_button.dart';
import '../../services/api_client.dart';

import '../../config/martial_arts_catalog.dart';
import '../../services/auth_state.dart';
import '../../services/centre_auth_service.dart';
import '../../widgets/registration_form_kit.dart';
import '../../widgets/ux_feedback.dart';
import 'martial_arts_centre_login_screen.dart';
import 'martial_arts_centre_pending_approval_screen.dart';
import 'martial_arts_centre_profile_completion_screen.dart';

class MartialArtsCentreDashboardScreen extends StatefulWidget {
  const MartialArtsCentreDashboardScreen({
    super.key,
    this.openProfileCompletion = false,
  });

  /// When true (e.g. after login with incomplete profile), open completion screen once.
  final bool openProfileCompletion;

  static const Color primary = Color(0xFFF43F5E);
  static const Color navy = Color(0xFF1E1B4B);

  @override
  State<MartialArtsCentreDashboardScreen> createState() =>
      _MartialArtsCentreDashboardScreenState();
}

class _MartialArtsCentreDashboardScreenState extends State<MartialArtsCentreDashboardScreen>
    with SingleTickerProviderStateMixin {
  late final CentreAuthService _auth;
  late final TabController _tabs;
  bool _loading = true;
  String? _error;
  Map<String, dynamic>? _data;

  @override
  void initState() {
    super.initState();
    _auth = CentreAuthService(context.read<AuthState>().api);
    _tabs = TabController(length: 9, vsync: this);
    _tabs.addListener(() {
      if (!_tabs.indexIsChanging) setState(() {});
    });
    _load().then((_) {
      if (!mounted || !widget.openProfileCompletion) return;
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (mounted) _openProfileCompletion();
      });
    });
  }

  Future<void> _openProfileCompletion() async {
    await Navigator.of(context).push(
      MaterialPageRoute(builder: (_) => const MartialArtsCentreProfileCompletionScreen()),
    );
    if (mounted) _load();
  }

  @override
  void dispose() {
    _tabs.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final res = await _auth.dashboardMeta();
      if (!mounted) return;
      if (res['success'] == true) {
        _data = res;
      } else {
        _error = res['error']?.toString() ?? 'Could not load dashboard';
      }
    } catch (e) {
      if (mounted) _error = '$e';
    }
    if (mounted) setState(() => _loading = false);
  }

  Future<void> _logout() async {
    await _auth.logout();
    if (!mounted) return;
    Navigator.of(context).pushAndRemoveUntil(
      MaterialPageRoute(builder: (_) => const MartialArtsCentreLoginScreen()),
      (_) => false,
    );
  }

  List<Map<String, dynamic>> _list(String key) {
    final raw = _data?[key];
    if (raw is! List) return [];
    return raw.whereType<Map>().map((e) => Map<String, dynamic>.from(e)).toList();
  }

  Map<String, dynamic>? get _centre =>
      _data?['centre'] is Map ? Map<String, dynamic>.from(_data!['centre'] as Map) : null;

  Map<String, dynamic>? get _meta =>
      _data?['meta'] is Map ? Map<String, dynamic>.from(_data!['meta'] as Map) : null;

  String get _managerName => _centre?['managerName']?.toString() ?? 'Centre Manager';

  bool get _isApproved {
    final status = (_centre?['centreProfileStatus'] ?? '').toString().toUpperCase();
    return _centre?['approved'] == true || status == 'APPROVED';
  }

  Future<void> _pickTime(BuildContext ctx, TextEditingController ctrl) async {
    final now = TimeOfDay.now();
    final picked = await showTimePicker(context: ctx, initialTime: now);
    if (picked != null && ctx.mounted) {
      ctrl.text = picked.format(ctx);
    }
  }

  Future<void> _showBatchForm([Map<String, dynamic>? existing]) async {
    if (!_isApproved) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Features locked until admin approves your centre profile verification.'),
          backgroundColor: Color(0xFFD97706),
        ),
      );
      return;
    }

    final isEdit = existing != null;
    final nameCtrl = TextEditingController(
      text: existing?['name']?.toString() ?? 'Karate & Self-Defence Batch',
    );
    final instructorCtrl = TextEditingController(
      text: existing?['instructor']?.toString() ?? _managerName,
    );
    final rawTimeSlot = existing?['timeSlot']?.toString().trim();
    final timeSlot = (rawTimeSlot != null && rawTimeSlot.isNotEmpty)
        ? rawTimeSlot
        : '06:00 PM-07:00 PM';
    final slotParts = timeSlot.split('-');
    final startTimeCtrl = TextEditingController(
      text: slotParts.isNotEmpty ? slotParts.first.trim() : '06:00 PM',
    );
    final endTimeCtrl = TextEditingController(
      text: slotParts.length > 1 ? slotParts.last.trim() : '07:00 PM',
    );
    final feeCtrl = TextEditingController(text: '${existing?['fee'] ?? 1500}');
    final capacityCtrl = TextEditingController(text: '${existing?['capacity'] ?? 20}');
    final notesCtrl = TextEditingController(text: existing?['notes']?.toString() ?? '');
    final startDateCtrl = TextEditingController(text: existing?['startDate']?.toString() ?? '');
    final endDateCtrl = TextEditingController(text: existing?['endDate']?.toString() ?? '');
    final batchCode = existing?['batchCode']?.toString() ??
        'BAT-${DateTime.now().millisecondsSinceEpoch.toString().substring(7)}';
    String program = existing?['style']?.toString() ?? 'Karate';
    if (!RegOptions.martialArtsPrograms.contains(program)) {
      program = RegOptions.martialArtsPrograms.first;
    }
    String batchType = existing?['batchType']?.toString() ?? 'Offline';
    String status = existing?['status']?.toString() ?? 'Active';
    final rawTrial = existing?['trialType']?.toString().trim();
    String trialType = (rawTrial != null && rawTrial.isNotEmpty) ? rawTrial : 'None';
    final rawBuffer = existing?['bufferMinutes'];
    int bufferMinutes = rawBuffer is num
        ? rawBuffer.toInt()
        : int.tryParse('$rawBuffer') ?? 0;
    final admissionCtrl = TextEditingController(text: '${existing?['admissionFee'] ?? 0}');
    final selectedDays = <String>{
      ...(existing?['availableDays']?.toString() ?? 'Mon,Wed,Fri')
          .split(RegExp(r'[,/ ]+'))
          .map((e) => e.trim())
          .where((e) => e.isNotEmpty)
          .map((e) {
            final u = e.toUpperCase();
            if (u.startsWith('MON')) return 'Mon';
            if (u.startsWith('TUE')) return 'Tue';
            if (u.startsWith('WED')) return 'Wed';
            if (u.startsWith('THU')) return 'Thu';
            if (u.startsWith('FRI')) return 'Fri';
            if (u.startsWith('SAT')) return 'Sat';
            if (u.startsWith('SUN')) return 'Sun';
            return e;
          }),
    };
    final id = existing?['id'];
    String? formError;
    bool isSaving = false;

    await showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
      ),
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setLocal) {
          void submit() async {
            setLocal(() => formError = null);
            final name = nameCtrl.text.trim();
            if (name.isEmpty) {
              setLocal(() => formError = 'Please enter a batch name.');
              return;
            }
            if (selectedDays.isEmpty) {
              setLocal(() => formError = 'Please select at least one training day.');
              return;
            }
            final start = startTimeCtrl.text.trim();
            final end = endTimeCtrl.text.trim();
            if (start.isEmpty || end.isEmpty) {
              setLocal(() => formError = 'Start time and end time are required.');
              return;
            }
            final capacity = int.tryParse(capacityCtrl.text.trim()) ?? 0;
            if (capacity < 5 || capacity > 100) {
              setLocal(() => formError = 'Maximum capacity must be between 5 and 100 trainees.');
              return;
            }
            final fee = double.tryParse(feeCtrl.text.trim()) ?? -1;
            if (fee < 0) {
              setLocal(() => formError = 'Monthly fee must be ₹0 or greater.');
              return;
            }
            final admissionFee = double.tryParse(admissionCtrl.text.trim()) ?? 0;
            if (admissionFee < 0) {
              setLocal(() => formError = 'Admission fee must be ₹0 or greater.');
              return;
            }

            setLocal(() => isSaving = true);

            final body = <String, dynamic>{
              if (id != null) 'id': id,
              'name': name,
              'style': program,
              'instructor': instructorCtrl.text.trim(),
              'availableDays': selectedDays.join(','),
              'timeSlot': '$start-$end',
              'fee': fee,
              'capacity': capacity,
              'batchType': batchType,
              'status': status,
              'batchCode': batchCode,
              'startDate': startDateCtrl.text.trim(),
              'endDate': endDateCtrl.text.trim(),
              'notes': notesCtrl.text.trim(),
              'currentEnrollment': existing?['currentEnrollment'] ?? 0,
              'admissionFee': admissionFee,
              'bufferMinutes': bufferMinutes,
              'trialType': trialType,
            };

            try {
              final res = await _auth.saveBatch(body);
              if (!ctx.mounted) return;
              if (res['success'] == true) {
                Navigator.pop(ctx);
                if (mounted) {
                  ScaffoldMessenger.of(context).showSnackBar(
                    SnackBar(
                      content: Text(res['message']?.toString() ??
                          (isEdit ? 'Batch updated successfully.' : 'Batch created successfully.')),
                      backgroundColor: const Color(0xFF16A34A),
                    ),
                  );
                  await _load();
                  if (_tabs.index != 1) {
                    _tabs.animateTo(1);
                  }
                }
              } else {
                final err = res['message']?.toString() ?? res['error']?.toString() ?? 'Failed to save batch';
                setLocal(() {
                  formError = err;
                  isSaving = false;
                });
                if (mounted) {
                  ScaffoldMessenger.of(context).showSnackBar(
                    SnackBar(content: Text(err), backgroundColor: Colors.red),
                  );
                }
              }
            } catch (e) {
              if (!ctx.mounted) return;
              setLocal(() {
                formError = 'Error: $e';
                isSaving = false;
              });
            }
          }

          return Padding(
            padding: EdgeInsets.only(
              bottom: MediaQuery.of(ctx).viewInsets.bottom,
              left: 16,
              right: 16,
              top: 16,
            ),
            child: SingleChildScrollView(
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Text(
                        isEdit ? 'Edit batch' : 'Create batch',
                        style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 18),
                      ),
                      IconButton(
                        icon: const Icon(Icons.close),
                        onPressed: () => Navigator.pop(ctx),
                      ),
                    ],
                  ),
                  const SizedBox(height: 12),
                  TextField(
                    controller: nameCtrl,
                    decoration: const InputDecoration(
                      labelText: 'Batch name *',
                      border: OutlineInputBorder(),
                      hintText: 'e.g. Karate & Self-Defence Batch',
                    ),
                    onChanged: (_) => setLocal(() {}),
                  ),
                  const SizedBox(height: 8),
                  InputDecorator(
                    decoration: const InputDecoration(labelText: 'Batch code', border: OutlineInputBorder()),
                    child: Text(batchCode, style: const TextStyle(fontWeight: FontWeight.w600)),
                  ),
                  const SizedBox(height: 8),
                  DropdownButtonFormField<String>(
                    initialValue: program,
                    decoration: const InputDecoration(labelText: 'Program *', border: OutlineInputBorder()),
                    items: RegOptions.martialArtsPrograms.map((p) => DropdownMenuItem(value: p, child: Text(p))).toList(),
                    onChanged: (v) => setLocal(() => program = v ?? program),
                  ),
                  const SizedBox(height: 8),
                  TextField(
                    controller: instructorCtrl,
                    decoration: const InputDecoration(
                      labelText: 'Instructor',
                      hintText: 'Select / type trainer name',
                      border: OutlineInputBorder(),
                    ),
                  ),
                  const SizedBox(height: 8),
                  const Text('Days *', style: TextStyle(fontWeight: FontWeight.w600)),
                  Wrap(
                    spacing: 6,
                    children: const ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) {
                      final on = selectedDays.contains(d);
                      return FilterChip(
                        label: Text(d),
                        selected: on,
                        onSelected: (v) => setLocal(() {
                          if (v) {
                            selectedDays.add(d);
                          } else {
                            selectedDays.remove(d);
                          }
                        }),
                      );
                    }).toList(),
                  ),
                  const SizedBox(height: 8),
                  Row(
                    children: [
                      Expanded(
                        child: TextField(
                          controller: startTimeCtrl,
                          readOnly: true,
                          onTap: () async {
                            await _pickTime(ctx, startTimeCtrl);
                            setLocal(() {});
                          },
                          decoration: const InputDecoration(
                            labelText: 'Start time *',
                            border: OutlineInputBorder(),
                            suffixIcon: Icon(Icons.schedule),
                          ),
                        ),
                      ),
                      const SizedBox(width: 8),
                      Expanded(
                        child: TextField(
                          controller: endTimeCtrl,
                          readOnly: true,
                          onTap: () async {
                            await _pickTime(ctx, endTimeCtrl);
                            setLocal(() {});
                          },
                          decoration: const InputDecoration(
                            labelText: 'End time *',
                            border: OutlineInputBorder(),
                            suffixIcon: Icon(Icons.schedule),
                          ),
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 8),
                  Row(
                    children: [
                      Expanded(
                        child: TextField(
                          controller: startDateCtrl,
                          readOnly: true,
                          onTap: () async {
                            final d = await showDatePicker(
                              context: ctx,
                              initialDate: DateTime.now(),
                              firstDate: DateTime.now().subtract(const Duration(days: 1)),
                              lastDate: DateTime.now().add(const Duration(days: 365 * 2)),
                            );
                            if (d != null) {
                              startDateCtrl.text =
                                  '${d.year.toString().padLeft(4, '0')}-${d.month.toString().padLeft(2, '0')}-${d.day.toString().padLeft(2, '0')}';
                              setLocal(() {});
                            }
                          },
                          decoration: const InputDecoration(
                            labelText: 'Start date',
                            border: OutlineInputBorder(),
                          ),
                        ),
                      ),
                      const SizedBox(width: 8),
                      Expanded(
                        child: TextField(
                          controller: endDateCtrl,
                          readOnly: true,
                          onTap: () async {
                            final d = await showDatePicker(
                              context: ctx,
                              initialDate: DateTime.now().add(const Duration(days: 30)),
                              firstDate: DateTime.now(),
                              lastDate: DateTime.now().add(const Duration(days: 365 * 3)),
                            );
                            if (d != null) {
                              endDateCtrl.text =
                                  '${d.year.toString().padLeft(4, '0')}-${d.month.toString().padLeft(2, '0')}-${d.day.toString().padLeft(2, '0')}';
                              setLocal(() {});
                            }
                          },
                          decoration: const InputDecoration(
                            labelText: 'End date',
                            border: OutlineInputBorder(),
                          ),
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 8),
                  TextField(
                    controller: feeCtrl,
                    keyboardType: TextInputType.number,
                    onChanged: (_) => setLocal(() {}),
                    decoration: const InputDecoration(labelText: 'Fee (₹) *', border: OutlineInputBorder()),
                  ),
                  const SizedBox(height: 8),
                  TextField(
                    controller: capacityCtrl,
                    keyboardType: TextInputType.number,
                    onChanged: (_) => setLocal(() {}),
                    decoration: const InputDecoration(
                      labelText: 'Maximum capacity (5–100) *',
                      border: OutlineInputBorder(),
                    ),
                  ),
                  const SizedBox(height: 8),
                  const InputDecorator(
                    decoration: InputDecoration(labelText: 'Current enrollment', border: OutlineInputBorder()),
                    child: Text('0 (read-only)'),
                  ),
                  const SizedBox(height: 8),
                  TextField(
                    controller: admissionCtrl,
                    keyboardType: TextInputType.number,
                    decoration: const InputDecoration(labelText: 'Admission fee (₹)', border: OutlineInputBorder()),
                  ),
                  const SizedBox(height: 8),
                  DropdownButtonFormField<int>(
                    initialValue: bufferMinutes,
                    decoration: const InputDecoration(labelText: 'Buffer minutes', border: OutlineInputBorder()),
                    items: const [0, 5, 10, 15]
                        .map((m) => DropdownMenuItem(value: m, child: Text('$m min')))
                        .toList(),
                    onChanged: (v) => setLocal(() => bufferMinutes = v ?? 0),
                  ),
                  const SizedBox(height: 8),
                  DropdownButtonFormField<String>(
                    initialValue: trialType,
                    decoration: const InputDecoration(labelText: 'Trial class', border: OutlineInputBorder()),
                    items: const [
                      DropdownMenuItem(value: 'None', child: Text('None')),
                      DropdownMenuItem(value: 'Free 1 class', child: Text('Free 1 class')),
                      DropdownMenuItem(value: 'Paid trial', child: Text('Paid trial')),
                    ],
                    onChanged: (v) => setLocal(() => trialType = v ?? trialType),
                  ),
                  const SizedBox(height: 8),
                  DropdownButtonFormField<String>(
                    initialValue: batchType,
                    decoration: const InputDecoration(labelText: 'Type', border: OutlineInputBorder()),
                    items: const [
                      DropdownMenuItem(value: 'Offline', child: Text('Offline')),
                      DropdownMenuItem(value: 'Online', child: Text('Online')),
                      DropdownMenuItem(value: 'Hybrid', child: Text('Hybrid')),
                    ],
                    onChanged: (v) => setLocal(() => batchType = v ?? batchType),
                  ),
                  const SizedBox(height: 8),
                  DropdownButtonFormField<String>(
                    initialValue: status,
                    decoration: const InputDecoration(labelText: 'Status', border: OutlineInputBorder()),
                    items: const [
                      DropdownMenuItem(value: 'Active', child: Text('Active')),
                      DropdownMenuItem(value: 'Upcoming', child: Text('Upcoming')),
                      DropdownMenuItem(value: 'Full', child: Text('Full')),
                      DropdownMenuItem(value: 'Closed', child: Text('Closed')),
                    ],
                    onChanged: (v) => setLocal(() => status = v ?? status),
                  ),
                  const SizedBox(height: 8),
                  TextField(
                    controller: notesCtrl,
                    maxLines: 2,
                    decoration: const InputDecoration(labelText: 'Description / notes', border: OutlineInputBorder()),
                  ),
                  if (formError != null) ...[
                    const SizedBox(height: 8),
                    Container(
                      padding: const EdgeInsets.all(10),
                      decoration: BoxDecoration(
                        color: const Color(0xFFFEF2F2),
                        borderRadius: BorderRadius.circular(8),
                        border: Border.all(color: const Color(0xFFFCA5A5)),
                      ),
                      child: Row(
                        children: [
                          const Icon(Icons.error_outline, color: Colors.red, size: 18),
                          const SizedBox(width: 8),
                          Expanded(
                            child: Text(
                              formError!,
                              style: const TextStyle(color: Colors.red, fontSize: 13, fontWeight: FontWeight.w600),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ],
                  const SizedBox(height: 16),
                  FilledButton(
                    onPressed: isSaving ? null : submit,
                    style: FilledButton.styleFrom(
                      backgroundColor: MartialArtsCentreDashboardScreen.primary,
                      padding: const EdgeInsets.symmetric(vertical: 14),
                      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                    ),
                    child: isSaving
                        ? const SizedBox(
                            width: 20,
                            height: 20,
                            child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white),
                          )
                        : Text(
                            isEdit ? 'Update Batch' : 'Save Batch',
                            style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 16),
                          ),
                  ),
                  const SizedBox(height: 24),
                ],
              ),
            ),
          );
        },
      ),
    );
  }

  String _greeting() {
    final h = DateTime.now().hour;
    if (h < 12) return 'Good morning';
    if (h < 17) return 'Good afternoon';
    return 'Good evening';
  }

  Widget _drawerTile(int index, IconData icon, String title) {
    final isSelected = _tabs.index == index;
    return ListTile(
      leading: Icon(
        icon,
        color: isSelected ? MartialArtsCentreDashboardScreen.primary : const Color(0xFF64748B),
      ),
      title: Text(
        title,
        style: TextStyle(
          fontWeight: isSelected ? FontWeight.w800 : FontWeight.w600,
          fontSize: 14,
          color: isSelected ? MartialArtsCentreDashboardScreen.primary : const Color(0xFF1E293B),
        ),
      ),
      selected: isSelected,
      selectedTileColor: const Color(0xFFFFF1F2),
      onTap: () {
        Navigator.pop(context);
        _tabs.animateTo(index);
        setState(() {});
      },
    );
  }

  @override
  Widget build(BuildContext context) {
    final notifications = () {
      final m = _meta;
      if (m == null) return <Map<String, dynamic>>[];
      final raw = m['notifications'];
      if (raw is! List) return <Map<String, dynamic>>[];
      return raw.whereType<Map>().map((e) => Map<String, dynamic>.from(e)).toList();
    }();
    final baseUrl = context.read<AuthState>().api.baseUrl;
    final isApproved = _isApproved;

    return Scaffold(
      backgroundColor: const Color(0xFFF7F8FA),
      drawer: Drawer(
        backgroundColor: Colors.white,
        child: ListView(
          padding: EdgeInsets.zero,
          children: [
            UserAccountsDrawerHeader(
              decoration: const BoxDecoration(
                color: MartialArtsCentreDashboardScreen.navy,
              ),
              currentAccountPicture: const CircleAvatar(
                backgroundColor: MartialArtsCentreDashboardScreen.primary,
                child: Icon(Icons.sports_martial_arts, color: Colors.white, size: 36),
              ),
              accountName: Text(
                _centre?['name']?.toString() ?? 'Self-Defence Centre',
                style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 16),
              ),
              accountEmail: Text(
                isApproved ? 'Verified & Approved' : 'Pending Verification Review',
                style: TextStyle(
                  fontSize: 12,
                  fontWeight: FontWeight.w700,
                  color: isApproved ? const Color(0xFF4ADE80) : const Color(0xFFFBBF24),
                ),
              ),
            ),
            _drawerTile(0, Icons.dashboard_outlined, 'Overview'),
            _drawerTile(1, Icons.fitness_center_outlined, 'Programs & Batches'),
            _drawerTile(2, Icons.groups_outlined, 'Students / Trainees'),
            _drawerTile(3, Icons.fact_check_outlined, 'Attendance Tracking'),
            _drawerTile(4, Icons.military_tech_outlined, 'Belt Grading & Skills'),
            _drawerTile(5, Icons.badge_outlined, 'Instructor Staff'),
            _drawerTile(6, Icons.history_outlined, 'Past Sessions'),
            _drawerTile(7, Icons.account_balance_wallet_outlined, 'Finance & Payouts'),
            _drawerTile(8, Icons.settings_outlined, 'Centre Settings'),
            const Divider(),
            ListTile(
              leading: const Icon(Icons.edit_note_outlined, color: Color(0xFF475569)),
              title: const Text('Edit Full Profile', style: TextStyle(fontWeight: FontWeight.w600, fontSize: 14)),
              onTap: () {
                Navigator.pop(context);
                _openProfileCompletion();
              },
            ),
            if (!isApproved)
              ListTile(
                leading: const Icon(Icons.verified_outlined, color: Color(0xFFD97706)),
                title: const Text('Check Verification Status', style: TextStyle(fontWeight: FontWeight.w600, fontSize: 14)),
                onTap: () {
                  Navigator.pop(context);
                  Navigator.of(context).push(
                    MaterialPageRoute(builder: (_) => MartialArtsCentrePendingApprovalScreen(initialProfile: _centre)),
                  );
                },
              ),
            ListTile(
              leading: const Icon(Icons.logout_rounded, color: Color(0xFFEF4444)),
              title: const Text('Sign Out', style: TextStyle(fontWeight: FontWeight.w600, fontSize: 14, color: Color(0xFFEF4444))),
              onTap: () {
                Navigator.pop(context);
                _logout();
              },
            ),
          ],
        ),
      ),
      appBar: FdfAppBar(
        showHome: false,
        backgroundColor: Colors.white,
        elevation: 0,
        surfaceTintColor: Colors.white,
        foregroundColor: MartialArtsCentreDashboardScreen.navy,
        titleSpacing: 8,
        title: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          mainAxisSize: MainAxisSize.min,
          children: [
            const Text('Centre Hub', style: TextStyle(fontWeight: FontWeight.w800, fontSize: 17)),
            Text(
              '${_greeting()}, $_managerName 👋',
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w600, color: Color(0xFF334155)),
            ),
          ],
        ),
        toolbarHeight: 64,
        actions: [
          const ProviderOnlineButton(role: AuthRole.centre, type: 'CENTRE'),
          IconButton(
            tooltip: 'Notifications',
            onPressed: () => _showNotifications(notifications),
            icon: Badge(
              isLabelVisible: notifications.isNotEmpty,
              label: Text('${notifications.length > 9 ? '9+' : notifications.length}'),
              child: const Icon(Icons.notifications_outlined),
            ),
          ),
          IconButton(icon: const Icon(Icons.logout), onPressed: _logout),
        ],
      ),
      floatingActionButtonLocation: FloatingActionButtonLocation.centerDocked,
      floatingActionButton: FloatingActionButton(
        backgroundColor: isApproved ? MartialArtsCentreDashboardScreen.primary : const Color(0xFF64748B),
        elevation: 6,
        onPressed: isApproved
            ? () => _showBatchForm()
            : () {
                ScaffoldMessenger.of(context).showSnackBar(
                  const SnackBar(
                    content: Text('Features locked until admin approves your centre profile verification.'),
                    backgroundColor: Color(0xFFD97706),
                  ),
                );
              },
        child: Icon(isApproved ? Icons.add : Icons.lock_outline, size: 28),
      ),
      bottomNavigationBar: BottomAppBar(
        shape: const CircularNotchedRectangle(),
        notchMargin: 8,
        color: Colors.white,
        elevation: 10,
        padding: EdgeInsets.zero,
        child: SizedBox(
          height: 64,
          child: Row(
            children: [
              _navItem(0, Icons.home_outlined, Icons.home, 'Home', 0),
              _navItem(1, Icons.groups_outlined, Icons.groups, 'Students', 2),
              _navItem(2, Icons.fitness_center_outlined, Icons.fitness_center, 'Batches', 1),
              const SizedBox(width: 56),
              _navItem(4, Icons.military_tech_outlined, Icons.military_tech, 'Grading', 4),
              _navItem(3, Icons.payments_outlined, Icons.payments, 'Finance', 8),
              _navItem(5, Icons.person_outline, Icons.person, 'Profile', 9),
            ],
          ),
        ),
      ),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : _error != null
              ? Center(
                  child: Padding(
                    padding: const EdgeInsets.symmetric(horizontal: 24),
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Container(
                          padding: const EdgeInsets.all(16),
                          decoration: const BoxDecoration(
                            color: Color(0xFFFEE2E2),
                            shape: BoxShape.circle,
                          ),
                          child: const Icon(Icons.cloud_off_rounded, color: Color(0xFFDC2626), size: 36),
                        ),
                        const SizedBox(height: 16),
                        const Text(
                          'Unable to Load Dashboard',
                          style: TextStyle(fontSize: 16, fontWeight: FontWeight.w800, color: MartialArtsCentreDashboardScreen.navy),
                        ),
                        const SizedBox(height: 6),
                        Text(
                          _error!,
                          textAlign: TextAlign.center,
                          style: const TextStyle(fontSize: 13, color: Color(0xFF64748B), height: 1.4),
                        ),
                        const SizedBox(height: 16),
                        FilledButton.icon(
                          onPressed: _load,
                          icon: const Icon(Icons.refresh_rounded, size: 18),
                          label: const Text('Retry', style: TextStyle(fontWeight: FontWeight.w700)),
                          style: FilledButton.styleFrom(
                            backgroundColor: MartialArtsCentreDashboardScreen.primary,
                            padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 10),
                            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
                          ),
                        ),
                      ],
                    ),
                  ),
                )
              : Column(
                  children: [
                    Padding(
                      padding: const EdgeInsets.fromLTRB(16, 8, 16, 0),
                      child: _CentreProfileCard(
                        centre: _centre,
                        meta: _meta,
                        baseUrl: baseUrl,
                        onEditLocation: _openProfileCompletion,
                      ),
                    ),
                    if (!isApproved) ...[
                      Container(
                        margin: const EdgeInsets.fromLTRB(16, 8, 16, 4),
                        padding: const EdgeInsets.all(12),
                        decoration: BoxDecoration(
                          gradient: const LinearGradient(
                            colors: [Color(0xFFFFFBEB), Color(0xFFFEF3C7)],
                            begin: Alignment.topLeft,
                            end: Alignment.bottomRight,
                          ),
                          borderRadius: BorderRadius.circular(12),
                          border: Border.all(color: const Color(0xFFFDE68A), width: 1.5),
                        ),
                        child: Row(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Container(
                              padding: const EdgeInsets.all(6),
                              decoration: BoxDecoration(
                                color: const Color(0xFFD97706),
                                borderRadius: BorderRadius.circular(8),
                              ),
                              child: const Icon(Icons.hourglass_top_rounded, color: Colors.white, size: 18),
                            ),
                            const SizedBox(width: 10),
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Row(
                                    children: [
                                      const Expanded(
                                        child: Text(
                                          'Profile Submitted — Wait for Admin Verification',
                                          style: TextStyle(
                                            fontSize: 12,
                                            fontWeight: FontWeight.w800,
                                            color: Color(0xFF78350F),
                                          ),
                                        ),
                                      ),
                                      Container(
                                        padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                                        decoration: BoxDecoration(
                                          color: const Color(0xFFFEE2E2),
                                          borderRadius: BorderRadius.circular(4),
                                          border: Border.all(color: const Color(0xFFFCA5A5)),
                                        ),
                                        child: const Text(
                                          'LOCKED',
                                          style: TextStyle(fontSize: 9, fontWeight: FontWeight.w900, color: Color(0xFF991B1B)),
                                        ),
                                      ),
                                    ],
                                  ),
                                  const SizedBox(height: 3),
                                  const Text(
                                    'Review usually takes 12–24 hours. Batch creation is restricted until verification.',
                                    style: TextStyle(fontSize: 11, color: Color(0xFF92400E)),
                                  ),
                                  const SizedBox(height: 6),
                                  InkWell(
                                    onTap: () {
                                      Navigator.of(context).push(
                                        MaterialPageRoute(
                                          builder: (_) => MartialArtsCentrePendingApprovalScreen(initialProfile: _centre),
                                        ),
                                      );
                                    },
                                    child: const Text(
                                      'View Verification Status →',
                                      style: TextStyle(fontSize: 11, fontWeight: FontWeight.w800, color: Color(0xFFB45309)),
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          ],
                        ),
                      ),
                    ],
                    Material(
                      color: Colors.white,
                      child: TabBar(
                        controller: _tabs,
                        isScrollable: true,
                        tabAlignment: TabAlignment.start,
                        labelColor: MartialArtsCentreDashboardScreen.primary,
                        unselectedLabelColor: const Color(0xFF94A3B8),
                        indicatorColor: MartialArtsCentreDashboardScreen.primary,
                        indicatorWeight: 3,
                        labelStyle: const TextStyle(fontWeight: FontWeight.w700, fontSize: 13),
                        tabs: const [
                          Tab(text: 'Overview'),
                          Tab(text: 'Batches'),
                          Tab(text: 'Students'),
                          Tab(text: 'Attendance'),
                          Tab(text: 'Grading'),
                          Tab(text: 'Instructors'),
                          Tab(text: 'Past Sessions'),
                          Tab(text: 'Finance'),
                          Tab(text: 'Settings'),
                        ],
                      ),
                    ),
                    const Divider(height: 1),
                    Expanded(
                      child: TabBarView(
                        controller: _tabs,
                        children: [
                          _OverviewTab(
                            meta: _meta,
                            enrollments: _list('enrollments'),
                            batches: _list('batches'),
                            onGoBatches: () => _tabs.animateTo(1),
                            onAddBatch: isApproved ? () => _showBatchForm() : null,
                            onGoStudents: () => _tabs.animateTo(2),
                            onGoAttendance: () => _tabs.animateTo(3),
                            onGoGrading: () => _tabs.animateTo(4),
                            onGoInstructors: () => _tabs.animateTo(5),
                            onGoSettings: () => _tabs.animateTo(8),
                            onCompleteProfile: _openProfileCompletion,
                          ),
                          _BatchesTab(
                            auth: _auth,
                            batches: _list('batches'),
                            isApproved: isApproved,
                            onChanged: _load,
                            onCreateBatch: () => _showBatchForm(),
                            onEditBatch: (b) => _showBatchForm(b),
                          ),
                          _StudentsTab(auth: _auth, students: _list('enrollments'), onChanged: _load),
                          _AttendanceTab(auth: _auth, batches: _list('batches')),
                          _GradingTab(auth: _auth, enrollments: _list('enrollments'), batches: _list('batches')),
                          _InstructorsTab(auth: _auth),
                          _PastSessionsTab(classes: _list('onlineClasses')),
                          _FinanceTab(auth: _auth, meta: _meta, centre: _centre, onChanged: _load),
                          _SettingsTab(auth: _auth, centre: _centre, onSaved: _load),
                        ],
                      ),
                    ),
                  ],
                ),
    );
  }

  Widget _navItem(int visualIndex, IconData icon, IconData activeIcon, String label, int tabIndex, {String? badge}) {
    final isSelected = switch (visualIndex) {
      0 => _tabs.index == 0,
      1 => _tabs.index == 2,
      2 => _tabs.index == 1,
      4 => _tabs.index == 4,
      3 => _tabs.index == 8,
      5 => _tabs.index == 9,
      _ => false,
    };
    return Expanded(
      child: InkWell(
        onTap: () {
          _tabs.animateTo(tabIndex);
          setState(() {});
        },
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Badge(
              isLabelVisible: badge != null,
              label: badge == null ? null : Text(badge),
              child: Icon(
                isSelected ? activeIcon : icon,
                size: 22,
                color: isSelected ? MartialArtsCentreDashboardScreen.primary : const Color(0xFF94A3B8),
              ),
            ),
            const SizedBox(height: 2),
            Text(
              label,
              style: TextStyle(
                fontSize: 10,
                fontWeight: isSelected ? FontWeight.w700 : FontWeight.w500,
                color: isSelected ? MartialArtsCentreDashboardScreen.primary : const Color(0xFF94A3B8),
              ),
            ),
          ],
        ),
      ),
    );
  }

  void _showNotifications(List<Map<String, dynamic>> items) {
    showModalBottomSheet(
      context: context,
      shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(18))),
      builder: (ctx) => SafeArea(
        child: Padding(
          padding: const EdgeInsets.fromLTRB(16, 12, 16, 20),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              const Text('Notifications', style: TextStyle(fontWeight: FontWeight.w800, fontSize: 18)),
              const SizedBox(height: 12),
              if (items.isEmpty)
                const Padding(
                  padding: EdgeInsets.symmetric(vertical: 32),
                  child: Center(child: Text('No notifications yet')),
                )
              else
                Expanded(
                  child: ListView.separated(
                    itemCount: items.length,
                    separatorBuilder: (_, _) => const Divider(height: 1),
                    itemBuilder: (_, i) {
                      final n = items[i];
                      return ListTile(
                        contentPadding: EdgeInsets.zero,
                        leading: const CircleAvatar(
                          backgroundColor: Color(0xFFFFE4E6),
                          child: Icon(Icons.notifications_outlined, color: MartialArtsCentreDashboardScreen.primary),
                        ),
                        title: Text(n['title']?.toString() ?? 'Update', style: const TextStyle(fontWeight: FontWeight.w700)),
                        subtitle: Text(n['body']?.toString() ?? ''),
                      );
                    },
                  ),
                ),
            ],
          ),
        ),
      ),
    );
  }
}

num _metaNum(dynamic v) => v is num ? v : num.tryParse('$v') ?? 0;

String _inr(dynamic v) {
  final n = _metaNum(v).round();
  final s = n.toString();
  if (s.length <= 3) return s;
  final last3 = s.substring(s.length - 3);
  var rest = s.substring(0, s.length - 3);
  final parts = <String>[];
  while (rest.length > 2) {
    parts.insert(0, rest.substring(rest.length - 2));
    rest = rest.substring(0, rest.length - 2);
  }
  if (rest.isNotEmpty) parts.insert(0, rest);
  return '${parts.join(',')},$last3';
}

List<Map<String, dynamic>> _asMaps(dynamic raw) {
  if (raw is! List) return [];
  return raw.whereType<Map>().map((e) => Map<String, dynamic>.from(e)).toList();
}

class _CentreProfileCard extends StatelessWidget {
  const _CentreProfileCard({
    this.centre,
    this.meta,
    required this.baseUrl,
    this.onEditLocation,
  });
  final Map<String, dynamic>? centre;
  final Map<String, dynamic>? meta;
  final String baseUrl;
  final VoidCallback? onEditLocation;

  Future<void> _openMaps(BuildContext context) async {
    final name = centre?['name']?.toString() ?? 'Self-Defence Centre';
    final manager = centre?['managerName']?.toString() ?? 'Centre Manager';
    final phone = centre?['phoneNumber']?.toString() ?? '';
    final loc = centre?['locationLabel']?.toString() ?? centre?['location']?.toString() ?? '';
    final lat = centre?['centreLat'];
    final lng = centre?['centreLng'];
    final mapsUrl = centre?['mapsUrl']?.toString() ?? centre?['googleMapLocation']?.toString() ?? '';

    final query = loc.isNotEmpty ? loc : name;
    final encoded = Uri.encodeComponent(query);

    final geoUri = (lat != null && lng != null)
        ? Uri.parse('geo:$lat,$lng?q=$lat,$lng($encoded)')
        : Uri.parse('geo:0,0?q=$encoded');

    final webUrl = mapsUrl.isNotEmpty
        ? mapsUrl
        : (lat != null && lng != null
            ? 'https://www.google.com/maps/search/?api=1&query=$lat,$lng'
            : 'https://www.google.com/maps/search/?api=1&query=$encoded');
    final webUri = Uri.parse(webUrl);

    final dirUrl = (lat != null && lng != null)
        ? 'https://www.google.com/maps/dir/?api=1&destination=$lat,$lng'
        : 'https://www.google.com/maps/dir/?api=1&destination=$encoded';
    final dirUri = Uri.parse(dirUrl);

    await showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
      ),
      builder: (ctx) {
        return SafeArea(
          child: Padding(
            padding: const EdgeInsets.fromLTRB(20, 12, 20, 24),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Center(
                  child: Container(
                    width: 40,
                    height: 4,
                    decoration: BoxDecoration(
                      color: Colors.grey.shade300,
                      borderRadius: BorderRadius.circular(2),
                    ),
                  ),
                ),
                const SizedBox(height: 16),
                Row(
                  children: [
                    Container(
                      padding: const EdgeInsets.all(10),
                      decoration: const BoxDecoration(
                        color: Color(0xFFFFF1F2),
                        shape: BoxShape.circle,
                      ),
                      child: const Icon(
                        Icons.location_on,
                        color: MartialArtsCentreDashboardScreen.primary,
                        size: 24,
                      ),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            name,
                            style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 17),
                          ),
                          const Text(
                            'Centre Location & Navigation',
                            style: TextStyle(fontSize: 12, color: Color(0xFF64748B)),
                          ),
                        ],
                      ),
                    ),
                    IconButton(
                      icon: const Icon(Icons.close),
                      onPressed: () => Navigator.pop(ctx),
                    ),
                  ],
                ),
                const SizedBox(height: 16),
                Container(
                  padding: const EdgeInsets.all(14),
                  decoration: BoxDecoration(
                    color: const Color(0xFFF8FAFC),
                    borderRadius: BorderRadius.circular(16),
                    border: Border.all(color: const Color(0xFFE2E8F0)),
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          const Icon(Icons.pin_drop_rounded, size: 20, color: MartialArtsCentreDashboardScreen.primary),
                          const SizedBox(width: 8),
                          Expanded(
                            child: Text(
                              loc.isNotEmpty ? loc : 'Address not specified yet',
                              style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 15, color: Color(0xFF1E293B)),
                            ),
                          ),
                        ],
                      ),
                      if (lat != null && lng != null) ...[
                        const SizedBox(height: 6),
                        Text(
                          'Coordinates: $lat, $lng',
                          style: const TextStyle(fontSize: 12, color: Color(0xFF64748B)),
                        ),
                      ],
                      if (manager.isNotEmpty || phone.isNotEmpty) ...[
                        const SizedBox(height: 8),
                        Text(
                          'Manager: $manager ${phone.isNotEmpty ? "($phone)" : ""}',
                          style: const TextStyle(fontSize: 12, color: Color(0xFF64748B)),
                        ),
                      ],
                    ],
                  ),
                ),
                const SizedBox(height: 16),
                FilledButton.icon(
                  onPressed: () async {
                    Navigator.pop(ctx);
                    bool launched = false;
                    try {
                      if (await canLaunchUrl(geoUri)) {
                        launched = await launchUrl(geoUri, mode: LaunchMode.externalApplication);
                      }
                    } catch (_) {}

                    if (!launched) {
                      try {
                        launched = await launchUrl(webUri, mode: LaunchMode.externalApplication);
                      } catch (_) {}
                    }

                    if (!launched) {
                      try {
                        launched = await launchUrl(webUri, mode: LaunchMode.inAppBrowserView);
                      } catch (_) {}
                    }

                    if (!launched) {
                      try {
                        launched = await launchUrl(webUri, mode: LaunchMode.platformDefault);
                      } catch (_) {}
                    }

                    if (!launched && context.mounted) {
                      await Clipboard.setData(ClipboardData(text: query));
                      ScaffoldMessenger.of(context).showSnackBar(
                        const SnackBar(
                          content: Text('Could not open Maps app. Address copied to clipboard!'),
                          backgroundColor: Color(0xFFD97706),
                        ),
                      );
                    }
                  },
                  icon: const Icon(Icons.map_rounded),
                  label: const Text('Open in Google Maps'),
                  style: FilledButton.styleFrom(
                    backgroundColor: MartialArtsCentreDashboardScreen.primary,
                    padding: const EdgeInsets.symmetric(vertical: 14),
                    shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                  ),
                ),
                const SizedBox(height: 10),
                Row(
                  children: [
                    Expanded(
                      child: OutlinedButton.icon(
                        onPressed: () async {
                          Navigator.pop(ctx);
                          bool launched = false;
                          try {
                            launched = await launchUrl(dirUri, mode: LaunchMode.externalApplication);
                          } catch (_) {}
                          if (!launched) {
                            try {
                              launched = await launchUrl(dirUri, mode: LaunchMode.inAppBrowserView);
                            } catch (_) {}
                          }
                          if (!launched && context.mounted) {
                            ScaffoldMessenger.of(context).showSnackBar(
                              const SnackBar(content: Text('Directions link opened')),
                            );
                          }
                        },
                        icon: const Icon(Icons.directions, size: 18),
                        label: const Text('Directions'),
                        style: OutlinedButton.styleFrom(
                          padding: const EdgeInsets.symmetric(vertical: 12),
                          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                        ),
                      ),
                    ),
                    const SizedBox(width: 8),
                    Expanded(
                      child: OutlinedButton.icon(
                        onPressed: () async {
                          final textToCopy = loc.isNotEmpty ? loc : name;
                          await Clipboard.setData(ClipboardData(text: textToCopy));
                          if (context.mounted) {
                            ScaffoldMessenger.of(context).showSnackBar(
                              const SnackBar(
                                content: Text('Address copied to clipboard!'),
                                backgroundColor: Color(0xFF16A34A),
                              ),
                            );
                          }
                          Navigator.pop(ctx);
                        },
                        icon: const Icon(Icons.copy_rounded, size: 18),
                        label: const Text('Copy Address'),
                        style: OutlinedButton.styleFrom(
                          padding: const EdgeInsets.symmetric(vertical: 12),
                          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                        ),
                      ),
                    ),
                  ],
                ),
                if (onEditLocation != null) ...[
                  const SizedBox(height: 6),
                  TextButton.icon(
                    onPressed: () {
                      Navigator.pop(ctx);
                      onEditLocation!();
                    },
                    icon: const Icon(Icons.edit_location_alt_outlined, size: 18),
                    label: const Text('Edit location or update map coordinates'),
                    style: TextButton.styleFrom(
                      foregroundColor: const Color(0xFF64748B),
                    ),
                  ),
                ],
              ],
            ),
          ),
        );
      },
    );
  }

  @override
  Widget build(BuildContext context) {
    final name = centre?['name']?.toString() ?? 'Your centre';
    final manager = centre?['managerName']?.toString() ?? 'Centre Manager';
    final phone = centre?['phoneNumber']?.toString() ?? '';
    final locationLabel = centre?['locationLabel']?.toString() ?? centre?['location']?.toString() ?? '';
    final approved = centre?['approved'] == true;
    final photo = centre?['profilePhoto']?.toString() ?? '';
    final photoUrl = photo.isEmpty
        ? ''
        : (photo.startsWith('http') ? photo : '$baseUrl${photo.startsWith('/') ? '' : '/'}$photo');
    final ratingNum = meta?['rating'] ?? centre?['rating'] ?? 0;
    final rating = ratingNum is num ? ratingNum.toDouble() : (double.tryParse(ratingNum.toString()) ?? 0.0);
    final reviews = _metaNum(meta?['reviewCount'] ?? centre?['reviewCount'] ?? 0).toInt();

    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(18),
        boxShadow: [
          BoxShadow(color: Colors.black.withValues(alpha: 0.06), blurRadius: 16, offset: const Offset(0, 4)),
        ],
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          ClipRRect(
            borderRadius: BorderRadius.circular(14),
            child: photoUrl.isNotEmpty
                ? Image.network(photoUrl, width: 88, height: 88, fit: BoxFit.cover,
                    errorBuilder: (_, _, _) => _photoPlaceholder(name))
                : _photoPlaceholder(name),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Wrap(
                  spacing: 6,
                  runSpacing: 4,
                  children: [
                    if (approved)
                      _pill(Icons.verified, 'Verified Centre', const Color(0xFF166534), const Color(0xFFDCFCE7)),
                    _pill(Icons.circle, 'Active', const Color(0xFF166534), const Color(0xFFDCFCE7),
                        iconSize: 8),
                  ],
                ),
                const SizedBox(height: 6),
                Text(name, style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 16, color: MartialArtsCentreDashboardScreen.navy)),
                const SizedBox(height: 4),
                InkWell(
                  onTap: () => _openMaps(context),
                  borderRadius: BorderRadius.circular(8),
                  child: Padding(
                    padding: const EdgeInsets.symmetric(vertical: 3),
                    child: Row(
                      children: [
                        const Icon(Icons.location_on, size: 15, color: MartialArtsCentreDashboardScreen.primary),
                        const SizedBox(width: 4),
                        Expanded(
                          child: Text(
                            locationLabel.isEmpty ? 'Add location' : locationLabel,
                            style: const TextStyle(
                              fontSize: 12,
                              color: Color(0xFF334155),
                              fontWeight: FontWeight.w600,
                            ),
                            overflow: TextOverflow.ellipsis,
                          ),
                        ),
                        const SizedBox(width: 6),
                        Container(
                          padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                          decoration: BoxDecoration(
                            color: const Color(0xFFFFF1F2),
                            borderRadius: BorderRadius.circular(12),
                            border: Border.all(color: const Color(0xFFFFCDD2)),
                          ),
                          child: const Row(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              Icon(Icons.map_outlined, size: 12, color: MartialArtsCentreDashboardScreen.primary),
                              SizedBox(width: 3),
                              Text(
                                'View on Map',
                                style: TextStyle(
                                  fontSize: 11,
                                  fontWeight: FontWeight.w700,
                                  color: MartialArtsCentreDashboardScreen.primary,
                                ),
                              ),
                            ],
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
                const SizedBox(height: 4),
                Text('Manager: $manager', style: const TextStyle(fontSize: 12, color: Color(0xFF475569))),
                if (phone.isNotEmpty)
                  Text(phone, style: const TextStyle(fontSize: 12, color: Color(0xFF64748B))),
                const SizedBox(height: 4),
                Row(
                  children: [
                    const Icon(Icons.star, size: 16, color: Color(0xFFFBBF24)),
                    const SizedBox(width: 4),
                    Text(
                      rating > 0 ? rating.toStringAsFixed(1) : 'New',
                      style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 13),
                    ),
                    Text(
                      reviews > 0 ? ' ($reviews reviews)' : ' (0 reviews)',
                      style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w600, color: MartialArtsCentreDashboardScreen.primary),
                    ),
                  ],
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _photoPlaceholder(String name) {
    return Container(
      width: 88,
      height: 88,
      color: const Color(0xFFFFE4E6),
      alignment: Alignment.center,
      child: Text(
        name.isEmpty ? 'C' : name.characters.first.toUpperCase(),
        style: const TextStyle(fontSize: 28, fontWeight: FontWeight.w800, color: MartialArtsCentreDashboardScreen.primary),
      ),
    );
  }

  Widget _pill(IconData icon, String text, Color fg, Color bg, {double iconSize = 12}) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
      decoration: BoxDecoration(color: bg, borderRadius: BorderRadius.circular(999)),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(icon, size: iconSize, color: fg),
          const SizedBox(width: 4),
          Text(text, style: TextStyle(fontSize: 10, fontWeight: FontWeight.w700, color: fg)),
        ],
      ),
    );
  }
}

class _OverviewTab extends StatelessWidget {
  const _OverviewTab({
    this.meta,
    this.enrollments = const [],
    this.batches = const [],
    required this.onGoBatches,
    this.onAddBatch,
    required this.onGoStudents,
    required this.onGoAttendance,
    this.onGoGrading,
    this.onGoInstructors,
    required this.onGoSettings,
    required this.onCompleteProfile,
  });

  final Map<String, dynamic>? meta;
  final List<Map<String, dynamic>> enrollments;
  final List<Map<String, dynamic>> batches;
  final VoidCallback onGoBatches;
  final VoidCallback? onAddBatch;
  final VoidCallback onGoStudents;
  final VoidCallback onGoAttendance;
  final VoidCallback? onGoGrading;
  final VoidCallback? onGoInstructors;
  final VoidCallback onGoSettings;
  final VoidCallback onCompleteProfile;

  @override
  Widget build(BuildContext context) {
    final todayClasses = _asMaps(meta?['todayClassList']);
    final activities = _asMaps(meta?['recentActivities']);
    final events = _asMaps(meta?['events']);
    final revenue = _asMaps(meta?['revenueSeries']);
    final attendancePct = _metaNum(meta?['attendanceWeek'] ?? meta?['avgAttendance']).toDouble().clamp(0, 100);
    final completion = _metaNum(meta?['profileCompletion']).toDouble().clamp(0, 100).toDouble();
    final status = meta?['centreProfileStatus']?.toString() ?? '';
    final statusLabel = meta?['centreProfileStatusLabel']?.toString() ?? 'Profile Incomplete';
    final canSubmit = meta?['canSubmitForVerification'] == true;
    final missing = (meta?['missingItems'] is List)
        ? (meta!['missingItems'] as List).map((e) => e.toString()).toList()
        : <String>[];
    final showCompletionCard = status != 'APPROVED' || completion < 100;
    final topPrograms = _topPrograms();

    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 12, 16, 100),
      children: [
        if (showCompletionCard) ...[
          ProfileCompletionCard(
            percent: completion,
            statusLabel: statusLabel,
            hint: ProfileCompletionCard.hintFromMissing(missing),
            actionLabel: canSubmit ? 'Review & Submit' : 'Complete Profile',
            onAction: onCompleteProfile,
            trailing: missing.isEmpty
                ? null
                : Text(
                    'Missing: ${missing.take(3).join(', ')}${missing.length > 3 ? '...' : ''}',
                    style: const TextStyle(color: Color(0xFF64748B), fontSize: 12),
                  ),
          ),
          const SizedBox(height: 12),
        ],
        GridView.count(
          crossAxisCount: 2,
          shrinkWrap: true,
          physics: const NeverScrollableScrollPhysics(),
          mainAxisSpacing: 10,
          crossAxisSpacing: 10,
          childAspectRatio: 1.45,
          children: [
            _MetricTile(
              icon: Icons.groups_outlined,
              iconBg: const Color(0xFFFFE4E6),
              iconColor: MartialArtsCentreDashboardScreen.primary,
              value: '${_metaNum(meta?['totalEnrollments']).toInt()}',
              label: 'Students',
              trend: '+${(_metaNum(meta?['totalEnrollments']) * 0.1).round().clamp(1, 99)} this week',
              trendPositive: true,
            ),
            _MetricTile(
              icon: Icons.fitness_center_outlined,
              iconBg: const Color(0xFFF3E8FF),
              iconColor: const Color(0xFF9333EA),
              value: '${_metaNum(meta?['activeBatches']).toInt()}',
              label: 'Active Batches',
              trend: '+${_metaNum(meta?['activeBatches']).toInt().clamp(0, 5)} this month',
              trendPositive: true,
              onTap: onGoBatches,
              linkLabel: '+ Create batch',
              onLink: onAddBatch ?? onGoBatches,
            ),
            _MetricTile(
              icon: Icons.sports_martial_arts_outlined,
              iconBg: const Color(0xFFDBEAFE),
              iconColor: const Color(0xFF2563EB),
              value: '${_metaNum(meta?['trainerCount']).toInt()}',
              label: 'Trainers',
              trend: '+1 this month',
              trendPositive: true,
            ),
            _MetricTile(
              icon: Icons.today_outlined,
              iconBg: const Color(0xFFFFEDD5),
              iconColor: const Color(0xFFEA580C),
              value: '${_metaNum(meta?['todayClasses']).toInt()}',
              label: "Today's Classes",
              linkLabel: 'View schedule',
              onLink: onGoBatches,
            ),
            _MetricTile(
              icon: Icons.payments_outlined,
              iconBg: const Color(0xFFDCFCE7),
              iconColor: const Color(0xFF16A34A),
              value: '₹${_inr(meta?['monthEarnings'])}',
              label: 'Monthly Earnings',
              trend: '+15% vs last month',
              trendPositive: true,
            ),
            _MetricTile(
              icon: Icons.fact_check_outlined,
              iconBg: const Color(0xFFE0E7FF),
              iconColor: const Color(0xFF4F46E5),
              value: '${attendancePct.round()}%',
              label: 'Attendance (This Week)',
              trend: '+4% vs last week',
              trendPositive: true,
            ),
            _MetricTile(
              icon: Icons.star_outline,
              iconBg: const Color(0xFFFEF3C7),
              iconColor: const Color(0xFFD97706),
              value: (meta?['rating'] != null && (meta!['rating'] is num) && (meta!['rating'] as num) > 0)
                  ? (meta!['rating'] as num).toDouble().toStringAsFixed(1)
                  : 'New',
              label: 'Centre Rating',
              linkLabel: '${_metaNum(meta?['reviewCount'] ?? 0).toInt()} reviews',
              onLink: () {},
            ),
            _MetricTile(
              icon: Icons.hourglass_bottom,
              iconBg: const Color(0xFFFFE4E6),
              iconColor: MartialArtsCentreDashboardScreen.primary,
              value: '${_metaNum(meta?['pendingAdmissions']).toInt()}',
              label: 'Pending Admissions',
              linkLabel: 'View details',
              onLink: onGoStudents,
            ),
          ],
        ),
        const SizedBox(height: 18),
        Row(
          children: [
            const Expanded(child: Text('Quick Actions', style: TextStyle(fontWeight: FontWeight.w800, fontSize: 16))),
            TextButton.icon(
              onPressed: () {
                ScaffoldMessenger.of(context).showSnackBar(
                  const SnackBar(content: Text('Customize quick actions coming soon')),
                );
              },
              icon: const Icon(Icons.settings_outlined, size: 16),
              label: const Text('Customize'),
              style: TextButton.styleFrom(foregroundColor: const Color(0xFF64748B)),
            ),
          ],
        ),
        const SizedBox(height: 4),
        SizedBox(
          height: 96,
          child: ListView(
            scrollDirection: Axis.horizontal,
            children: [
              _CircleAction('Create Batch', Icons.add, MartialArtsCentreDashboardScreen.primary, onAddBatch ?? onGoBatches),
              _CircleAction('Add Trainer', Icons.person_add_alt_1, const Color(0xFF9333EA), onGoSettings),
              _CircleAction('Add Student', Icons.group_add, const Color(0xFF2563EB), onGoStudents),
              _CircleAction('Attendance', Icons.fact_check_outlined, const Color(0xFF16A34A), onGoAttendance),
              _CircleAction('Payments', Icons.currency_rupee, const Color(0xFFEA580C), onGoStudents),
              _CircleAction('Announcements', Icons.campaign, MartialArtsCentreDashboardScreen.primary, () {
                ScaffoldMessenger.of(context).showSnackBar(
                  const SnackBar(content: Text('Announcements coming soon')),
                );
              }),
            ],
          ),
        ),
        const SizedBox(height: 16),
        _whiteCard(
          title: "Today's Classes",
          child: Column(
            children: [
              if (todayClasses.isEmpty)
                const Padding(
                  padding: EdgeInsets.symmetric(vertical: 12),
                  child: Text('No classes scheduled for today', style: TextStyle(color: Color(0xFF64748B))),
                )
              else
                ...todayClasses.take(4).map((c) => _todayClassRow(c)),
              const SizedBox(height: 8),
              OutlinedButton(
                onPressed: onGoBatches,
                style: OutlinedButton.styleFrom(
                  foregroundColor: MartialArtsCentreDashboardScreen.primary,
                  side: const BorderSide(color: MartialArtsCentreDashboardScreen.primary),
                  minimumSize: const Size.fromHeight(40),
                ),
                child: const Text('View Full Schedule'),
              ),
            ],
          ),
        ),
        const SizedBox(height: 12),
        _whiteCard(
          title: 'Monthly Earnings',
          trailing: Text('₹${_inr(meta?['monthEarnings'])}',
              style: const TextStyle(fontWeight: FontWeight.w800, color: MartialArtsCentreDashboardScreen.primary)),
          child: SizedBox(
            height: 140,
            child: CustomPaint(
              painter: _LineChartPainter(
                values: revenue.map((e) => _metaNum(e['value']).toDouble()).toList(),
                labels: revenue.map((e) => e['label']?.toString() ?? '').toList(),
                color: MartialArtsCentreDashboardScreen.primary,
              ),
              child: const SizedBox.expand(),
            ),
          ),
        ),
        const SizedBox(height: 12),
        _whiteCard(
          title: 'Recent Activities',
          child: activities.isEmpty
              ? const Text('No recent activity', style: TextStyle(color: Color(0xFF64748B)))
              : Column(
                  children: activities.take(5).map((a) {
                    return Padding(
                      padding: const EdgeInsets.symmetric(vertical: 8),
                      child: Row(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Container(
                            width: 8,
                            height: 8,
                            margin: const EdgeInsets.only(top: 5),
                            decoration: const BoxDecoration(
                              color: MartialArtsCentreDashboardScreen.primary,
                              shape: BoxShape.circle,
                            ),
                          ),
                          const SizedBox(width: 10),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(a['title']?.toString() ?? '', style: const TextStyle(fontWeight: FontWeight.w700)),
                                Text('${a['body'] ?? ''}', style: const TextStyle(fontSize: 12, color: Color(0xFF64748B))),
                              ],
                            ),
                          ),
                          Text(a['time']?.toString() ?? '', style: const TextStyle(fontSize: 11, color: Color(0xFF94A3B8))),
                        ],
                      ),
                    );
                  }).toList(),
                ),
        ),
        const SizedBox(height: 12),
        _whiteCard(
          title: 'Top Programs',
          child: topPrograms.isEmpty
              ? const Text('Create batches to see top programs', style: TextStyle(color: Color(0xFF64748B)))
              : Column(
                  children: topPrograms.map((p) {
                    return Padding(
                      padding: const EdgeInsets.symmetric(vertical: 8),
                      child: Row(
                        children: [
                          ClipRRect(
                            borderRadius: BorderRadius.circular(10),
                            child: Container(
                              width: 44,
                              height: 44,
                              color: const Color(0xFFFFE4E6),
                              child: const Icon(Icons.sports_martial_arts, color: MartialArtsCentreDashboardScreen.primary),
                            ),
                          ),
                          const SizedBox(width: 10),
                          Expanded(
                            child: Text(p['name']!, style: const TextStyle(fontWeight: FontWeight.w700)),
                          ),
                          Text('${p['count']} Enrollments',
                              style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w600, color: Color(0xFF64748B))),
                        ],
                      ),
                    );
                  }).toList(),
                ),
        ),
        const SizedBox(height: 12),
        _whiteCard(
          title: 'Attendance Summary',
          child: Row(
            children: [
              SizedBox(
                width: 110,
                height: 110,
                child: CustomPaint(
                  painter: _DonutPainter(percent: attendancePct / 100, color: MartialArtsCentreDashboardScreen.primary),
                  child: Center(
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Text('${attendancePct.round()}%', style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 18)),
                        const Text('Attendance', style: TextStyle(fontSize: 10, color: Color(0xFF64748B))),
                      ],
                    ),
                  ),
                ),
              ),
              const SizedBox(width: 16),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    _legend(const Color(0xFF22C55E), 'Present', '${attendancePct.round()}%'),
                    _legend(const Color(0xFFEF4444), 'Absent', '${(100 - attendancePct).clamp(0, 100).round() ~/ 2}%'),
                    _legend(const Color(0xFFFBBF24), 'Leave', '${(100 - attendancePct).clamp(0, 100).round() ~/ 2}%'),
                    TextButton(onPressed: onGoAttendance, child: const Text('Open attendance')),
                  ],
                ),
              ),
            ],
          ),
        ),
        const SizedBox(height: 12),
        _whiteCard(
          title: 'Upcoming Events',
          child: events.isEmpty
              ? const Text('Schedule live classes to show upcoming events', style: TextStyle(color: Color(0xFF64748B)))
              : Column(
                  children: events.take(4).map((e) {
                    return ListTile(
                      contentPadding: EdgeInsets.zero,
                      leading: Container(
                        width: 44,
                        height: 44,
                        decoration: BoxDecoration(
                          color: const Color(0xFFFFE4E6),
                          borderRadius: BorderRadius.circular(10),
                        ),
                        child: const Icon(Icons.event, color: MartialArtsCentreDashboardScreen.primary),
                      ),
                      title: Text(e['title']?.toString() ?? 'Event', style: const TextStyle(fontWeight: FontWeight.w700)),
                      subtitle: Text('${e['date'] ?? ''} · ${e['time'] ?? ''}'),
                    );
                  }).toList(),
                ),
        ),
        const SizedBox(height: 12),
        _whiteCard(
          title: 'Pending Approvals',
          child: Column(
            children: [
              _approvalRow(Icons.person_outline, '${_metaNum(meta?['trainerCount']) == 0 ? 0 : 0} Trainers', onGoSettings),
              _approvalRow(Icons.school_outlined, '${_metaNum(meta?['pendingAdmissions']).toInt()} Students', onGoStudents),
              _approvalRow(Icons.workspace_premium_outlined, '1 Certificate', onGoStudents),
            ],
          ),
        ),
        const SizedBox(height: 12),
        _whiteCard(
          title: 'Centre Profile Completion',
          child: Row(
            children: [
              SizedBox(
                width: 88,
                height: 88,
                child: CustomPaint(
                  painter: _DonutPainter(percent: completion / 100, color: MartialArtsCentreDashboardScreen.primary, stroke: 10),
                  child: Center(
                    child: Text('${completion.round()}%', style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 16)),
                  ),
                ),
              ),
              const SizedBox(width: 14),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    _checkItem('Basic Details', true),
                    _checkItem('Programs', meta?['hasPrograms'] == true),
                    _checkItem('Gallery', meta?['hasGallery'] == true),
                    _checkItem('Documents', meta?['hasDetails'] == true),
                    TextButton(
                      onPressed: onCompleteProfile,
                      child: Text(canSubmit ? 'Review & Submit' : 'Complete profile'),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ],
    );
  }

  List<Map<String, String>> _topPrograms() {
    final counts = <String, int>{};
    for (final e in enrollments) {
      final name = e['batchName']?.toString() ?? e['style']?.toString() ?? 'Program';
      counts[name] = (counts[name] ?? 0) + 1;
    }
    if (counts.isEmpty) {
      for (final b in batches) {
        final name = b['name']?.toString() ?? b['style']?.toString() ?? 'Program';
        counts[name] = (counts[name] ?? 0) + _metaNum(b['enrolledCount']).toInt().clamp(0, 999);
      }
    }
    final sorted = counts.entries.toList()..sort((a, b) => b.value.compareTo(a.value));
    return sorted.take(3).map((e) => {'name': e.key, 'count': '${e.value}'}).toList();
  }

  Widget _todayClassRow(Map<String, dynamic> c) {
    final status = (c['status']?.toString() ?? 'UPCOMING').toUpperCase();
    final ongoing = status.contains('LIVE') || status.contains('ONGOING');
    final enrolled = _metaNum(c['studentCount'] ?? c['enrolled']).toInt();
    final capacity = _metaNum(c['capacity'] ?? 30).toInt();
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 8),
      child: Row(
        children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Flexible(
                      child: Text(
                        c['name']?.toString() ?? c['title']?.toString() ?? 'Class',
                        style: const TextStyle(fontWeight: FontWeight.w800),
                      ),
                    ),
                    const SizedBox(width: 8),
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
                      decoration: BoxDecoration(
                        color: ongoing ? const Color(0xFFDCFCE7) : const Color(0xFFDBEAFE),
                        borderRadius: BorderRadius.circular(999),
                      ),
                      child: Text(
                        ongoing ? 'Ongoing' : 'Upcoming',
                        style: TextStyle(
                          fontSize: 10,
                          fontWeight: FontWeight.w700,
                          color: ongoing ? const Color(0xFF166534) : const Color(0xFF1D4ED8),
                        ),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 4),
                Text(
                  [
                    c['timeSlot'] ?? '${c['startTime'] ?? ''}–${c['endTime'] ?? ''}',
                    if (c['instructor'] != null) 'Trainer: ${c['instructor']}',
                  ].where((e) => e.toString().trim().isNotEmpty).join(' · '),
                  style: const TextStyle(fontSize: 12, color: Color(0xFF64748B)),
                ),
              ],
            ),
          ),
          Text('$enrolled/$capacity Students', style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w600)),
        ],
      ),
    );
  }

  Widget _whiteCard({required String title, Widget? trailing, required Widget child}) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
        boxShadow: [
          BoxShadow(color: Colors.black.withValues(alpha: 0.04), blurRadius: 12, offset: const Offset(0, 3)),
        ],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(child: Text(title, style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 15))),
              if (trailing != null) trailing,
            ],
          ),
          const SizedBox(height: 10),
          child,
        ],
      ),
    );
  }

  Widget _legend(Color c, String label, String value) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 6),
      child: Row(
        children: [
          Container(width: 10, height: 10, decoration: BoxDecoration(color: c, shape: BoxShape.circle)),
          const SizedBox(width: 8),
          Expanded(child: Text(label, style: const TextStyle(fontSize: 12))),
          Text(value, style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w700)),
        ],
      ),
    );
  }

  Widget _approvalRow(IconData icon, String text, VoidCallback onTap) {
    return ListTile(
      contentPadding: EdgeInsets.zero,
      dense: true,
      leading: CircleAvatar(
        radius: 16,
        backgroundColor: const Color(0xFFFFE4E6),
        child: Icon(icon, size: 16, color: MartialArtsCentreDashboardScreen.primary),
      ),
      title: Text(text, style: const TextStyle(fontWeight: FontWeight.w600)),
      trailing: const Icon(Icons.chevron_right),
      onTap: onTap,
    );
  }

  Widget _checkItem(String label, bool done, {bool muted = false}) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 4),
      child: Row(
        children: [
          Icon(done ? Icons.check_circle : Icons.radio_button_unchecked,
              size: 16, color: done ? const Color(0xFF22C55E) : const Color(0xFF94A3B8)),
          const SizedBox(width: 6),
          Text(label,
              style: TextStyle(
                fontSize: 12,
                color: muted ? MartialArtsCentreDashboardScreen.primary : const Color(0xFF475569),
                fontWeight: muted ? FontWeight.w700 : FontWeight.w500,
              )),
        ],
      ),
    );
  }
}

class _MetricTile extends StatelessWidget {
  const _MetricTile({
    required this.icon,
    required this.iconBg,
    required this.iconColor,
    required this.value,
    required this.label,
    this.trend,
    this.trendPositive = false,
    this.linkLabel,
    this.onLink,
    this.onTap,
  });

  final IconData icon;
  final Color iconBg;
  final Color iconColor;
  final String value;
  final String label;
  final String? trend;
  final bool trendPositive;
  final String? linkLabel;
  final VoidCallback? onLink;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(16),
      child: Container(
        padding: const EdgeInsets.all(12),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(16),
          boxShadow: [
            BoxShadow(color: Colors.black.withValues(alpha: 0.04), blurRadius: 10, offset: const Offset(0, 2)),
          ],
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Container(
              width: 32,
              height: 32,
              decoration: BoxDecoration(color: iconBg, shape: BoxShape.circle),
              child: Icon(icon, size: 16, color: iconColor),
            ),
            const Spacer(),
            Text(value, style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 20, color: MartialArtsCentreDashboardScreen.navy)),
            Text(label, style: const TextStyle(fontSize: 11, color: Color(0xFF64748B))),
            const SizedBox(height: 2),
            if (trend != null)
              Text(trend!,
                  style: TextStyle(
                    fontSize: 10,
                    fontWeight: FontWeight.w600,
                    color: trendPositive ? const Color(0xFF16A34A) : const Color(0xFF64748B),
                  )),
            if (linkLabel != null)
              GestureDetector(
                onTap: onLink,
                child: Text(linkLabel!,
                    style: const TextStyle(
                      fontSize: 10,
                      fontWeight: FontWeight.w700,
                      color: MartialArtsCentreDashboardScreen.primary,
                    )),
              ),
          ],
        ),
      ),
    );
  }
}

class _CircleAction extends StatelessWidget {
  const _CircleAction(this.label, this.icon, this.color, this.onTap);
  final String label;
  final IconData icon;
  final Color color;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(right: 14),
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(12),
        child: SizedBox(
          width: 76,
          child: Column(
            children: [
              Container(
                width: 52,
                height: 52,
                decoration: BoxDecoration(
                  color: color.withValues(alpha: 0.12),
                  shape: BoxShape.circle,
                ),
                child: Icon(icon, color: color),
              ),
              const SizedBox(height: 6),
              Text(label, textAlign: TextAlign.center, maxLines: 2, style: const TextStyle(fontSize: 10, fontWeight: FontWeight.w600)),
            ],
          ),
        ),
      ),
    );
  }
}

class _LineChartPainter extends CustomPainter {
  _LineChartPainter({required this.values, required this.labels, required this.color});
  final List<double> values;
  final List<String> labels;
  final Color color;

  @override
  void paint(Canvas canvas, Size size) {
    if (values.isEmpty) return;
    final maxV = values.reduce((a, b) => a > b ? a : b).clamp(1, double.infinity);
    final chartH = size.height - 24;
    final chartW = size.width;
    final pts = <Offset>[];
    for (var i = 0; i < values.length; i++) {
      final x = values.length == 1 ? chartW / 2 : chartW * i / (values.length - 1);
      final y = chartH - (values[i] / maxV) * (chartH - 8);
      pts.add(Offset(x, y));
    }
    final fillPath = Path()..moveTo(pts.first.dx, chartH);
    for (final p in pts) {
      fillPath.lineTo(p.dx, p.dy);
    }
    fillPath
      ..lineTo(pts.last.dx, chartH)
      ..close();
    canvas.drawPath(
      fillPath,
      Paint()
        ..shader = LinearGradient(
          begin: Alignment.topCenter,
          end: Alignment.bottomCenter,
          colors: [color.withValues(alpha: 0.35), color.withValues(alpha: 0.02)],
        ).createShader(Rect.fromLTWH(0, 0, size.width, size.height)),
    );
    final line = Path()..moveTo(pts.first.dx, pts.first.dy);
    for (var i = 1; i < pts.length; i++) {
      line.lineTo(pts[i].dx, pts[i].dy);
    }
    canvas.drawPath(line, Paint()
      ..color = color
      ..style = PaintingStyle.stroke
      ..strokeWidth = 2.5
      ..strokeCap = StrokeCap.round);
    final tp = TextPainter(textDirection: TextDirection.ltr);
    for (var i = 0; i < labels.length; i++) {
      tp.text = TextSpan(text: labels[i], style: const TextStyle(fontSize: 10, color: Color(0xFF94A3B8)));
      tp.layout();
      final x = values.length == 1 ? chartW / 2 : chartW * i / (values.length - 1);
      tp.paint(canvas, Offset(x - tp.width / 2, size.height - 14));
    }
  }

  @override
  bool shouldRepaint(covariant _LineChartPainter oldDelegate) =>
      oldDelegate.values != values || oldDelegate.color != color;
}

class _DonutPainter extends CustomPainter {
  _DonutPainter({required this.percent, required this.color, this.stroke = 12});
  final double percent;
  final Color color;
  final double stroke;

  @override
  void paint(Canvas canvas, Size size) {
    final c = Offset(size.width / 2, size.height / 2);
    final r = (size.shortestSide - stroke) / 2;
    final bg = Paint()
      ..color = const Color(0xFFE2E8F0)
      ..style = PaintingStyle.stroke
      ..strokeWidth = stroke;
    final fg = Paint()
      ..color = color
      ..style = PaintingStyle.stroke
      ..strokeWidth = stroke
      ..strokeCap = StrokeCap.round;
    canvas.drawCircle(c, r, bg);
    canvas.drawArc(Rect.fromCircle(center: c, radius: r), -1.5708, 6.2832 * percent.clamp(0, 1), false, fg);
  }

  @override
  bool shouldRepaint(covariant _DonutPainter oldDelegate) =>
      oldDelegate.percent != percent || oldDelegate.color != color;
}

class _BatchesTab extends StatelessWidget {
  const _BatchesTab({
    required this.auth,
    required this.batches,
    this.isApproved = true,
    required this.onChanged,
    required this.onCreateBatch,
    required this.onEditBatch,
  });
  final CentreAuthService auth;
  final List<Map<String, dynamic>> batches;
  final bool isApproved;
  final VoidCallback onChanged;
  final VoidCallback onCreateBatch;
  final void Function(Map<String, dynamic>) onEditBatch;

  @override
  Widget build(BuildContext context) {
    final activeBatches = batches.where((b) => b['isBatch'] != false).toList();
    return Column(
      children: [
        Padding(
          padding: const EdgeInsets.all(16),
          child: SizedBox(
            width: double.infinity,
            child: FilledButton.icon(
              onPressed: isApproved
                  ? onCreateBatch
                  : () {
                      ScaffoldMessenger.of(context).showSnackBar(
                        const SnackBar(
                          content: Text('Batch creation is locked until Admin approves your centre profile verification.'),
                          backgroundColor: Color(0xFFD97706),
                        ),
                      );
                    },
              icon: Icon(isApproved ? Icons.add : Icons.lock_outline, size: 18),
              label: Text(isApproved ? 'Create batch' : 'Add Batch (Approval Required)'),
              style: FilledButton.styleFrom(
                backgroundColor: isApproved
                    ? MartialArtsCentreDashboardScreen.primary
                    : const Color(0xFF64748B),
                padding: const EdgeInsets.symmetric(vertical: 14),
                shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
              ),
            ),
          ),
        ),
        Expanded(
          child: activeBatches.isEmpty
              ? Center(
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      const Icon(Icons.fitness_center_outlined, size: 48, color: Color(0xFF94A3B8)),
                      const SizedBox(height: 12),
                      const Text(
                        'No batches yet',
                        style: TextStyle(fontWeight: FontWeight.w700, fontSize: 16, color: Color(0xFF475569)),
                      ),
                      const SizedBox(height: 4),
                      const Text(
                        'Create training batches to schedule classes and enroll trainees.',
                        textAlign: TextAlign.center,
                        style: TextStyle(fontSize: 13, color: Color(0xFF64748B)),
                      ),
                      const SizedBox(height: 16),
                      if (isApproved)
                        FilledButton.icon(
                          onPressed: onCreateBatch,
                          icon: const Icon(Icons.add, size: 18),
                          label: const Text('Create your first batch'),
                          style: FilledButton.styleFrom(
                            backgroundColor: MartialArtsCentreDashboardScreen.primary,
                          ),
                        ),
                    ],
                  ),
                )
              : ListView.separated(
                  padding: const EdgeInsets.symmetric(horizontal: 16),
                  itemCount: activeBatches.length,
                  separatorBuilder: (_, __) => const SizedBox(height: 8),
                  itemBuilder: (_, i) {
                    final b = activeBatches[i];
                    final bid = b['id'] is int ? b['id'] as int : int.tryParse('${b['id']}');
                    return Card(
                      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
                      child: ListTile(
                        title: Text(
                          b['name']?.toString() ?? 'Batch',
                          style: const TextStyle(fontWeight: FontWeight.w700),
                        ),
                        subtitle: Text(
                          '${b['style'] ?? 'Martial Arts'} · ${b['timeSlot'] ?? ''} · ${b['status'] ?? 'Active'} · ₹${b['fee'] ?? 0}',
                          style: const TextStyle(fontSize: 12),
                        ),
                        trailing: PopupMenuButton<String>(
                          onSelected: (v) async {
                            if (v == 'edit') {
                              onEditBatch(b);
                            } else if (v == 'delete' && bid != null) {
                              final res = await auth.deleteBatch(bid);
                              if (context.mounted) {
                                ScaffoldMessenger.of(context).showSnackBar(
                                  SnackBar(content: Text(res['message']?.toString() ?? 'Done')),
                                );
                                if (res['success'] == true) onChanged();
                              }
                            }
                          },
                          itemBuilder: (_) => const [
                            PopupMenuItem(value: 'edit', child: Text('Edit')),
                            PopupMenuItem(value: 'delete', child: Text('Delete')),
                          ],
                        ),
                      ),
                    );
                  },
                ),
        ),
      ],
    );
  }
}

class _StudentsTab extends StatefulWidget {
  const _StudentsTab({required this.auth, required this.students, required this.onChanged});
  final CentreAuthService auth;
  final List<Map<String, dynamic>> students;
  final VoidCallback onChanged;

  @override
  State<_StudentsTab> createState() => _StudentsTabState();
}

class _StudentsTabState extends State<_StudentsTab> {
  final _search = TextEditingController();
  String _statusFilter = 'ALL';

  Future<void> _showRenewalDialog(int eid, Map<String, dynamic> s) async {
    String renewalStatus = (s['renewalStatus'] ?? 'ACTIVE').toString();
    DateTime nextDate = DateTime.now().add(const Duration(days: 30));
    final dateStr = s['nextRenewalDate']?.toString();
    if (dateStr != null && dateStr.isNotEmpty) {
      final parsed = DateTime.tryParse(dateStr);
      if (parsed != null) nextDate = parsed;
    }

    await showDialog(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setDlg) => AlertDialog(
          title: const Text('Update Trainee Renewal', style: TextStyle(fontWeight: FontWeight.w800, fontSize: 16)),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Text(s['traineeName']?.toString() ?? 'Trainee', style: const TextStyle(fontWeight: FontWeight.w700)),
              const SizedBox(height: 12),
              DropdownButtonFormField<String>(
                value: renewalStatus,
                decoration: const InputDecoration(labelText: 'Renewal Status', border: OutlineInputBorder()),
                items: ['ACTIVE', 'EXPIRING_SOON', 'EXPIRED', 'RENEWED']
                    .map((st) => DropdownMenuItem(value: st, child: Text(st)))
                    .toList(),
                onChanged: (v) => setDlg(() => renewalStatus = v ?? renewalStatus),
              ),
              const SizedBox(height: 12),
              ListTile(
                contentPadding: EdgeInsets.zero,
                title: const Text('Next Renewal Due Date', style: TextStyle(fontSize: 13, fontWeight: FontWeight.w600)),
                subtitle: Text('${nextDate.year}-${nextDate.month.toString().padLeft(2, '0')}-${nextDate.day.toString().padLeft(2, '0')}'),
                trailing: const Icon(Icons.calendar_today, size: 20),
                onTap: () async {
                  final d = await showDatePicker(
                    context: ctx,
                    initialDate: nextDate,
                    firstDate: DateTime.now().subtract(const Duration(days: 30)),
                    lastDate: DateTime.now().add(const Duration(days: 365)),
                  );
                  if (d != null) setDlg(() => nextDate = d);
                },
              ),
            ],
          ),
          actions: [
            TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('Cancel')),
            FilledButton(
              style: FilledButton.styleFrom(backgroundColor: MartialArtsCentreDashboardScreen.primary),
              onPressed: () async {
                Navigator.pop(ctx);
                final res = await widget.auth.updateRenewal(
                  eid,
                  renewalStatus: renewalStatus,
                  nextRenewalDate: '${nextDate.year}-${nextDate.month.toString().padLeft(2, '0')}-${nextDate.day.toString().padLeft(2, '0')}',
                );
                if (mounted) {
                  ScaffoldMessenger.of(context).showSnackBar(
                    SnackBar(content: Text(res['message']?.toString() ?? 'Renewal updated')),
                  );
                  widget.onChanged();
                }
              },
              child: const Text('Save Renewal'),
            ),
          ],
        ),
      ),
    );
  }

  Future<void> _openStudentFile(int id, Map<String, dynamic> s) async {
    final res = await widget.auth.studentFile(id);
    if (!mounted) return;
    final notesCtrl = TextEditingController(text: (res['coachNotes'] ?? s['coachNotes'] ?? '').toString());
    final history = (res['attendanceHistory'] is List)
        ? (res['attendanceHistory'] as List).whereType<Map>().map((e) => Map<String, dynamic>.from(e)).toList()
        : <Map<String, dynamic>>[];
    await showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      builder: (ctx) => Padding(
        padding: EdgeInsets.only(bottom: MediaQuery.of(ctx).viewInsets.bottom, left: 16, right: 16, top: 16),
        child: SingleChildScrollView(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            mainAxisSize: MainAxisSize.min,
            children: [
              Text(res['fullName']?.toString() ?? s['traineeName']?.toString() ?? 'Student',
                  style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 18)),
              Text('${res['batchName'] ?? s['batchName'] ?? ''} · ${res['status'] ?? ''}'),
              Text('${res['phone'] ?? ''} · ${res['email'] ?? ''}'),
              if (res['medicalConditions'] != null) Text('Health: ${res['medicalConditions']}'),
              const SizedBox(height: 12),
              const Text('Attendance history', style: TextStyle(fontWeight: FontWeight.w700)),
              if (history.isEmpty)
                const Text('No attendance yet', style: TextStyle(color: Color(0xFF64748B)))
              else
                ...history.take(20).map((h) => ListTile(
                      dense: true,
                      contentPadding: EdgeInsets.zero,
                      title: Text('${h['date'] ?? ''} · ${h['status'] ?? ''}'),
                      subtitle: Text('${h['batch'] ?? h['mode'] ?? ''} ${h['notes'] ?? ''}'),
                    )),
              const SizedBox(height: 8),
              TextField(
                controller: notesCtrl,
                maxLines: 3,
                decoration: const InputDecoration(labelText: 'Coach notes', border: OutlineInputBorder()),
              ),
              const SizedBox(height: 8),
              FilledButton(
                onPressed: () async {
                  final saved = await widget.auth.saveStudentNotes(id, notesCtrl.text.trim());
                  if (!ctx.mounted) return;
                  Navigator.pop(ctx);
                  ScaffoldMessenger.of(context).showSnackBar(
                    SnackBar(content: Text(saved['message']?.toString() ?? 'Saved')),
                  );
                  if (saved['success'] == true) widget.onChanged();
                },
                child: const Text('Save notes'),
              ),
              const SizedBox(height: 16),
            ],
          ),
        ),
      ),
    );
  }

  Widget _reviewCard(String title, IconData icon, List<Widget> children) {
    return Card(
      margin: const EdgeInsets.only(bottom: 12),
      child: Padding(
        padding: const EdgeInsets.all(12),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Icon(icon, size: 18, color: MartialArtsCentreDashboardScreen.primary),
                const SizedBox(width: 8),
                Text(title, style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 14, color: Color(0xFF1E1B4B))),
              ],
            ),
            const Divider(height: 16),
            ...children,
          ],
        ),
      ),
    );
  }

  Widget _reviewRow(String label, String value) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 4),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          SizedBox(
            width: 120,
            child: Text(label, style: const TextStyle(fontSize: 12, color: Color(0xFF64748B), fontWeight: FontWeight.w600)),
          ),
          Expanded(
            child: Text(value, style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w700, color: Color(0xFF0F172A))),
          ),
        ],
      ),
    );
  }

  Future<void> _openApplicationReview(int eid, Map<String, dynamic> s) async {
    final res = await widget.auth.studentFile(eid);
    if (!mounted) return;

    final fullName = res['fullName'] ?? s['traineeName'] ?? 'Student';
    final email = res['email'] ?? s['email'] ?? '—';
    final phone = res['phone'] ?? s['phone'] ?? '—';
    final dob = res['dob'] ?? s['dob'] ?? '—';
    final age = res['age'] ?? s['age'] ?? '';
    final gender = res['gender'] ?? s['gender'] ?? '—';
    final emergency = res['emergencyName'] ?? s['emergencyContactName'] ?? '—';
    final emergencyPhone = res['emergencyPhone'] ?? s['emergencyContactPhone'] ?? '';
    final address = res['residentialAddress'] ?? s['residentialAddress'] ?? '—';
    final enrolledAt = res['enrolledAt'] ?? s['enrolledAt'] ?? '—';

    final centreName = res['centreName'] ?? s['centreName'] ?? 'Centre';
    final batchName = res['batchName'] ?? s['batchName'] ?? '—';
    final style = res['style'] ?? s['style'] ?? '—';
    final level = res['skillLevel'] ?? s['skillLevel'] ?? '—';
    final instructor = res['instructor'] ?? s['instructor'] ?? '—';
    final days = res['preferredDays'] ?? s['preferredDays'] ?? s['availableDays'] ?? '—';
    final timeSlot = res['timeSlot'] ?? s['timeSlot'] ?? '—';
    final mode = res['mode'] ?? s['mode'] ?? 'Offline';
    final startDate = res['startDate'] ?? s['proposedStartDate'] ?? '—';
    final trainerPref = res['trainerPreference'] ?? s['trainerPreference'] ?? '—';

    final fee = res['fee'] ?? s['fee'] ?? s['amount'] ?? 0;
    final status = (res['status'] ?? s['status'] ?? s['enrollmentStatus'] ?? 'PENDING').toString().toUpperCase();
    final paymentStatus = (res['paymentStatus'] ?? s['paymentStatus'] ?? 'PENDING').toString().toUpperCase();

    final goal = res['trainingGoal'] ?? s['trainingGoal'] ?? '—';
    final motivation = res['motivation'] ?? s['motivation'] ?? '—';
    final medical = res['medicalConditions'] ?? s['medicalConditions'] ?? 'None reported';
    final allergies = res['allergies'] ?? s['allergies'] ?? 'None reported';
    final fitnessNotes = res['fitnessNotes'] ?? s['fitnessNotes'] ?? 'None reported';

    await showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (ctx) => DraggableScrollableSheet(
        initialChildSize: 0.88,
        maxChildSize: 0.95,
        minChildSize: 0.5,
        builder: (_, scrollController) => Container(
          decoration: const BoxDecoration(
            color: Color(0xFFF8FAFC),
            borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
          ),
          padding: const EdgeInsets.all(16),
          child: Column(
            children: [
              Container(
                width: 40,
                height: 4,
                margin: const EdgeInsets.only(bottom: 12),
                decoration: BoxDecoration(color: Colors.grey.shade300, borderRadius: BorderRadius.circular(2)),
              ),
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  const Text('Review Application', style: TextStyle(fontWeight: FontWeight.w800, fontSize: 18, color: Color(0xFF1E1B4B))),
                  IconButton(
                    icon: const Icon(Icons.close),
                    onPressed: () => Navigator.pop(ctx),
                  ),
                ],
              ),
              Expanded(
                child: ListView(
                  controller: scrollController,
                  children: [
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                      decoration: BoxDecoration(
                        color: status == 'APPROVED' || status == 'ACTIVE'
                            ? const Color(0xFFDCFCE7)
                            : status == 'PENDING'
                                ? const Color(0xFFFEF3C7)
                                : const Color(0xFFFEE2E2),
                        borderRadius: BorderRadius.circular(10),
                      ),
                      child: Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Text('Application ID: APP-$eid', style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 13)),
                          Text(status, style: TextStyle(fontWeight: FontWeight.w800, fontSize: 12, color: status == 'APPROVED' ? const Color(0xFF166534) : const Color(0xFF92400E))),
                        ],
                      ),
                    ),
                    const SizedBox(height: 12),
                    _reviewCard('1. Student Information', Icons.person_outlined, [
                      _reviewRow('Full Name', '$fullName'),
                      _reviewRow('Email', '$email'),
                      _reviewRow('Phone', '$phone'),
                      _reviewRow('DOB & Age', '$dob ${age.toString().isNotEmpty ? "($age Yrs)" : ""}'),
                      _reviewRow('Gender', '$gender'),
                      _reviewRow('Emergency Contact', '$emergency ${emergencyPhone.isNotEmpty ? "($emergencyPhone)" : ""}'),
                      _reviewRow('Address', '$address'),
                      _reviewRow('Registration Date', '$enrolledAt'),
                    ]),
                    _reviewCard('2. Enrollment Details', Icons.menu_book_outlined, [
                      _reviewRow('Centre', '$centreName'),
                      _reviewRow('Discipline', '$style'),
                      _reviewRow('Batch Name', '$batchName'),
                      _reviewRow('Skill Level', '$level'),
                      _reviewRow('Coach / Instructor', '$instructor'),
                      _reviewRow('Preferred Days', '$days'),
                      _reviewRow('Time Slot', '$timeSlot'),
                      _reviewRow('Proposed Start Date', '$startDate'),
                      _reviewRow('Trainer Preference', '$trainerPref'),
                      _reviewRow('Training Mode', '$mode'),
                    ]),
                    _reviewCard('3. Fee Details', Icons.payments_outlined, [
                      _reviewRow('Monthly Fee', '₹$fee'),
                      _reviewRow('Payment Status', '$paymentStatus'),
                    ]),
                    _reviewCard('4. Goals & Motivation', Icons.track_changes_outlined, [
                      _reviewRow('Training Goal', '$goal'),
                      _reviewRow('Motivation', '$motivation'),
                    ]),
                    _reviewCard('5. Health & Medical Notes', Icons.medical_services_outlined, [
                      _reviewRow('Medical Conditions', '$medical'),
                      _reviewRow('Allergies', '$allergies'),
                      _reviewRow('Fitness Notes', '$fitnessNotes'),
                    ]),
                  ],
                ),
              ),
              const SizedBox(height: 12),
              if (status == 'PENDING') ...[
                Row(
                  children: [
                    Expanded(
                      child: OutlinedButton(
                        style: OutlinedButton.styleFrom(
                          foregroundColor: Colors.red,
                          side: const BorderSide(color: Colors.red),
                          padding: const EdgeInsets.symmetric(vertical: 12),
                        ),
                        onPressed: () async {
                          Navigator.pop(ctx);
                          final res = await widget.auth.updateStudentStatus(eid, 'REJECTED');
                          if (mounted) {
                            ScaffoldMessenger.of(context).showSnackBar(
                              SnackBar(content: Text(res['message']?.toString() ?? 'Application rejected')),
                            );
                            widget.onChanged();
                          }
                        },
                        child: const Text('Reject Application', style: TextStyle(fontWeight: FontWeight.w700)),
                      ),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: FilledButton(
                        style: FilledButton.styleFrom(
                          backgroundColor: const Color(0xFF16A34A),
                          padding: const EdgeInsets.symmetric(vertical: 12),
                        ),
                        onPressed: () async {
                          Navigator.pop(ctx);
                          final res = await widget.auth.updateStudentStatus(eid, 'APPROVED');
                          if (mounted) {
                            ScaffoldMessenger.of(context).showSnackBar(
                              SnackBar(content: Text(res['message']?.toString() ?? 'Application approved!')),
                            );
                            widget.onChanged();
                          }
                        },
                        child: const Text('Approve Application', style: TextStyle(fontWeight: FontWeight.w700)),
                      ),
                    ),
                  ],
                ),
              ],
            ],
          ),
        ),
      ),
    );
  }

  @override
  void dispose() {
    _search.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final q = _search.text.trim().toLowerCase();
    final students = widget.students.where((s) {
      final status = (s['enrollmentStatus'] ?? s['status'] ?? 'PENDING').toString().toUpperCase();
      if (_statusFilter != 'ALL') {
        if (_statusFilter == 'ACTIVE' && status != 'APPROVED' && status != 'ACTIVE' && status != 'IN_PROGRESS') return false;
        if (_statusFilter == 'PENDING' && status != 'PENDING') return false;
        if (_statusFilter == 'REJECTED' && status != 'REJECTED') return false;
      }
      if (q.isEmpty) return true;
      final name = (s['traineeName']?.toString() ?? '').toLowerCase();
      final batch = (s['batchName']?.toString() ?? '').toLowerCase();
      return name.contains(q) || batch.contains(q);
    }).toList();

    return Column(
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 12, 16, 0),
          child: TextField(
            controller: _search,
            onChanged: (_) => setState(() {}),
            decoration: InputDecoration(
              hintText: 'Search students or batch',
              prefixIcon: const Icon(Icons.search),
              filled: true,
              fillColor: Colors.white,
              border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
            ),
          ),
        ),
        const SizedBox(height: 8),
        SingleChildScrollView(
          scrollDirection: Axis.horizontal,
          padding: const EdgeInsets.symmetric(horizontal: 16),
          child: Row(
            children: ['ALL', 'PENDING', 'ACTIVE', 'REJECTED'].map((f) {
              final isSel = _statusFilter == f;
              return Padding(
                padding: const EdgeInsets.only(right: 8),
                child: ChoiceChip(
                  label: Text(f),
                  selected: isSel,
                  onSelected: (val) {
                    if (val) setState(() => _statusFilter = f);
                  },
                ),
              );
            }).toList(),
          ),
        ),
        Expanded(
          child: students.isEmpty
              ? const Center(child: Text('No students matching criteria'))
              : ListView.separated(
                  padding: const EdgeInsets.all(16),
                  itemCount: students.length,
                  separatorBuilder: (_, _) => const SizedBox(height: 8),
                  itemBuilder: (_, i) {
                    final s = students[i];
                    final eid = s['id'] is int ? s['id'] as int : int.tryParse('${s['id']}');
                    final status = (s['enrollmentStatus'] ?? s['status'] ?? 'PENDING').toString().toUpperCase();
                    final renewal = s['renewalStatus']?.toString() ?? 'ACTIVE';
                    return Card(
                      child: Padding(
                        padding: const EdgeInsets.all(12),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Row(
                              children: [
                                Expanded(
                                  child: Text(
                                    s['traineeName']?.toString() ?? 'Student',
                                    style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 15),
                                  ),
                                ),
                                Container(
                                  padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                                  decoration: BoxDecoration(
                                    color: status == 'APPROVED' || status == 'ACTIVE'
                                        ? const Color(0xFFDCFCE7)
                                        : status == 'PENDING'
                                            ? const Color(0xFFFEF3C7)
                                            : const Color(0xFFFEE2E2),
                                    borderRadius: BorderRadius.circular(6),
                                  ),
                                  child: Text(
                                    status,
                                    style: TextStyle(
                                      fontSize: 10,
                                      fontWeight: FontWeight.w800,
                                      color: status == 'APPROVED' || status == 'ACTIVE'
                                          ? const Color(0xFF166534)
                                          : status == 'PENDING'
                                              ? const Color(0xFF92400E)
                                              : const Color(0xFF991B1B),
                                    ),
                                  ),
                                ),
                              ],
                            ),
                            const SizedBox(height: 4),
                            Text('Batch: ${s['batchName'] ?? 'General'} · Renewal: $renewal · ${s['paymentStatus'] ?? 'PAID'}', style: const TextStyle(fontSize: 12, color: Color(0xFF475569))),
                            if (s['attendancePercentage'] != null)
                              Text('Attendance: ${s['attendancePercentage']}%', style: const TextStyle(fontSize: 12, color: Color(0xFF16A34A))),
                            const SizedBox(height: 8),
                            SizedBox(
                              width: double.infinity,
                              child: OutlinedButton.icon(
                                onPressed: eid == null ? null : () => _openApplicationReview(eid, s),
                                icon: const Icon(Icons.visibility_outlined, size: 16),
                                label: const Text('View Application Details'),
                                style: OutlinedButton.styleFrom(
                                  foregroundColor: MartialArtsCentreDashboardScreen.primary,
                                  side: const BorderSide(color: MartialArtsCentreDashboardScreen.primary),
                                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
                                ),
                              ),
                            ),
                            const SizedBox(height: 4),
                            Row(
                              children: [
                                TextButton.icon(
                                  onPressed: eid == null ? null : () => _openStudentFile(eid, s),
                                  icon: const Icon(Icons.folder_open_outlined, size: 16),
                                  label: const Text('Student File'),
                                ),
                                const SizedBox(width: 8),
                                if (eid != null)
                                  OutlinedButton.icon(
                                    onPressed: () => _showRenewalDialog(eid, s),
                                    icon: const Icon(Icons.autorenew_rounded, size: 16),
                                    label: const Text('Renewal'),
                                  ),
                              ],
                            ),
                            Wrap(
                              spacing: 8,
                              children: ['APPROVED', 'IN_PROGRESS', 'COMPLETED', 'REJECTED'].map((st) {
                                return ActionChip(
                                  label: Text(st),
                                  onPressed: eid == null
                                      ? null
                                      : () async {
                                          final res = await widget.auth.updateStudentStatus(eid, st);
                                          if (context.mounted) {
                                            ScaffoldMessenger.of(context).showSnackBar(
                                              SnackBar(content: Text(res['message']?.toString() ?? 'Updated')),
                                            );
                                            if (res['success'] == true) widget.onChanged();
                                          }
                                        },
                                );
                              }).toList(),
                            ),
                          ],
                        ),
                      ),
                    );
                  },
                ),
        ),
      ],
    );
  }
}

DateTime istCalendarToday() {
  final shifted = DateTime.now().toUtc().add(const Duration(hours: 5, minutes: 30));
  return DateTime(shifted.year, shifted.month, shifted.day);
}

String istDateKey(DateTime day) =>
    '${day.year.toString().padLeft(4, '0')}-${day.month.toString().padLeft(2, '0')}-${day.day.toString().padLeft(2, '0')}';

class _AttendanceTab extends StatefulWidget {
  const _AttendanceTab({required this.auth, required this.batches});
  final CentreAuthService auth;
  final List<Map<String, dynamic>> batches;

  @override
  State<_AttendanceTab> createState() => _AttendanceTabState();
}

class _AttendanceTabState extends State<_AttendanceTab> {
  int _subnavIndex = 0; // 0: Daily Roster & Marking, 1: Dynamic QR Engine
  String _date = DateTime.now().toIso8601String().substring(0, 10);
  List<Map<String, dynamic>> _sessions = [];
  Map<String, dynamic>? _selected;
  List<Map<String, dynamic>> _trainees = [];
  bool _busy = false;

  // QR Engine State
  Map<String, dynamic>? _qrSelectedBatch;
  int _qrDuration = 15; // 15, 30, 60
  String? _activeQrCode;
  int? _activeSessionId;
  String? _activeExpiresAt;
  bool _generatingQr = false;

  Future<void> _loadSessions() async {
    if (_busy) return;
    setState(() => _busy = true);
    try {
      final res = await widget.auth.attendanceSessions(date: _date);
      if (!mounted) return;
      if (res['success'] == true) {
        final batches = (res['batches'] is List) ? res['batches'] as List : [];
        final classes = (res['classes'] is List) ? res['classes'] as List : [];
        _sessions = [
          ...batches.whereType<Map>().map((e) => Map<String, dynamic>.from(e)),
          ...classes.whereType<Map>().map((e) => Map<String, dynamic>.from(e)),
        ];
        if (_sessions.isEmpty) {
          _selected = null;
          _trainees = [];
        } else if (_selected == null || !_sessions.any((s) => s['id'] == _selected!['id'] && s['type'] == _selected!['type'])) {
          _selected = _sessions.first;
        }
        if (_selected != null) _loadTrainees();
      } else if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(res['error']?.toString() ?? 'Could not refresh attendance')),
        );
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text('Could not refresh attendance: $e')));
      }
    }
    if (mounted) setState(() => _busy = false);
  }

  Future<void> _loadTrainees() async {
    if (_selected == null) return;
    setState(() => _busy = true);
    try {
      final id = _selected!['id'] is int ? _selected!['id'] as int : int.tryParse('${_selected!['id']}');
      if (id == null) {
        if (mounted) setState(() => _busy = false);
        return;
      }
      final res = await widget.auth.attendanceTrainees(
        type: _selected!['type']?.toString() ?? 'BATCH',
        id: id,
        date: _date,
      );
      if (!mounted) return;
      if (res['success'] == true) {
        _trainees = (res['trainees'] is List)
            ? (res['trainees'] as List).whereType<Map>().map((e) => Map<String, dynamic>.from(e)).toList()
            : [];
      } else {
        _trainees = [];
      }
    } catch (_) {}
    if (mounted) setState(() => _busy = false);
  }

  Future<void> _save() async {
    if (_selected == null) return;
    final todayKey = istDateKey(istCalendarToday());
    if (_date.compareTo(todayKey) > 0) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Attendance cannot be marked for a future date.')),
      );
      return;
    }
    final id = _selected!['id'] is int ? _selected!['id'] as int : int.tryParse('${_selected!['id']}');
    if (id == null) return;
    setState(() => _busy = true);
    try {
      final res = await widget.auth.saveAttendance({
        'type': _selected!['type']?.toString() ?? 'BATCH',
        'id': id,
        'date': _date,
        'trainees': _trainees.map((t) => {
              'userId': t['userId'],
              'status': t['status'] ?? 'PRESENT',
              'notes': t['notes'] ?? '',
            }).toList(),
      });
      if (!mounted) return;
      final ok = res['success'] == true;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(
            res['message']?.toString() ?? res['error']?.toString() ?? (ok ? 'Attendance records saved successfully' : 'Save failed'),
          ),
          backgroundColor: ok ? const Color(0xFF166534) : Colors.red,
        ),
      );
    } catch (e) {
      if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text('Save error: $e'), backgroundColor: Colors.red));
    }
    if (mounted) setState(() => _busy = false);
  }

  Future<void> _generateQrSession() async {
    if (_qrSelectedBatch == null) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Select a training batch first')),
      );
      return;
    }
    final batchId = _qrSelectedBatch!['id'] is int
        ? _qrSelectedBatch!['id'] as int
        : int.tryParse('${_qrSelectedBatch!['id']}');
    if (batchId == null) return;

    setState(() => _generatingQr = true);
    try {
      final res = await widget.auth.createQrSession(
        batchId: batchId,
        date: _date,
        duration: _qrDuration,
      );
      if (!mounted) return;
      final token = res['token']?.toString() ?? res['qrSessionCode']?.toString() ?? res['qrCode']?.toString();
      if (res['success'] == true && token != null && token.isNotEmpty) {
        setState(() {
          _activeQrCode = token;
          _activeSessionId = res['sessionId'] is int
              ? res['sessionId'] as int
              : int.tryParse('${res['sessionId'] ?? res['qrSessionId']}');
          _activeExpiresAt = res['expiresAt']?.toString() ?? '$_qrDuration minutes';
        });
      } else {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(res['error']?.toString() ?? 'Could not generate QR session')),
        );
      }
    } catch (e) {
      if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text('Error: $e')));
    } finally {
      if (mounted) setState(() => _generatingQr = false);
    }
  }

  Future<void> _endQrSession() async {
    if (_activeSessionId != null) {
      await widget.auth.closeQrSession(_activeSessionId!);
    }
    if (mounted) {
      setState(() {
        _activeQrCode = null;
        _activeSessionId = null;
        _activeExpiresAt = null;
      });
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('QR Attendance Session ended')),
      );
    }
  }

  @override
  void initState() {
    super.initState();
    _loadSessions();
    if (widget.batches.isNotEmpty) {
      _qrSelectedBatch = widget.batches.first;
    }
  }

  Widget _buildStatusBtn(int traineeIndex, String statusKey, String label, Color activeBg, Color activeFg) {
    final currentStatus = (_trainees[traineeIndex]['status']?.toString() ?? 'PRESENT').toUpperCase();
    final isSelected = currentStatus == statusKey;

    return Expanded(
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 2),
        child: InkWell(
          onTap: () {
            setState(() {
              _trainees[traineeIndex]['status'] = statusKey;
            });
          },
          borderRadius: BorderRadius.circular(8),
          child: AnimatedContainer(
            duration: const Duration(milliseconds: 150),
            padding: const EdgeInsets.symmetric(vertical: 8),
            decoration: BoxDecoration(
              color: isSelected ? activeBg : Colors.white,
              borderRadius: BorderRadius.circular(8),
              border: Border.all(
                color: isSelected ? activeBg : Colors.grey.shade300,
                width: isSelected ? 1.5 : 1,
              ),
            ),
            child: Text(
              label,
              textAlign: TextAlign.center,
              style: TextStyle(
                fontSize: 11,
                fontWeight: FontWeight.w800,
                color: isSelected ? activeFg : const Color(0xFF64748B),
              ),
            ),
          ),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        // Subnav Switcher Bar
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 12, 16, 8),
          child: Container(
            padding: const EdgeInsets.all(4),
            decoration: BoxDecoration(
              color: const Color(0xFFF1F5F9),
              borderRadius: BorderRadius.circular(12),
            ),
            child: Row(
              children: [
                Expanded(
                  child: InkWell(
                    onTap: () => setState(() => _subnavIndex = 0),
                    borderRadius: BorderRadius.circular(10),
                    child: Container(
                      padding: const EdgeInsets.symmetric(vertical: 10),
                      decoration: BoxDecoration(
                        color: _subnavIndex == 0 ? Colors.white : Colors.transparent,
                        borderRadius: BorderRadius.circular(10),
                        boxShadow: _subnavIndex == 0
                            ? [BoxShadow(color: Colors.black.withValues(alpha: 0.05), blurRadius: 4)]
                            : null,
                      ),
                      child: Row(
                        mainAxisAlignment: MainAxisAlignment.center,
                        children: [
                          Icon(Icons.assignment_ind_outlined, size: 16, color: _subnavIndex == 0 ? const Color(0xFF1E1B4B) : const Color(0xFF64748B)),
                          const SizedBox(width: 6),
                          Text(
                            'Daily Roster & Marking',
                            style: TextStyle(
                              fontSize: 12,
                              fontWeight: FontWeight.w700,
                              color: _subnavIndex == 0 ? const Color(0xFF1E1B4B) : const Color(0xFF64748B),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                ),
                Expanded(
                  child: InkWell(
                    onTap: () => setState(() => _subnavIndex = 1),
                    borderRadius: BorderRadius.circular(10),
                    child: Container(
                      padding: const EdgeInsets.symmetric(vertical: 10),
                      decoration: BoxDecoration(
                        color: _subnavIndex == 1 ? Colors.white : Colors.transparent,
                        borderRadius: BorderRadius.circular(10),
                        boxShadow: _subnavIndex == 1
                            ? [BoxShadow(color: Colors.black.withValues(alpha: 0.05), blurRadius: 4)]
                            : null,
                      ),
                      child: Row(
                        mainAxisAlignment: MainAxisAlignment.center,
                        children: [
                          Icon(Icons.qr_code_2_rounded, size: 16, color: _subnavIndex == 1 ? MartialArtsCentreDashboardScreen.primary : const Color(0xFF64748B)),
                          const SizedBox(width: 6),
                          Text(
                            'Dynamic QR Engine',
                            style: TextStyle(
                              fontSize: 12,
                              fontWeight: FontWeight.w700,
                              color: _subnavIndex == 1 ? MartialArtsCentreDashboardScreen.primary : const Color(0xFF64748B),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                ),
              ],
            ),
          ),
        ),

        // SUBNAV 0: DAILY ROSTER & MARKING
        if (_subnavIndex == 0) ...[
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 4, 16, 8),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                DropdownButtonFormField<String>(
                  value: _selected != null ? '${_selected!['type']}_${_selected!['id']}' : null,
                  isExpanded: true,
                  decoration: const InputDecoration(
                    labelText: 'SELECT BATCH / ONLINE SESSION *',
                    hintText: 'Choose a batch or session…',
                    border: OutlineInputBorder(),
                    filled: true,
                    fillColor: Colors.white,
                  ),
                  items: _sessions.map((s) {
                    final key = '${s['type']}_${s['id']}';
                    final label = '${s['name']} (${s['time'] ?? 'Regular'})';
                    return DropdownMenuItem(value: key, child: Text(label, overflow: TextOverflow.ellipsis));
                  }).toList(),
                  onChanged: (v) {
                    if (v != null) {
                      final parts = v.split('_');
                      if (parts.length >= 2) {
                        final type = parts[0];
                        final id = int.tryParse(parts[1]);
                        final match = _sessions.firstWhere(
                          (s) => s['type'] == type && (s['id'] == id || '${s['id']}' == parts[1]),
                          orElse: () => _sessions.first,
                        );
                        setState(() => _selected = match);
                        _loadTrainees();
                      }
                    }
                  },
                ),
                const SizedBox(height: 10),
                Row(
                  children: [
                    Expanded(
                      child: TextFormField(
                        controller: TextEditingController(text: _date),
                        readOnly: true,
                        decoration: const InputDecoration(
                          labelText: 'ATTENDANCE DATE',
                          border: OutlineInputBorder(),
                          suffixIcon: Icon(Icons.calendar_today_outlined, size: 18),
                        ),
                        onTap: () async {
                          final todayDate = istCalendarToday();
                          final parsed = DateTime.tryParse(_date) ?? todayDate;
                          final initial = parsed.isAfter(todayDate) ? todayDate : parsed;
                          final d = await showDatePicker(
                            context: context,
                            initialDate: initial,
                            firstDate: todayDate.subtract(const Duration(days: 90)),
                            lastDate: todayDate,
                            selectableDayPredicate: (day) => !DateTime(day.year, day.month, day.day).isAfter(todayDate),
                          );
                          if (d != null) {
                            final picked = DateTime(d.year, d.month, d.day);
                            if (picked.isAfter(todayDate)) {
                              ScaffoldMessenger.of(context).showSnackBar(
                                const SnackBar(content: Text('Attendance cannot be marked for a future date.')),
                              );
                              return;
                            }
                            setState(() {
                              _date = d.toIso8601String().substring(0, 10);
                            });
                            _loadSessions();
                          }
                        },
                      ),
                    ),
                    const SizedBox(width: 8),
                    IconButton.filledTonal(
                      onPressed: _loadSessions,
                      icon: const Icon(Icons.refresh),
                      tooltip: 'Refresh Roster',
                    ),
                  ],
                ),
              ],
            ),
          ),
          if (_busy) const LinearProgressIndicator(),
          if (_sessions.isEmpty && !_busy)
            const Padding(
              padding: EdgeInsets.all(24),
              child: Center(
                child: Text(
                  'No batches or classes found for this date.\nCreate active batches to take attendance.',
                  textAlign: TextAlign.center,
                  style: TextStyle(color: Color(0xFF64748B)),
                ),
              ),
            )
          else if (_selected != null && _trainees.isEmpty && !_busy)
            const Padding(
              padding: EdgeInsets.all(24),
              child: Column(
                children: [
                  Icon(Icons.calendar_month_outlined, size: 48, color: Color(0xFF94A3B8)),
                  SizedBox(height: 10),
                  Text('Select a Session to Start Marking Attendance', style: TextStyle(fontWeight: FontWeight.w800, fontSize: 15, color: Color(0xFF1E1B4B))),
                  SizedBox(height: 4),
                  Text('Pick an offline batch or live online class from the dropdown above to view student rosters and mark attendance.', textAlign: TextAlign.center, style: TextStyle(color: Color(0xFF64748B), fontSize: 12)),
                ],
              ),
            )
          else if (_trainees.isNotEmpty) ...[
            Expanded(
              child: ListView.separated(
                padding: const EdgeInsets.fromLTRB(16, 8, 16, 16),
                itemCount: _trainees.length,
                separatorBuilder: (_, __) => const SizedBox(height: 10),
                itemBuilder: (_, i) {
                  final t = _trainees[i];
                  final name = t['name']?.toString() ?? 'Trainee';
                  final rate = t['attendanceRate'] ?? t['attendancePercentage'] ?? 100;

                  return Card(
                    margin: EdgeInsets.zero,
                    child: Padding(
                      padding: const EdgeInsets.all(12),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            mainAxisAlignment: MainAxisAlignment.spaceBetween,
                            children: [
                              Text(name, style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 14, color: Color(0xFF1E1B4B))),
                              Container(
                                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                                decoration: BoxDecoration(color: const Color(0xFFF1F5F9), borderRadius: BorderRadius.circular(6)),
                                child: Text('Rate: $rate%', style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w700, color: Color(0xFF475569))),
                              ),
                            ],
                          ),
                          const SizedBox(height: 10),
                          Row(
                            children: [
                              _buildStatusBtn(i, 'PRESENT', 'P (Present)', const Color(0xFF16A34A), Colors.white),
                              _buildStatusBtn(i, 'ABSENT', 'A (Absent)', const Color(0xFFDCFCE7), const Color(0xFF166534)),
                              _buildStatusBtn(i, 'LATE', 'L (Late)', const Color(0xFFFEF3C7), const Color(0xFF92400E)),
                              _buildStatusBtn(i, 'EXCUSED', 'E (Excused)', const Color(0xFFE0F2FE), const Color(0xFF0369A1)),
                            ],
                          ),
                        ],
                      ),
                    ),
                  );
                },
              ),
            ),
            Padding(
              padding: const EdgeInsets.all(16),
              child: FilledButton.icon(
                onPressed: _busy ? null : _save,
                icon: const Icon(Icons.cloud_upload_rounded),
                label: const Text('Save Attendance Records'),
                style: FilledButton.styleFrom(
                  backgroundColor: MartialArtsCentreDashboardScreen.primary,
                  minimumSize: const Size.fromHeight(48),
                ),
              ),
            ),
          ],
        ],

        // SUBNAV 1: DYNAMIC QR ENGINE
        if (_subnavIndex == 1) ...[
          Expanded(
            child: ListView(
              padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
              children: [
                Card(
                  margin: EdgeInsets.zero,
                  child: Padding(
                    padding: const EdgeInsets.all(16),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        DropdownButtonFormField<Map<String, dynamic>>(
                          value: _qrSelectedBatch,
                          isExpanded: true,
                          decoration: const InputDecoration(
                            labelText: 'Select Training Batch *',
                            border: OutlineInputBorder(),
                            filled: true,
                            fillColor: Colors.white,
                          ),
                          items: widget.batches.map((b) {
                            final name = '${b['name'] ?? 'Batch'} (${b['style'] ?? ''} · ${b['timeSlot'] ?? ''})';
                            return DropdownMenuItem(value: b, child: Text(name, overflow: TextOverflow.ellipsis));
                          }).toList(),
                          onChanged: (v) => setState(() => _qrSelectedBatch = v),
                        ),
                        const SizedBox(height: 12),
                        DropdownButtonFormField<int>(
                          value: _qrDuration,
                          decoration: const InputDecoration(
                            labelText: 'Validity Window',
                            border: OutlineInputBorder(),
                            filled: true,
                            fillColor: Colors.white,
                          ),
                          items: const [
                            DropdownMenuItem(value: 15, child: Text('15 Minutes (Standard Class Start)')),
                            DropdownMenuItem(value: 30, child: Text('30 Minutes')),
                            DropdownMenuItem(value: 60, child: Text('60 Minutes (Full Class Duration)')),
                          ],
                          onChanged: (v) => setState(() => _qrDuration = v ?? 15),
                        ),
                        const SizedBox(height: 16),
                        FilledButton.icon(
                          onPressed: _generatingQr ? null : _generateQrSession,
                          icon: const Icon(Icons.qr_code_rounded),
                          label: const Text('Generate Active Session QR'),
                          style: FilledButton.styleFrom(
                            backgroundColor: MartialArtsCentreDashboardScreen.primary,
                            minimumSize: const Size.fromHeight(48),
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
                if (_activeQrCode != null) ...[
                  const SizedBox(height: 16),
                  Container(
                    padding: const EdgeInsets.all(20),
                    decoration: BoxDecoration(
                      color: Colors.white,
                      borderRadius: BorderRadius.circular(20),
                      border: Border.all(color: MartialArtsCentreDashboardScreen.primary, width: 2),
                      boxShadow: [
                        BoxShadow(color: MartialArtsCentreDashboardScreen.primary.withValues(alpha: 0.1), blurRadius: 20, offset: const Offset(0, 4)),
                      ],
                    ),
                    child: Column(
                      children: [
                        Container(
                          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 4),
                          decoration: BoxDecoration(color: const Color(0xFFFFE4E6), borderRadius: BorderRadius.circular(20)),
                          child: const Row(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              Icon(Icons.sensors, size: 14, color: MartialArtsCentreDashboardScreen.primary),
                              SizedBox(width: 4),
                              Text('Live QR Session Active', style: TextStyle(fontWeight: FontWeight.w800, fontSize: 12, color: MartialArtsCentreDashboardScreen.primary)),
                            ],
                          ),
                        ),
                        const SizedBox(height: 12),
                        Text(
                          '${_qrSelectedBatch?['name'] ?? 'Training Session'} ($_date)',
                          style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 16, color: Color(0xFF1E1B4B)),
                        ),
                        const SizedBox(height: 4),
                        const Text(
                          'Students can scan this QR code using the Fight D Fear mobile app or enter the code to mark attendance.',
                          textAlign: TextAlign.center,
                          style: TextStyle(fontSize: 12, color: Color(0xFF64748B)),
                        ),
                        const SizedBox(height: 16),
                        Container(
                          padding: const EdgeInsets.all(12),
                          decoration: BoxDecoration(
                            color: Colors.white,
                            borderRadius: BorderRadius.circular(16),
                            border: Border.all(color: Colors.grey.shade200),
                            boxShadow: [
                              BoxShadow(color: Colors.black.withValues(alpha: 0.05), blurRadius: 10),
                            ],
                          ),
                          child: Image.network(
                            'https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${Uri.encodeComponent(_activeQrCode!)}',
                            width: 180,
                            height: 180,
                            fit: BoxFit.contain,
                            errorBuilder: (_, __, ___) => Container(
                              width: 180,
                              height: 180,
                              color: const Color(0xFFF1F5F9),
                              child: const Icon(Icons.qr_code_2, size: 80, color: Color(0xFF1E1B4B)),
                            ),
                          ),
                        ),
                        const SizedBox(height: 16),
                        const Text(
                          'SESSION CHECK-IN CODE:',
                          style: TextStyle(fontSize: 11, fontWeight: FontWeight.w800, color: Color(0xFF64748B), letterSpacing: 0.8),
                        ),
                        const SizedBox(height: 4),
                        SelectableText(
                          _activeQrCode!,
                          style: const TextStyle(
                            fontFamily: 'monospace',
                            fontSize: 16,
                            fontWeight: FontWeight.w900,
                            color: MartialArtsCentreDashboardScreen.primary,
                            letterSpacing: 1.5,
                          ),
                          textAlign: TextAlign.center,
                        ),
                        const SizedBox(height: 20),
                        Row(
                          children: [
                            Expanded(
                              child: OutlinedButton.icon(
                                onPressed: _generateQrSession,
                                icon: const Icon(Icons.refresh, size: 16),
                                label: const Text('Refresh QR'),
                              ),
                            ),
                            const SizedBox(width: 12),
                            Expanded(
                              child: FilledButton.icon(
                                onPressed: _endQrSession,
                                icon: const Icon(Icons.stop_circle_outlined, size: 16),
                                label: const Text('End Session'),
                                style: FilledButton.styleFrom(backgroundColor: const Color(0xFFDC2626)),
                              ),
                            ),
                          ],
                        ),
                      ],
                    ),
                  ),
                ],
              ],
            ),
          ),
        ],
      ],
    );
  }
}

class _LiveClassesTab extends StatefulWidget {
  const _LiveClassesTab({required this.auth, required this.classes, required this.batches, required this.onChanged});
  final CentreAuthService auth;
  final List<Map<String, dynamic>> classes;
  final List<Map<String, dynamic>> batches;
  final VoidCallback onChanged;

  @override
  State<_LiveClassesTab> createState() => _LiveClassesTabState();
}

class _LiveClassesTabState extends State<_LiveClassesTab> {
  Future<void> _createClass() async {
    final titleCtrl = TextEditingController();
    final dateCtrl = TextEditingController(text: DateTime.now().toIso8601String().substring(0, 10));
    final startCtrl = TextEditingController(text: '10:00');
    final endCtrl = TextEditingController(text: '11:00');
    final linkCtrl = TextEditingController();
    int? batchId = widget.batches.isNotEmpty
        ? (widget.batches.first['id'] is int
            ? widget.batches.first['id'] as int
            : int.tryParse('${widget.batches.first['id']}'))
        : null;

    await showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Schedule live class'),
        content: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              TextField(controller: titleCtrl, decoration: const InputDecoration(labelText: 'Title')),
              TextField(
                controller: dateCtrl,
                readOnly: true,
                onTap: () async {
                  final d = await showDatePicker(
                    context: ctx,
                    initialDate: DateTime.now(),
                    firstDate: DateTime.now(),
                    lastDate: DateTime.now().add(const Duration(days: 365)),
                  );
                  if (d != null) {
                    dateCtrl.text =
                        '${d.year.toString().padLeft(4, '0')}-${d.month.toString().padLeft(2, '0')}-${d.day.toString().padLeft(2, '0')}';
                  }
                },
                decoration: const InputDecoration(labelText: 'Date'),
              ),
              TextField(
                controller: startCtrl,
                readOnly: true,
                onTap: () async {
                  final t = await showTimePicker(context: ctx, initialTime: const TimeOfDay(hour: 10, minute: 0));
                  if (t != null) {
                    startCtrl.text =
                        '${t.hour.toString().padLeft(2, '0')}:${t.minute.toString().padLeft(2, '0')}';
                  }
                },
                decoration: const InputDecoration(labelText: 'Start time'),
              ),
              TextField(
                controller: endCtrl,
                readOnly: true,
                onTap: () async {
                  final t = await showTimePicker(context: ctx, initialTime: const TimeOfDay(hour: 11, minute: 0));
                  if (t != null) {
                    endCtrl.text =
                        '${t.hour.toString().padLeft(2, '0')}:${t.minute.toString().padLeft(2, '0')}';
                  }
                },
                decoration: const InputDecoration(labelText: 'End time'),
              ),
              TextField(controller: linkCtrl, decoration: const InputDecoration(labelText: 'Meeting link')),
            ],
          ),
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('Cancel')),
          FilledButton(
            onPressed: () async {
              if (batchId == null) return;
              final res = await widget.auth.createOnlineClass({
                'title': titleCtrl.text.trim(),
                'martialArtType': 'Martial Arts',
                'date': dateCtrl.text.trim(),
                'startTime': startCtrl.text.trim(),
                'endTime': endCtrl.text.trim(),
                'meetingLink': linkCtrl.text.trim(),
                'maxStudents': 30,
                'description': '',
                'sessionType': 'Group Session',
                'notes': '',
                'batchId': batchId,
              });
              if (!ctx.mounted) return;
              Navigator.pop(ctx);
              ScaffoldMessenger.of(context).showSnackBar(
                SnackBar(content: Text(res['message']?.toString() ?? 'Done')),
              );
              if (res['success'] == true) widget.onChanged();
            },
            child: const Text('Create'),
          ),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        Padding(
          padding: const EdgeInsets.all(16),
          child: SizedBox(
            width: double.infinity,
            child: FilledButton.icon(
              onPressed: _createClass,
              icon: const Icon(Icons.video_call),
              label: const Text('Schedule class'),
              style: FilledButton.styleFrom(backgroundColor: MartialArtsCentreDashboardScreen.primary),
            ),
          ),
        ),
        Expanded(
          child: widget.classes.isEmpty
              ? const Center(child: Text('No live classes'))
              : ListView.builder(
                  padding: const EdgeInsets.symmetric(horizontal: 16),
                  itemCount: widget.classes.length,
                  itemBuilder: (_, i) {
                    final c = widget.classes[i];
                    final cid = c['id'] is int ? c['id'] as int : int.tryParse('${c['id']}');
                    return Card(
                      child: ListTile(
                        title: Text(c['title']?.toString() ?? c['name']?.toString() ?? 'Class'),
                        subtitle: Text(
                          '${c['date'] ?? ''} · ${c['status'] ?? ''}\n${c['joinHint'] ?? 'Join window: 5 min before to 15 min after start'}',
                        ),
                        isThreeLine: true,
                        trailing: PopupMenuButton<String>(
                          onSelected: (v) async {
                            if (cid == null) return;
                            Map<String, dynamic> res;
                            if (v == 'start') {
                              res = await widget.auth.startOnlineClass(cid);
                              if (res['success'] != true && context.mounted) {
                                ScaffoldMessenger.of(context).showSnackBar(
                                  SnackBar(content: Text(res['error']?.toString() ?? 'Join window closed')),
                                );
                              }
                              final link = res['meetingLink']?.toString();
                              if (link != null && link.isNotEmpty) {
                                await launchUrl(Uri.parse(link), mode: LaunchMode.externalApplication);
                              }
                            } else if (v == 'end') {
                              res = await widget.auth.endOnlineClass(cid);
                            } else {
                              res = await widget.auth.deleteOnlineClass(cid);
                            }
                            if (context.mounted && res['success'] == true) widget.onChanged();
                          },
                          itemBuilder: (_) => const [
                            PopupMenuItem(value: 'start', child: Text('Start')),
                            PopupMenuItem(value: 'end', child: Text('End')),
                            PopupMenuItem(value: 'delete', child: Text('Delete')),
                          ],
                        ),
                      ),
                    );
                  },
                ),
        ),
      ],
    );
  }
}

class _FinanceTab extends StatelessWidget {
  const _FinanceTab({required this.auth, this.meta, this.centre, required this.onChanged});
  final CentreAuthService auth;
  final Map<String, dynamic>? meta;
  final Map<String, dynamic>? centre;
  final VoidCallback onChanged;

  @override
  Widget build(BuildContext context) {
    final earnings = meta?['totalEarnings'] ?? 0;
    final balance = meta?['payoutBalance'] ?? centre?['payoutBalance'] ?? 0;
    final upi = (meta?['upiId'] ?? centre?['upiId'] ?? '').toString();
    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        const Text('Finance & payouts', style: TextStyle(fontWeight: FontWeight.w800, fontSize: 18)),
        const SizedBox(height: 12),
        Card(
          child: ListTile(
            title: const Text('Gross enrollments'),
            trailing: Text('₹$earnings', style: const TextStyle(fontWeight: FontWeight.w800)),
          ),
        ),
        Card(
          child: ListTile(
            title: const Text('Wallet / payout balance'),
            subtitle: Text(upi.isEmpty ? 'Add UPI ID in Complete Profile' : 'UPI: $upi'),
            trailing: Text('₹$balance', style: const TextStyle(fontWeight: FontWeight.w800, color: Color(0xFF16A34A))),
          ),
        ),
        const SizedBox(height: 8),
        FilledButton.icon(
          onPressed: () async {
            final res = await auth.requestPayout();
            if (!context.mounted) return;
            ScaffoldMessenger.of(context).showSnackBar(
              SnackBar(content: Text(res['message']?.toString() ?? res['error']?.toString() ?? 'Done')),
            );
            if (res['success'] == true) onChanged();
          },
          icon: const Icon(Icons.account_balance_wallet_outlined),
          label: const Text('Request UPI payout'),
          style: FilledButton.styleFrom(backgroundColor: MartialArtsCentreDashboardScreen.primary),
        ),
        const SizedBox(height: 12),
        Text(
          'Payouts are sent to your UPI ID. Live classes stay on the Live tab — this tab is earnings only.',
          style: TextStyle(color: Colors.grey.shade700, fontSize: 13),
        ),
      ],
    );
  }
}

class _SettingsTab extends StatefulWidget {
  const _SettingsTab({required this.auth, this.centre, required this.onSaved});
  final CentreAuthService auth;
  final Map<String, dynamic>? centre;
  final VoidCallback onSaved;

  @override
  State<_SettingsTab> createState() => _SettingsTabState();
}

class _SettingsTabState extends State<_SettingsTab> {
  late final TextEditingController _nameCtrl;
  late final TextEditingController _emailCtrl;
  late final TextEditingController _phoneCtrl;
  late final TextEditingController _locationCtrl;
  late final TextEditingController _aboutCtrl;
  bool _busy = false;

  @override
  void initState() {
    super.initState();
    _nameCtrl = TextEditingController(text: widget.centre?['name']?.toString() ?? '');
    _emailCtrl = TextEditingController(text: widget.centre?['email']?.toString() ?? '');
    _phoneCtrl = TextEditingController(text: widget.centre?['phoneNumber']?.toString() ?? '');
    _locationCtrl = TextEditingController(text: widget.centre?['location']?.toString() ?? '');
    _aboutCtrl = TextEditingController(text: widget.centre?['about']?.toString() ?? '');
  }

  @override
  void dispose() {
    _nameCtrl.dispose();
    _emailCtrl.dispose();
    _phoneCtrl.dispose();
    _locationCtrl.dispose();
    _aboutCtrl.dispose();
    super.dispose();
  }

  Future<void> _save({XFile? profile, List<XFile> gallery = const []}) async {
    setState(() => _busy = true);
    final files = <http.MultipartFile>[];
    if (profile != null) {
      files.add(await http.MultipartFile.fromPath('profileImage', profile.path));
    }
    for (final g in gallery) {
      files.add(await http.MultipartFile.fromPath('galleryPhotos', g.path));
    }
    final res = await widget.auth.updateSettings(
      fields: {
        'name': _nameCtrl.text.trim(),
        'email': _emailCtrl.text.trim(),
        'phoneNumber': _phoneCtrl.text.trim(),
        'location': _locationCtrl.text.trim(),
        'about': _aboutCtrl.text.trim(),
      },
      files: files,
    );
    if (!mounted) return;
    setState(() => _busy = false);
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(content: Text(res['message']?.toString() ?? 'Saved')),
    );
    if (res['success'] == true) widget.onSaved();
  }

  @override
  Widget build(BuildContext context) {
    final picker = ImagePicker();
    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        TextField(controller: _nameCtrl, decoration: const InputDecoration(labelText: 'Name', border: OutlineInputBorder())),
        const SizedBox(height: 8),
        TextField(controller: _emailCtrl, decoration: const InputDecoration(labelText: 'Email', border: OutlineInputBorder())),
        const SizedBox(height: 8),
        TextField(controller: _phoneCtrl, decoration: const InputDecoration(labelText: 'Phone', border: OutlineInputBorder())),
        const SizedBox(height: 8),
        TextField(controller: _locationCtrl, decoration: const InputDecoration(labelText: 'Location', border: OutlineInputBorder())),
        const SizedBox(height: 8),
        TextField(controller: _aboutCtrl, maxLines: 3, decoration: const InputDecoration(labelText: 'About', border: OutlineInputBorder())),
        const SizedBox(height: 12),
        OutlinedButton.icon(
          onPressed: () async {
            final img = await picker.pickImage(source: ImageSource.gallery);
            if (img != null) await _save(profile: img);
          },
          icon: const Icon(Icons.photo),
          label: const Text('Update profile photo'),
        ),
        const SizedBox(height: 8),
        OutlinedButton.icon(
          onPressed: () async {
            final imgs = await picker.pickMultiImage();
            if (imgs.isNotEmpty) await _save(gallery: imgs);
          },
          icon: const Icon(Icons.collections),
          label: const Text('Add gallery photos'),
        ),
        const SizedBox(height: 16),
        FilledButton(
          onPressed: _busy ? null : () => _save(),
          style: FilledButton.styleFrom(backgroundColor: MartialArtsCentreDashboardScreen.primary),
          child: _busy ? const SizedBox(width: 22, height: 22, child: CircularProgressIndicator(strokeWidth: 2)) : const Text('Save settings'),
        ),
      ],
    );
  }
}

// ==========================================
// 5. BELT GRADING & SKILLS TAB
// ==========================================
class _GradingTab extends StatefulWidget {
  const _GradingTab({required this.auth, required this.enrollments, required this.batches});
  final CentreAuthService auth;
  final List<Map<String, dynamic>> enrollments;
  final List<Map<String, dynamic>> batches;

  @override
  State<_GradingTab> createState() => _GradingTabState();
}

class _GradingTabState extends State<_GradingTab> {
  bool _loading = false;
  List<Map<String, dynamic>> _gradings = [];
  List<Map<String, dynamic>> _criteria = [];
  String _selectedStyle = MartialArtsCatalog.styles.first;
  String _selectedBelt = 'Yellow';

  static const _belts = ['White', 'Yellow', 'Orange', 'Green', 'Blue', 'Purple', 'Brown', 'Black'];

  @override
  void initState() {
    super.initState();
    _loadData();
  }

  Future<void> _loadData() async {
    setState(() => _loading = true);
    try {
      final gRes = await widget.auth.getGradings();
      if (gRes['success'] == true && gRes['gradings'] is List) {
        _gradings = (gRes['gradings'] as List).whereType<Map>().map((e) => Map<String, dynamic>.from(e)).toList();
      }
      final cRes = await widget.auth.getGradingCriteria(style: _selectedStyle, belt: _selectedBelt);
      if (cRes['success'] == true && cRes['criteria'] is List) {
        _criteria = (cRes['criteria'] as List).whereType<Map>().map((e) => Map<String, dynamic>.from(e)).toList();
      }
    } catch (_) {
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  int? _positiveId(dynamic raw) {
    if (raw is int) return raw > 0 ? raw : null;
    if (raw is num) {
      final value = raw.toInt();
      return value > 0 ? value : null;
    }
    final parsed = int.tryParse('$raw');
    return parsed != null && parsed > 0 ? parsed : null;
  }

  int? _userIdOf(Map<String, dynamic> enrollment) => _positiveId(enrollment['userId']);

  Future<void> _showScheduleDialog() async {
    final seenEnrollmentIds = <int>{};
    final trainees = widget.enrollments.where((e) {
      final enrollmentId = _positiveId(e['id']);
      return _userIdOf(e) != null && enrollmentId != null && seenEnrollmentIds.add(enrollmentId);
    }).toList();
    if (trainees.isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('No enrolled trainees with a linked account are available for grading')),
      );
      return;
    }
    int selectedEnrollmentId = _positiveId(trainees.first['id']) ?? 0;
    if (selectedEnrollmentId <= 0) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('No enrolled trainees with a linked account are available for grading')),
      );
      return;
    }
    String targetBelt = 'Yellow';
    final examinerCtrl = TextEditingController(text: 'Sensei Examiner');
    DateTime assessmentDate = DateTime.now().add(const Duration(days: 7));
    final remarksCtrl = TextEditingController();
    String? formError;

    await showDialog(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setDlg) => AlertDialog(
          title: const Text('Schedule Belt Grading', style: TextStyle(fontWeight: FontWeight.w800, fontSize: 16)),
          content: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                DropdownButtonFormField<int>(
                  value: selectedEnrollmentId,
                  decoration: const InputDecoration(labelText: 'Trainee', border: OutlineInputBorder()),
                  items: trainees.map((e) {
                    final eid = _positiveId(e['id']) ?? 0;
                    return DropdownMenuItem<int>(
                      value: eid,
                      child: Text(e['traineeName']?.toString() ?? 'Trainee', overflow: TextOverflow.ellipsis),
                    );
                  }).toList(),
                  onChanged: (v) => setDlg(() => selectedEnrollmentId = v ?? selectedEnrollmentId),
                ),
                const SizedBox(height: 12),
                DropdownButtonFormField<String>(
                  value: targetBelt,
                  decoration: const InputDecoration(labelText: 'Target Belt', border: OutlineInputBorder()),
                  items: _belts.map((b) => DropdownMenuItem(value: b, child: Text(b))).toList(),
                  onChanged: (v) => setDlg(() => targetBelt = v ?? targetBelt),
                ),
                const SizedBox(height: 12),
                TextField(
                  decoration: const InputDecoration(labelText: 'Examiner Name', border: OutlineInputBorder()),
                  controller: examinerCtrl,
                ),
                const SizedBox(height: 12),
                ListTile(
                  contentPadding: EdgeInsets.zero,
                  title: const Text('Assessment Date', style: TextStyle(fontSize: 13, fontWeight: FontWeight.w600)),
                  subtitle: Text('${assessmentDate.year}-${assessmentDate.month.toString().padLeft(2, '0')}-${assessmentDate.day.toString().padLeft(2, '0')}'),
                  trailing: const Icon(Icons.calendar_today, size: 20),
                  onTap: () async {
                    final todayDate = istCalendarToday();
                    final initial = assessmentDate.isBefore(todayDate) ? todayDate : assessmentDate;
                    final d = await showDatePicker(
                      context: ctx,
                      initialDate: initial,
                      firstDate: todayDate,
                      lastDate: todayDate.add(const Duration(days: 180)),
                    );
                    if (d != null) setDlg(() => assessmentDate = d);
                  },
                ),
                const SizedBox(height: 8),
                TextField(
                  controller: remarksCtrl,
                  decoration: const InputDecoration(labelText: 'Notes / Criteria', border: OutlineInputBorder()),
                  maxLines: 2,
                ),
                if (formError != null) ...[
                  const SizedBox(height: 8),
                  Text(formError!, style: const TextStyle(color: Color(0xFFBE123C), fontSize: 12)),
                ],
              ],
            ),
          ),
          actions: [
            TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('Cancel')),
            FilledButton(
              style: FilledButton.styleFrom(backgroundColor: MartialArtsCentreDashboardScreen.primary),
              onPressed: () async {
                Map<String, dynamic>? selected;
                for (final enrollment in trainees) {
                  if (_positiveId(enrollment['id']) == selectedEnrollmentId) {
                    selected = enrollment;
                    break;
                  }
                }
                if (selected == null) {
                  setDlg(() => formError = 'Select a trainee before scheduling');
                  return;
                }
                final studentId = _userIdOf(selected);
                if (studentId == null) {
                  setDlg(() => formError = 'Select a trainee before scheduling');
                  return;
                }
                final examiner = examinerCtrl.text.trim();
                if (examiner.isEmpty) {
                  setDlg(() => formError = 'Examiner name is required');
                  return;
                }
                final batchId = _positiveId(selected['batchId']);
                final res = await widget.auth.scheduleGrading({
                  'studentId': studentId,
                  'traineeId': studentId,
                  if (batchId != null && batchId > 0) 'batchId': batchId,
                  'discipline': _selectedStyle,
                  'style': _selectedStyle,
                  'targetBelt': targetBelt,
                  'scheduledDate': '${assessmentDate.year}-${assessmentDate.month.toString().padLeft(2, '0')}-${assessmentDate.day.toString().padLeft(2, '0')}',
                  'trainerName': examiner,
                  'examiner': examiner,
                  'remarks': remarksCtrl.text.trim(),
                });
                if (!ctx.mounted) return;
                if (res['success'] == true) {
                  Navigator.pop(ctx);
                  if (mounted) {
                    ScaffoldMessenger.of(context).showSnackBar(
                      SnackBar(content: Text(res['message']?.toString() ?? 'Assessment scheduled')),
                    );
                    _loadData();
                  }
                } else {
                  setDlg(() => formError = res['error']?.toString() ?? 'Could not schedule the assessment');
                }
              },
              child: const Text('Schedule'),
            ),
          ],
        ),
      ),
    );
  }

  Future<void> _showScoreDialog(Map<String, dynamic> grading) async {
    final gid = grading['id'] is int ? grading['id'] as int : int.tryParse('${grading['id']}');
    if (gid == null) return;
    double score = 80;
    bool passed = true;
    bool autoPromote = true;
    final remarksCtrl = TextEditingController(text: 'Demonstrated solid technique and balance.');

    await showDialog(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setDlg) => AlertDialog(
          title: Text('Score: ${grading['traineeName'] ?? 'Trainee'}', style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 16)),
          content: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Text('Target Belt: ${grading['targetBelt'] ?? ''}', style: const TextStyle(fontWeight: FontWeight.w600)),
                const SizedBox(height: 12),
                Text('Performance Score: ${score.toInt()}/100', style: const TextStyle(fontWeight: FontWeight.w700)),
                Slider(
                  value: score,
                  min: 0,
                  max: 100,
                  divisions: 20,
                  activeColor: MartialArtsCentreDashboardScreen.primary,
                  onChanged: (v) => setDlg(() {
                    score = v;
                    passed = score >= 60;
                  }),
                ),
                CheckboxListTile(
                  contentPadding: EdgeInsets.zero,
                  value: passed,
                  title: const Text('Passed Assessment', style: TextStyle(fontWeight: FontWeight.w600)),
                  onChanged: (v) => setDlg(() => passed = v ?? false),
                ),
                if (passed)
                  CheckboxListTile(
                    contentPadding: EdgeInsets.zero,
                    value: autoPromote,
                    title: const Text('Auto-Promote & Issue Certificate', style: TextStyle(fontSize: 13)),
                    onChanged: (v) => setDlg(() => autoPromote = v ?? false),
                  ),
                const SizedBox(height: 8),
                TextField(
                  controller: remarksCtrl,
                  decoration: const InputDecoration(labelText: 'Examiner Remarks', border: OutlineInputBorder()),
                  maxLines: 2,
                ),
              ],
            ),
          ),
          actions: [
            TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('Cancel')),
            FilledButton(
              style: FilledButton.styleFrom(backgroundColor: MartialArtsCentreDashboardScreen.primary),
              onPressed: () async {
                Navigator.pop(ctx);
                final res = await widget.auth.scoreGrading(gid, {
                  'score': score.toInt(),
                  'passed': passed,
                  'autoPromote': autoPromote,
                  'remarks': remarksCtrl.text.trim(),
                });
                if (mounted) {
                  ScaffoldMessenger.of(context).showSnackBar(
                    SnackBar(content: Text(res['message']?.toString() ?? 'Assessment scored')),
                  );
                  _loadData();
                }
              },
              child: const Text('Submit Score'),
            ),
          ],
        ),
      ),
    );
  }

  Future<void> _promote(int gid) async {
    final res = await widget.auth.promoteGrading(gid);
    if (mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(res['message']?.toString() ?? 'Belt promotion approved')),
      );
      _loadData();
    }
  }

  @override
  Widget build(BuildContext context) {
    if (_loading) {
      return const Center(child: CircularProgressIndicator());
    }
    final scheduledCount = _gradings.where((g) => g['status'] == 'SCHEDULED').length;
    final passedCount = _gradings.where((g) => g['passed'] == true || g['status'] == 'PASSED').length;
    final promotedCount = _gradings.where((g) => g['status'] == 'PROMOTED').length;

    return SingleChildScrollView(
      padding: const EdgeInsets.all(16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              _metricTile('Scheduled', '$scheduledCount', const Color(0xFFD97706)),
              const SizedBox(width: 8),
              _metricTile('Passed', '$passedCount', const Color(0xFF16A34A)),
              const SizedBox(width: 8),
              _metricTile('Promoted', '$promotedCount', const Color(0xFF4F46E5)),
            ],
          ),
          const SizedBox(height: 16),
          FilledButton.icon(
            style: FilledButton.styleFrom(
              backgroundColor: MartialArtsCentreDashboardScreen.primary,
              padding: const EdgeInsets.symmetric(vertical: 14),
              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
            ),
            onPressed: _showScheduleDialog,
            icon: const Icon(Icons.add_task_rounded),
            label: const Text('Schedule Belt Grading Assessment', style: TextStyle(fontWeight: FontWeight.w700)),
          ),
          const SizedBox(height: 20),
          const Text('Grading & Skill Assessments', style: TextStyle(fontSize: 16, fontWeight: FontWeight.w800, color: MartialArtsCentreDashboardScreen.navy)),
          const SizedBox(height: 10),
          if (_gradings.isEmpty)
            Container(
              padding: const EdgeInsets.all(24),
              decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(12)),
              child: const Center(child: Text('No grading assessments scheduled yet.', style: TextStyle(color: Color(0xFF64748B)))),
            )
          else
            ..._gradings.map((g) {
              final gid = g['id'] is int ? g['id'] as int : int.tryParse('${g['id']}');
              final status = (g['status'] ?? 'SCHEDULED').toString().toUpperCase();
              return Card(
                elevation: 1,
                margin: const EdgeInsets.only(bottom: 10),
                shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                child: Padding(
                  padding: const EdgeInsets.all(14),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        children: [
                          Expanded(
                            child: Text(
                              g['traineeName']?.toString() ?? 'Trainee',
                              style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 15),
                            ),
                          ),
                          Container(
                            padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                            decoration: BoxDecoration(
                              color: status == 'PROMOTED'
                                  ? const Color(0xFFDCFCE7)
                                  : status == 'PASSED'
                                      ? const Color(0xFFEFF6FF)
                                      : const Color(0xFFFEF3C7),
                              borderRadius: BorderRadius.circular(6),
                            ),
                            child: Text(
                              status,
                              style: TextStyle(
                                fontSize: 11,
                                fontWeight: FontWeight.w800,
                                color: status == 'PROMOTED'
                                    ? const Color(0xFF166534)
                                    : status == 'PASSED'
                                        ? const Color(0xFF1D4ED8)
                                        : const Color(0xFF92400E),
                              ),
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 6),
                      Text('Target Belt: ${g['targetBelt'] ?? 'Yellow'} · Style: ${g['style'] ?? 'Self-Defence'}', style: const TextStyle(fontSize: 13, color: Color(0xFF475569))),
                      Text('Date: ${g['scheduledDate'] ?? ''} · Examiner: ${g['examiner'] ?? 'Sensei'}', style: const TextStyle(fontSize: 12, color: Color(0xFF64748B))),
                      if (g['remarks'] != null && g['remarks'].toString().isNotEmpty)
                        Padding(
                          padding: const EdgeInsets.only(top: 4),
                          child: Text('Remarks: ${g['remarks']}', style: const TextStyle(fontSize: 12, fontStyle: FontStyle.italic, color: Color(0xFF334155))),
                        ),
                      const SizedBox(height: 10),
                      Row(
                        mainAxisAlignment: MainAxisAlignment.end,
                        children: [
                          if (status == 'SCHEDULED')
                            FilledButton.tonalIcon(
                              onPressed: () => _showScoreDialog(g),
                              icon: const Icon(Icons.rate_review_outlined, size: 16),
                              label: const Text('Score / Evaluate'),
                            ),
                          if (status == 'PASSED' && gid != null)
                            FilledButton.icon(
                              style: FilledButton.styleFrom(backgroundColor: const Color(0xFF16A34A)),
                              onPressed: () => _promote(gid),
                              icon: const Icon(Icons.military_tech_rounded, size: 16),
                              label: const Text('Approve Belt Promotion'),
                            ),
                          if (status == 'PROMOTED')
                            const Row(
                              children: [
                                Icon(Icons.check_circle, color: Color(0xFF16A34A), size: 16),
                                SizedBox(width: 4),
                                Text('Certificate Issued', style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700, color: Color(0xFF16A34A))),
                              ],
                            ),
                        ],
                      ),
                    ],
                  ),
                ),
              );
            }),
        ],
      ),
    );
  }

  Widget _metricTile(String label, String value, Color color) {
    return Expanded(
      child: Container(
        padding: const EdgeInsets.all(12),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(12),
          border: Border.all(color: const Color(0xFFE2E8F0)),
        ),
        child: Column(
          children: [
            Text(value, style: TextStyle(fontSize: 20, fontWeight: FontWeight.w900, color: color)),
            const SizedBox(height: 2),
            Text(label, style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w600, color: Color(0xFF64748B))),
          ],
        ),
      ),
    );
  }
}

// ==========================================
// 6. INSTRUCTOR STAFF TAB
// ==========================================
class _InstructorsTab extends StatefulWidget {
  const _InstructorsTab({required this.auth});
  final CentreAuthService auth;

  @override
  State<_InstructorsTab> createState() => _InstructorsTabState();
}

class _InstructorsTabState extends State<_InstructorsTab> {
  bool _loading = false;
  List<Map<String, dynamic>> _instructors = [];

  @override
  void initState() {
    super.initState();
    _loadInstructors();
  }

  Future<void> _loadInstructors() async {
    setState(() => _loading = true);
    try {
      final res = await widget.auth.getInstructors();
      if (res['success'] == true && res['instructors'] is List) {
        _instructors = (res['instructors'] as List).whereType<Map>().map((e) => Map<String, dynamic>.from(e)).toList();
      }
    } catch (_) {
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _showAddInstructorDialog() async {
    final nameCtrl = TextEditingController();
    final desigCtrl = TextEditingController(text: 'Instructor');
    final phoneCtrl = TextEditingController();
    final emailCtrl = TextEditingController();
    final specCtrl = TextEditingController();

    await showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Add Instructor Staff', style: TextStyle(fontWeight: FontWeight.w800, fontSize: 16)),
        content: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              TextField(controller: nameCtrl, decoration: const InputDecoration(labelText: 'Full Name *', border: OutlineInputBorder())),
              const SizedBox(height: 10),
              TextField(controller: desigCtrl, decoration: const InputDecoration(labelText: 'Designation (e.g. Head Coach)', border: OutlineInputBorder())),
              const SizedBox(height: 10),
              TextField(controller: phoneCtrl, decoration: const InputDecoration(labelText: 'Phone', border: OutlineInputBorder()), keyboardType: TextInputType.phone),
              const SizedBox(height: 10),
              TextField(controller: emailCtrl, decoration: const InputDecoration(labelText: 'Email', border: OutlineInputBorder()), keyboardType: TextInputType.emailAddress),
              const SizedBox(height: 10),
              TextField(controller: specCtrl, decoration: const InputDecoration(labelText: 'Specialization (e.g. Karate, Krav Maga)', border: OutlineInputBorder())),
            ],
          ),
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('Cancel')),
          FilledButton(
            style: FilledButton.styleFrom(backgroundColor: MartialArtsCentreDashboardScreen.primary),
            onPressed: () async {
              if (nameCtrl.text.trim().isEmpty) return;
              Navigator.pop(ctx);
              final res = await widget.auth.createInstructor({
                'name': nameCtrl.text.trim(),
                'designation': desigCtrl.text.trim(),
                'phone': phoneCtrl.text.trim(),
                'email': emailCtrl.text.trim(),
                'specialization': specCtrl.text.trim(),
              });
              if (mounted) {
                ScaffoldMessenger.of(context).showSnackBar(
                  SnackBar(content: Text(res['message']?.toString() ?? 'Instructor added')),
                );
                _loadInstructors();
              }
            },
            child: const Text('Add'),
          ),
        ],
      ),
    );
  }

  Future<void> _showEditInstructorDialog(Map<String, dynamic> inst) async {
    final iid = inst['id'] is int ? inst['id'] as int : int.tryParse('${inst['id']}');
    if (iid == null) return;
    final nameCtrl = TextEditingController(text: inst['name']?.toString() ?? '');
    final desigCtrl = TextEditingController(text: inst['designation']?.toString() ?? 'Instructor');
    final phoneCtrl = TextEditingController(text: inst['phone']?.toString() ?? '');
    final emailCtrl = TextEditingController(text: inst['email']?.toString() ?? '');
    final specCtrl = TextEditingController(text: inst['specialization']?.toString() ?? '');
    final expCtrl = TextEditingController(text: inst['experienceYears']?.toString() ?? '');
    String? formError;

    await showDialog(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setDlg) => AlertDialog(
          title: const Text('Edit Instructor', style: TextStyle(fontWeight: FontWeight.w800, fontSize: 16)),
          content: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                TextField(controller: nameCtrl, decoration: const InputDecoration(labelText: 'Full Name *', border: OutlineInputBorder())),
                const SizedBox(height: 10),
                TextField(controller: desigCtrl, decoration: const InputDecoration(labelText: 'Designation', border: OutlineInputBorder())),
                const SizedBox(height: 10),
                TextField(controller: phoneCtrl, decoration: const InputDecoration(labelText: 'Phone', border: OutlineInputBorder()), keyboardType: TextInputType.phone),
                const SizedBox(height: 10),
                TextField(controller: emailCtrl, decoration: const InputDecoration(labelText: 'Email', border: OutlineInputBorder()), keyboardType: TextInputType.emailAddress),
                const SizedBox(height: 10),
                TextField(controller: specCtrl, decoration: const InputDecoration(labelText: 'Specialization', border: OutlineInputBorder())),
                const SizedBox(height: 10),
                TextField(controller: expCtrl, decoration: const InputDecoration(labelText: 'Experience', border: OutlineInputBorder())),
                if (formError != null) ...[
                  const SizedBox(height: 8),
                  Text(formError!, style: const TextStyle(color: Color(0xFFBE123C), fontSize: 12)),
                ],
              ],
            ),
          ),
          actions: [
            TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('Cancel')),
            FilledButton(
              style: FilledButton.styleFrom(backgroundColor: MartialArtsCentreDashboardScreen.primary),
              onPressed: () async {
                final name = nameCtrl.text.trim();
                final email = emailCtrl.text.trim();
                final phone = phoneCtrl.text.trim();
                if (name.length < 2) {
                  setDlg(() => formError = 'Instructor name is required');
                  return;
                }
                if (email.isNotEmpty && !RegExp(r'^[^@\s]+@[^@\s]+\.[^@\s]+$').hasMatch(email)) {
                  setDlg(() => formError = 'Enter a valid email address');
                  return;
                }
                if (phone.isNotEmpty && !RegExp(r'^\d{10}$').hasMatch(phone)) {
                  setDlg(() => formError = 'Phone number must be 10 digits');
                  return;
                }
                final res = await widget.auth.updateInstructor(iid, {
                  'name': name,
                  'designation': desigCtrl.text.trim(),
                  'phone': phone,
                  'email': email,
                  'specialization': specCtrl.text.trim(),
                  'experienceYears': expCtrl.text.trim(),
                });
                if (!ctx.mounted) return;
                if (res['success'] == true) {
                  Navigator.pop(ctx);
                  if (mounted) {
                    ScaffoldMessenger.of(context).showSnackBar(
                      SnackBar(content: Text(res['message']?.toString() ?? 'Instructor updated')),
                    );
                    _loadInstructors();
                  }
                } else {
                  setDlg(() => formError = res['error']?.toString() ?? 'Could not update instructor');
                }
              },
              child: const Text('Save'),
            ),
          ],
        ),
      ),
    );
  }

  Future<void> _deleteInstructor(int id) async {
    final res = await widget.auth.deleteInstructor(id);
    if (mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(res['message']?.toString() ?? 'Instructor removed')),
      );
      _loadInstructors();
    }
  }

  @override
  Widget build(BuildContext context) {
    if (_loading) return const Center(child: CircularProgressIndicator());

    return Scaffold(
      backgroundColor: Colors.transparent,
      floatingActionButton: FloatingActionButton.extended(
        backgroundColor: MartialArtsCentreDashboardScreen.primary,
        onPressed: _showAddInstructorDialog,
        icon: const Icon(Icons.person_add),
        label: const Text('Add Instructor'),
      ),
      body: _instructors.isEmpty
          ? Center(
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  const Icon(Icons.badge_outlined, size: 48, color: Color(0xFF94A3B8)),
                  const SizedBox(height: 12),
                  const Text('No instructors added yet', style: TextStyle(fontWeight: FontWeight.w700, color: Color(0xFF475569))),
                  const SizedBox(height: 8),
                  TextButton.icon(
                    onPressed: _showAddInstructorDialog,
                    icon: const Icon(Icons.add),
                    label: const Text('Add First Instructor'),
                  ),
                ],
              ),
            )
          : ListView.separated(
              padding: const EdgeInsets.all(16),
              itemCount: _instructors.length,
              separatorBuilder: (_, __) => const SizedBox(height: 8),
              itemBuilder: (_, i) {
                final inst = _instructors[i];
                final iid = inst['id'] is int ? inst['id'] as int : int.tryParse('${inst['id']}');
                return Card(
                  elevation: 1,
                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                  child: ListTile(
                    leading: CircleAvatar(
                      backgroundColor: const Color(0xFFFEE2E2),
                      child: Text(
                        (inst['name']?.toString() ?? 'I').substring(0, 1).toUpperCase(),
                        style: const TextStyle(fontWeight: FontWeight.w800, color: MartialArtsCentreDashboardScreen.primary),
                      ),
                    ),
                    title: Text(inst['name']?.toString() ?? 'Instructor', style: const TextStyle(fontWeight: FontWeight.w700)),
                    subtitle: Text('${inst['designation'] ?? 'Coach'} · ${inst['phone'] ?? inst['email'] ?? ''}'),
                    trailing: iid == null
                        ? null
                        : Row(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              IconButton(
                                tooltip: 'Edit',
                                icon: const Icon(Icons.edit_outlined, color: Color(0xFF334155)),
                                onPressed: () => _showEditInstructorDialog(inst),
                              ),
                              IconButton(
                                tooltip: 'Remove',
                                icon: const Icon(Icons.delete_outline, color: Color(0xFFEF4444)),
                                onPressed: () => _deleteInstructor(iid),
                              ),
                            ],
                          ),
                  ),
                );
              },
            ),
    );
  }
}

// ==========================================
// 8. PAST SESSIONS TAB
// ==========================================
class _PastSessionsTab extends StatelessWidget {
  const _PastSessionsTab({required this.classes});
  final List<Map<String, dynamic>> classes;

  @override
  Widget build(BuildContext context) {
    final past = classes.where((c) {
      final status = (c['status'] ?? '').toString().toUpperCase();
      return status == 'ENDED' || status == 'COMPLETED' || c['isPast'] == true;
    }).toList();

    if (past.isEmpty) {
      return Center(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: const [
            Icon(Icons.history_toggle_off_rounded, size: 48, color: Color(0xFF94A3B8)),
            SizedBox(height: 12),
            Text('No completed online sessions yet.', style: TextStyle(fontWeight: FontWeight.w600, color: Color(0xFF64748B))),
          ],
        ),
      );
    }

    return ListView.separated(
      padding: const EdgeInsets.all(16),
      itemCount: past.length,
      separatorBuilder: (_, __) => const SizedBox(height: 8),
      itemBuilder: (_, i) {
        final c = past[i];
        final recording = c['recordingUrl']?.toString();
        return Card(
          elevation: 1,
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
          child: Padding(
            padding: const EdgeInsets.all(14),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Expanded(
                      child: Text(c['title']?.toString() ?? 'Session', style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 15)),
                    ),
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
                      decoration: BoxDecoration(color: const Color(0xFFE2E8F0), borderRadius: BorderRadius.circular(4)),
                      child: const Text('COMPLETED', style: TextStyle(fontSize: 10, fontWeight: FontWeight.w800, color: Color(0xFF475569))),
                    ),
                  ],
                ),
                const SizedBox(height: 6),
                Text('Instructor: ${c['instructor'] ?? 'Sensei'} · Batch: ${c['batchName'] ?? 'General'}', style: const TextStyle(fontSize: 12, color: Color(0xFF64748B))),
                Text('Scheduled: ${c['scheduledDate'] ?? ''} ${c['scheduledTime'] ?? ''}', style: const TextStyle(fontSize: 12, color: Color(0xFF64748B))),
                if (recording != null && recording.isNotEmpty) ...[
                  const SizedBox(height: 10),
                  FilledButton.tonalIcon(
                    onPressed: () async {
                      final uri = Uri.tryParse(recording);
                      if (uri != null && await canLaunchUrl(uri)) {
                        await launchUrl(uri, mode: LaunchMode.externalApplication);
                      }
                    },
                    icon: const Icon(Icons.play_circle_outline, size: 18),
                    label: const Text('Watch Session Replay'),
                  ),
                ],
              ],
            ),
          ),
        );
      },
    );
  }
}
