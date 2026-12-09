import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:provider/provider.dart';
import '../../widgets/fdf_app_bar.dart';

import '../../services/auth_state.dart';
import '../../widgets/registration_form_kit.dart';

class ContactsScreen extends StatefulWidget {
  const ContactsScreen({super.key});

  @override
  State<ContactsScreen> createState() => _ContactsScreenState();
}

class _ContactsScreenState extends State<ContactsScreen> {
  bool _loading = true;
  String? _error;
  List<Map<String, dynamic>> _contacts = [];

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final res = await context.read<AuthState>().api.get('/api/me/trusted-contacts');
      if (!mounted) return;
      if (res['_status'] == 401) {
        _error = 'Please sign in to manage trusted contacts';
      } else if (res['success'] == true) {
        final list = (res['contacts'] as List?) ?? [];
        _contacts = list.map((e) => Map<String, dynamic>.from(e as Map)).toList();
      } else {
        _error = res['error']?.toString() ?? 'Failed to load contacts';
      }
    } catch (e) {
      _error = '$e';
    }
    if (mounted) setState(() => _loading = false);
  }

  Future<Map<String, dynamic>?> _promptContact({
    String title = 'Add emergency contact',
    Map<String, dynamic>? initial,
  }) {
    return showDialog<Map<String, dynamic>>(
      context: context,
      builder: (ctx) => _ContactEditorDialog(title: title, initial: initial),
    );
  }

  bool _submitting = false;

  Future<void> _silentRefresh() async {
    try {
      final res = await context.read<AuthState>().api.get('/api/me/trusted-contacts');
      if (!mounted) return;
      if (res['success'] == true && res['contacts'] is List) {
        final list = (res['contacts'] as List);
        setState(() {
          _contacts = list.map((e) => Map<String, dynamic>.from(e as Map)).toList();
          _error = null;
        });
      }
    } catch (_) {}
  }

  Future<void> _add() async {
    if (_submitting) return;
    final data = await _promptContact();
    if (data == null || !mounted) return;
    await WidgetsBinding.instance.endOfFrame;
    if (!mounted) return;

    setState(() => _submitting = true);
    try {
      final res = await context.read<AuthState>().api.post('/api/me/trusted-contacts', body: data);
      if (!mounted) return;

      final bool isSuccess = res['success'] == true ||
          res['contact'] != null ||
          (res['_status'] != null && (res['_status'] == 200 || res['_status'] == 201));

      if (isSuccess) {
        if (res['contact'] is Map) {
          final newContact = Map<String, dynamic>.from(res['contact'] as Map);
          _contacts.removeWhere((c) => c['id'] == newContact['id']);
          _contacts.add(newContact);
          _error = null;
        }
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Contact added successfully')),
        );
        _silentRefresh();
      } else {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(res['error']?.toString() ?? 'Could not add contact')),
        );
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Could not add contact: $e')),
        );
      }
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  Future<void> _edit(Map<String, dynamic> c) async {
    if (_submitting) return;
    final id = c['id'];
    final contactId = id is int ? id : int.tryParse('$id');
    if (contactId == null) return;

    final data = await _promptContact(title: 'Edit emergency contact', initial: c);
    if (data == null || !mounted) return;
    await WidgetsBinding.instance.endOfFrame;
    if (!mounted) return;

    setState(() => _submitting = true);
    try {
      final res = await context.read<AuthState>().api.put(
            '/api/me/trusted-contacts/$contactId',
            body: data,
          );
      if (!mounted) return;

      final bool isSuccess = res['success'] == true ||
          res['contact'] != null ||
          (res['_status'] != null && (res['_status'] == 200 || res['_status'] == 204));

      if (isSuccess) {
        if (res['contact'] is Map) {
          final updated = Map<String, dynamic>.from(res['contact'] as Map);
          final idx = _contacts.indexWhere((item) => item['id'] == contactId);
          if (idx >= 0) {
            _contacts[idx] = updated;
          }
          _error = null;
        }
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Contact updated successfully')),
        );
        _silentRefresh();
      } else {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(res['error']?.toString() ?? 'Could not update contact')),
        );
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Could not update contact: $e')),
        );
      }
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  Future<void> _delete(int id) async {
    final confirm = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Remove contact?'),
        content: const Text('They will no longer get SOS alerts from you.'),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Keep')),
          FilledButton(onPressed: () => Navigator.pop(ctx, true), child: const Text('Remove')),
        ],
      ),
    );
    if (confirm != true || !mounted) return;

    final res = await context.read<AuthState>().api.delete('/api/me/trusted-contacts/$id');
    if (!mounted) return;
    if (res['success'] == true) {
      await _load();
    } else {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(res['error']?.toString() ?? 'Delete failed')),
      );
    }
  }

  String _channelsLabel(Map<String, dynamic> c) {
    final parts = <String>[];
    if (c['canReceiveCall'] != false) parts.add('Call');
    if (c['canReceiveSMS'] != false) parts.add('SMS');
    if (c['canReceiveWhatsApp'] != false) parts.add('WA');
    if (c['canReceiveEmail'] == true) parts.add('Email');
    return parts.isEmpty ? 'No channels' : parts.join(' · ');
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: const FdfAppBar(title: Text('Emergency contacts')),
      floatingActionButton: FloatingActionButton(
        onPressed: _add,
        child: const Icon(Icons.add),
      ),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : _error != null
              ? Center(
                  child: Padding(
                    padding: const EdgeInsets.all(24),
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Text(_error!, textAlign: TextAlign.center),
                        const SizedBox(height: 12),
                        FilledButton(onPressed: _load, child: const Text('Retry')),
                      ],
                    ),
                  ),
                )
              : _contacts.isEmpty
                  ? const Center(
                      child: Padding(
                        padding: EdgeInsets.all(24),
                        child: Text(
                          'No contacts yet.\nTap + and add phone, WhatsApp & email so SOS can reach them automatically.',
                          textAlign: TextAlign.center,
                        ),
                      ),
                    )
                  : RefreshIndicator(
                      onRefresh: _load,
                      child: ListView.separated(
                        itemCount: _contacts.length,
                        separatorBuilder: (_, _) => const Divider(height: 1),
                        itemBuilder: (ctx, i) {
                          final c = _contacts[i];
                          final id = c['id'];
                          final contactId = id is int ? id : int.tryParse('$id');
                          return ListTile(
                            onTap: () => _edit(c),
                            leading: const CircleAvatar(child: Icon(Icons.person_outline)),
                            title: Text(c['name']?.toString() ?? 'Contact'),
                            subtitle: Text(
                              [
                                c['phone']?.toString() ?? '',
                                if ((c['email']?.toString() ?? '').isNotEmpty) c['email'].toString(),
                                _channelsLabel(c),
                              ].where((e) => e.isNotEmpty).join('\n'),
                            ),
                            isThreeLine: true,
                            trailing: contactId == null
                                ? null
                                : Row(
                                    mainAxisSize: MainAxisSize.min,
                                    children: [
                                      IconButton(
                                        tooltip: 'Edit',
                                        icon: const Icon(Icons.edit_outlined),
                                        onPressed: () => _edit(c),
                                      ),
                                      IconButton(
                                        tooltip: 'Remove',
                                        icon: const Icon(Icons.delete_outline),
                                        onPressed: () => _delete(contactId),
                                      ),
                                    ],
                                  ),
                          );
                        },
                      ),
                    ),
    );
  }
}

class _ContactEditorDialog extends StatefulWidget {
  const _ContactEditorDialog({required this.title, this.initial});

  final String title;
  final Map<String, dynamic>? initial;

  @override
  State<_ContactEditorDialog> createState() => _ContactEditorDialogState();
}

class _ContactEditorDialogState extends State<_ContactEditorDialog> {
  late final TextEditingController _nameCtrl;
  late final TextEditingController _phoneCtrl;
  late final TextEditingController _waCtrl;
  late final TextEditingController _emailCtrl;
  late final TextEditingController _relationCtrl;

  late bool _sms;
  late bool _emailOn;
  late bool _callOn;
  late bool _waOn;
  bool _waFollowsPhone = true;
  bool _syncingWhatsApp = false;
  String? _formError;

  @override
  void initState() {
    super.initState();
    final initial = widget.initial;
    _nameCtrl = TextEditingController(text: initial?['name']?.toString() ?? '');
    _phoneCtrl = TextEditingController(text: initial?['phone']?.toString() ?? '');
    _waCtrl = TextEditingController(
      text: initial?['whatsappNumber']?.toString() ?? initial?['phone']?.toString() ?? '',
    );
    _emailCtrl = TextEditingController(text: initial?['email']?.toString() ?? '');
    _relationCtrl = TextEditingController(text: initial?['relation']?.toString() ?? '');
    _sms = initial?['canReceiveSMS'] != false;
    _emailOn = initial?['canReceiveEmail'] == true ||
        (initial == null && (initial?['email']?.toString() ?? '').isNotEmpty);
    _callOn = initial?['canReceiveCall'] != false;
    _waOn = initial?['canReceiveWhatsApp'] != false;
    _waFollowsPhone = _waCtrl.text.isEmpty || _waCtrl.text == _phoneCtrl.text;
  }

  @override
  void dispose() {
    _nameCtrl.dispose();
    _phoneCtrl.dispose();
    _waCtrl.dispose();
    _emailCtrl.dispose();
    _relationCtrl.dispose();
    super.dispose();
  }

  void _syncWhatsApp(String phone) {
    if (!_waFollowsPhone) return;
    _syncingWhatsApp = true;
    _waCtrl.value = TextEditingValue(
      text: phone,
      selection: TextSelection.collapsed(offset: phone.length),
    );
    _syncingWhatsApp = false;
  }

  void _save() {
    final name = _nameCtrl.text.trim();
    final phone = _phoneCtrl.text.trim();
    final wa = _waCtrl.text.trim().isEmpty ? phone : _waCtrl.text.trim();
    final email = _emailCtrl.text.trim();
    String? error;
    if (name.isEmpty) {
      error = 'Name is required';
    } else if (!RegValidators.isPhone10(phone)) {
      error = 'Phone must be exactly 10 digits';
    } else if (!RegValidators.isPhone10(wa)) {
      error = 'WhatsApp must be exactly 10 digits';
    } else if (_emailOn && email.isEmpty) {
      error = 'Add email or turn off Email on SOS';
    } else if (email.isNotEmpty && !RegValidators.isEmail(email)) {
      error = 'Enter a valid email';
    }
    if (error != null) {
      setState(() => _formError = error);
      return;
    }

    FocusManager.instance.primaryFocus?.unfocus();
    Navigator.pop(context, <String, dynamic>{
      'name': name,
      'phone': phone,
      'whatsappNumber': wa,
      'email': email,
      'relation': _relationCtrl.text.trim(),
      'canReceiveSMS': _sms,
      'canReceiveEmail': _emailOn && email.isNotEmpty,
      'canReceiveCall': _callOn,
      'canReceiveWhatsApp': _waOn,
    });
  }

  @override
  Widget build(BuildContext context) {
    return AlertDialog(
      title: Text(widget.title),
      content: SingleChildScrollView(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            const Text(
              'SOS will auto-call, SMS, email and open WhatsApp with your live location using these details.',
              style: TextStyle(fontSize: 12, color: Color(0xFF64748B), height: 1.35),
            ),
            const SizedBox(height: 12),
            TextField(
              controller: _nameCtrl,
              textCapitalization: TextCapitalization.words,
              decoration: const InputDecoration(
                labelText: 'Name *',
                border: OutlineInputBorder(),
              ),
            ),
            const SizedBox(height: 10),
            TextField(
              controller: _phoneCtrl,
              keyboardType: TextInputType.phone,
              maxLength: 10,
              inputFormatters: [FilteringTextInputFormatter.digitsOnly],
              onChanged: _syncWhatsApp,
              decoration: const InputDecoration(
                labelText: 'Phone (call / SMS) *',
                border: OutlineInputBorder(),
                counterText: '',
              ),
            ),
            const SizedBox(height: 10),
            TextField(
              controller: _waCtrl,
              keyboardType: TextInputType.phone,
              maxLength: 10,
              inputFormatters: [FilteringTextInputFormatter.digitsOnly],
              onChanged: (_) {
                if (_syncingWhatsApp || !_waFollowsPhone) return;
                setState(() => _waFollowsPhone = false);
              },
              decoration: const InputDecoration(
                labelText: 'WhatsApp number *',
                hintText: 'Usually same as phone',
                border: OutlineInputBorder(),
                counterText: '',
              ),
            ),
            const SizedBox(height: 10),
            TextField(
              controller: _emailCtrl,
              keyboardType: TextInputType.emailAddress,
              decoration: const InputDecoration(
                labelText: 'Email (for SOS mail)',
                border: OutlineInputBorder(),
              ),
            ),
            const SizedBox(height: 10),
            TextField(
              controller: _relationCtrl,
              decoration: const InputDecoration(
                labelText: 'Relation (optional)',
                hintText: 'Mother, Friend, …',
                border: OutlineInputBorder(),
              ),
            ),
            const SizedBox(height: 8),
            SwitchListTile(
              contentPadding: EdgeInsets.zero,
              title: const Text('Call on SOS', style: TextStyle(fontSize: 14)),
              value: _callOn,
              onChanged: (v) => setState(() => _callOn = v),
            ),
            SwitchListTile(
              contentPadding: EdgeInsets.zero,
              title: const Text('SMS on SOS', style: TextStyle(fontSize: 14)),
              value: _sms,
              onChanged: (v) => setState(() => _sms = v),
            ),
            SwitchListTile(
              contentPadding: EdgeInsets.zero,
              title: const Text('WhatsApp location share', style: TextStyle(fontSize: 14)),
              value: _waOn,
              onChanged: (v) => setState(() => _waOn = v),
            ),
            SwitchListTile(
              contentPadding: EdgeInsets.zero,
              title: const Text('Email on SOS', style: TextStyle(fontSize: 14)),
              value: _emailOn,
              onChanged: (v) => setState(() => _emailOn = v),
            ),
            if (_formError != null) ...[
              const SizedBox(height: 8),
              Text(_formError!, style: const TextStyle(color: Colors.red, fontSize: 13)),
            ],
          ],
        ),
      ),
      actions: [
        TextButton(onPressed: () => Navigator.pop(context), child: const Text('Cancel')),
        FilledButton(onPressed: _save, child: const Text('Save')),
      ],
    );
  }
}
