import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../widgets/fdf_app_bar.dart';

import '../../config/glow_catalog.dart';
import '../../services/auth_state.dart';
import '../../services/glow_space_service.dart';
import '../../services/payment_service.dart';
import '../../widgets/module_payment_checkout.dart';
import 'glow_booking_confirmation_screen.dart';

class GlowSpaceSalonDetailScreen extends StatefulWidget {
  const GlowSpaceSalonDetailScreen({super.key, required this.salonId});

  final int salonId;

  static const Color primary = Color(0xFFF43F5E);
  static const Color navy = Color(0xFF1E1B4B);
  static const Color textGray = Color(0xFF64748B);

  @override
  State<GlowSpaceSalonDetailScreen> createState() => _GlowSpaceSalonDetailScreenState();
}

class _GlowSpaceSalonDetailScreenState extends State<GlowSpaceSalonDetailScreen> {
  late final GlowSpaceService _api;
  late final ModulePaymentCheckout _checkout;
  bool _loading = true;
  String? _error;
  Map<String, dynamic>? _salon;
  List<Map<String, dynamic>> _services = [];
  List<Map<String, dynamic>> _treatments = [];
  List<Map<String, dynamic>> _offers = [];
  List<Map<String, dynamic>> _reviews = [];
  List<String> _photos = [];
  bool _favorite = false;
  bool _canReview = false;
  String? _nextSlotLabel;
  String? _cancelPolicy;

  @override
  void initState() {
    super.initState();
    final api = context.read<AuthState>().api;
    _api = GlowSpaceService(api);
    _checkout = ModulePaymentCheckout(PaymentService(api));
    _checkout.bind(
      onSuccess: (r) => _checkout.handleSuccess(context, r),
      onError: (r) => _checkout.handleError(r),
    );
    _load();
  }

  @override
  void dispose() {
    _checkout.dispose();
    super.dispose();
  }

  String _mediaUrl(String? path) {
    if (path == null || path.isEmpty) return '';
    if (path.startsWith('http')) return path;
    final base = context.read<AuthState>().api.baseUrl;
    return path.startsWith('/') ? '$base$path' : '$base/$path';
  }

  List<Map<String, dynamic>> _toList(dynamic raw) =>
      raw is List ? raw.whereType<Map>().map((e) => Map<String, dynamic>.from(e)).toList() : <Map<String, dynamic>>[];

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final res = await _api.salonDetail(widget.salonId);
      if (!mounted) return;
      if (res['success'] == true && res['salon'] is Map) {
        _salon = Map<String, dynamic>.from(res['salon'] as Map);
        _services = _toList(res['services']);
        _treatments = _toList(res['treatments']);
        _offers = _toList(res['offers']);
        _reviews = _toList(res['reviews']);
        _photos = (res['salon'] is Map && (res['salon'] as Map)['galleryPhotos'] is List)
            ? ((res['salon'] as Map)['galleryPhotos'] as List).map((e) => e.toString()).toList()
            : <String>[];
        _favorite = res['favorite'] == true || _salon?['favorite'] == true;
        _canReview = res['canReview'] == true;
        _nextSlotLabel = res['nextSlot'] is Map ? (res['nextSlot'] as Map)['label']?.toString() : null;
        if (res['noSlotsToday'] == true) _nextSlotLabel ??= 'No slots today';
        _cancelPolicy = res['cancelPolicy']?.toString() ?? GlowCatalog.cancelPolicy;
      } else {
        _error = res['error']?.toString() ?? 'Could not load salon';
      }
    } catch (e) {
      _error = '$e';
    }
    if (mounted) setState(() => _loading = false);
  }

  Future<void> _startPayment({required int bookingId, required String title}) async {
    await _checkout.pay(
      context: context,
      description: 'Glow Space · $title',
      createOrderFn: () => PaymentService(context.read<AuthState>().api)
          .createGlowBookingOrder(bookingId),
      verifyPayload: (response) => {
        'razorpay_order_id': response.orderId,
        'razorpay_payment_id': response.paymentId,
        'razorpay_signature': response.signature,
        'type': 'GLOW_BOOKING',
        'bookingId': bookingId,
      },
      onSuccess: () async {
        if (!mounted) return;
        await Navigator.of(context).push(
          MaterialPageRoute(builder: (_) => GlowBookingConfirmationScreen(bookingId: bookingId)),
        );
      },
    );
  }

  Future<void> _writeReview() async {
    int rating = 5;
    final comment = TextEditingController();
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setLocal) => AlertDialog(
          title: const Text('Write a review'),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              DropdownButtonFormField<int>(
                initialValue: rating,
                items: const [1, 2, 3, 4, 5].map((e) => DropdownMenuItem(value: e, child: Text('$e ★'))).toList(),
                onChanged: (v) => setLocal(() => rating = v ?? 5),
                decoration: const InputDecoration(labelText: 'Rating'),
              ),
              const SizedBox(height: 8),
              TextField(controller: comment, maxLines: 3, decoration: const InputDecoration(labelText: 'Comment')),
            ],
          ),
          actions: [
            TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Cancel')),
            FilledButton(onPressed: () => Navigator.pop(ctx, true), child: const Text('Post')),
          ],
        ),
      ),
    );
    if (ok != true) return;
    final res = await _api.addReview(widget.salonId, rating: rating, comment: comment.text.trim());
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(content: Text(res['success'] == true ? 'Review saved' : (res['error']?.toString() ?? 'Failed'))),
    );
    if (res['success'] == true) _load();
  }

  Widget _detailRow(String label, String value, IconData icon) {
    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Icon(icon, size: 16, color: GlowSpaceSalonDetailScreen.primary),
        const SizedBox(width: 8),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(label, style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 12, color: GlowSpaceSalonDetailScreen.navy)),
              const SizedBox(height: 2),
              Text(value, style: const TextStyle(fontSize: 13, color: GlowSpaceSalonDetailScreen.textGray, height: 1.35)),
            ],
          ),
        ),
      ],
    );
  }

  Future<void> _book({
    required String itemType,
    required int itemId,
    required String title,
    Map<String, dynamic>? serviceDetails,
  }) async {
    final initialDate = DateTime.now();
    int step = 1; // 1 = View Service Details, 2 = Booking Schedule

    final sName = serviceDetails?['name']?.toString() ??
        serviceDetails?['serviceName']?.toString() ??
        serviceDetails?['title']?.toString() ??
        title;
    final sCat = serviceDetails?['category']?.toString() ?? '';
    final sCatLabel = serviceDetails?['categoryLabel']?.toString() ?? GlowCatalog.labelFor(sCat);
    final sSalon = _salon?['name']?.toString() ?? serviceDetails?['salonName']?.toString() ?? '';
    final sPrice = serviceDetails?['price'] ?? serviceDetails?['discountedPrice'] ?? serviceDetails?['offerPrice'];
    final sDuration = serviceDetails?['durationMinutes'] ?? serviceDetails?['duration'];
    final sIngredients = serviceDetails?['ingredients']?.toString() ?? '';
    final sAllergens = serviceDetails?['allergenInfo']?.toString() ?? '';
    final sDesc = serviceDetails?['description']?.toString() ?? '';

    final payload = await showModalBottomSheet<Map<String, String>>(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.white,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
      ),
      builder: (ctx) {
        DateTime pickedDate = initialDate;
        final durationMinutes = int.tryParse('$sDuration');
        List<String> slots = const [];
        String pickedTime = '';
        var slotsRequested = false;
        final addressCtrl = TextEditingController();
        final notesCtrl = TextEditingController();
        String type = 'ONLINE';

        return StatefulBuilder(
          builder: (ctx, setLocal) {
            if (!slotsRequested) {
              slotsRequested = true;
              final todayKey =
                  '${pickedDate.year}-${pickedDate.month.toString().padLeft(2, '0')}-${pickedDate.day.toString().padLeft(2, '0')}';
              _api.salonSlots(widget.salonId, date: todayKey, durationMinutes: durationMinutes).then((slotRes) {
                if (!ctx.mounted) return;
                final fetched = GlowCatalog.startsFromSlotResponse(slotRes);
                final filtered = GlowCatalog.filterAvailableSlots(pickedDate, fetched);
                setLocal(() {
                  slots = filtered;
                  pickedTime = slots.isNotEmpty ? slots.first : '';
                });
              });
            }
            final isToday = GlowCatalog.isSameDay(pickedDate, DateTime.now());
            final canConfirm = slots.isNotEmpty &&
                pickedTime.isNotEmpty &&
                GlowCatalog.isFutureSlot(pickedDate, pickedTime);

            return Padding(
              padding: EdgeInsets.only(bottom: MediaQuery.of(ctx).viewInsets.bottom),
              child: Container(
                constraints: BoxConstraints(maxHeight: MediaQuery.of(ctx).size.height * 0.88),
                padding: EdgeInsets.fromLTRB(20, 8, 20, 20 + MediaQuery.paddingOf(ctx).bottom),
                child: SingleChildScrollView(
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Center(
                        child: Container(
                          margin: const EdgeInsets.only(top: 4, bottom: 12),
                          width: 42,
                          height: 4,
                          decoration: BoxDecoration(
                            color: Colors.grey.shade300,
                            borderRadius: BorderRadius.circular(2),
                          ),
                        ),
                      ),
                      if (step == 1) ...[
                        // Step 1: View Service Details
                        Row(
                          children: [
                            Container(
                              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                              decoration: BoxDecoration(
                                color: GlowSpaceSalonDetailScreen.primary.withValues(alpha: 0.12),
                                borderRadius: BorderRadius.circular(999),
                              ),
                              child: Row(
                                mainAxisSize: MainAxisSize.min,
                                children: [
                                  Icon(GlowCatalog.iconFor(sCat), size: 14, color: GlowSpaceSalonDetailScreen.primary),
                                  const SizedBox(width: 4),
                                  Text(sCatLabel, style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w800, color: GlowSpaceSalonDetailScreen.primary)),
                                ],
                              ),
                            ),
                            const Spacer(),
                            IconButton(
                              icon: const Icon(Icons.close),
                              onPressed: () => Navigator.of(ctx).pop(),
                            ),
                          ],
                        ),
                        const SizedBox(height: 10),
                        Text(
                          sName,
                          style: const TextStyle(fontSize: 20, fontWeight: FontWeight.w900, color: GlowSpaceSalonDetailScreen.navy),
                        ),
                        if (sSalon.isNotEmpty) ...[
                          const SizedBox(height: 4),
                          Row(
                            children: [
                              const Icon(Icons.storefront_outlined, size: 15, color: GlowSpaceSalonDetailScreen.textGray),
                              const SizedBox(width: 6),
                              Expanded(
                                child: Text(sSalon, style: const TextStyle(fontSize: 13, color: GlowSpaceSalonDetailScreen.textGray, fontWeight: FontWeight.w600)),
                              ),
                            ],
                          ),
                        ],
                        const SizedBox(height: 14),
                        Wrap(
                          spacing: 8,
                          runSpacing: 8,
                          children: [
                            if (sPrice != null)
                              Container(
                                padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                                decoration: BoxDecoration(color: const Color(0xFFDCFCE7), borderRadius: BorderRadius.circular(999)),
                                child: Row(
                                  mainAxisSize: MainAxisSize.min,
                                  children: [
                                    const Icon(Icons.currency_rupee, size: 14, color: Color(0xFF166534)),
                                    Text('$sPrice', style: const TextStyle(fontWeight: FontWeight.w800, color: Color(0xFF166534), fontSize: 14)),
                                  ],
                                ),
                              ),
                            if (sDuration != null)
                              Container(
                                padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                                decoration: BoxDecoration(color: const Color(0xFFF1F5F9), borderRadius: BorderRadius.circular(999)),
                                child: Row(
                                  mainAxisSize: MainAxisSize.min,
                                  children: [
                                    const Icon(Icons.timer_outlined, size: 14, color: Color(0xFF475569)),
                                    const SizedBox(width: 4),
                                    Text('$sDuration min', style: const TextStyle(fontWeight: FontWeight.w700, color: Color(0xFF475569), fontSize: 13)),
                                  ],
                                ),
                              ),
                            Container(
                              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                              decoration: BoxDecoration(color: const Color(0xFFEFF6FF), borderRadius: BorderRadius.circular(999)),
                              child: const Row(
                                mainAxisSize: MainAxisSize.min,
                                children: [
                                  Icon(Icons.verified_outlined, size: 14, color: Color(0xFF1D4ED8)),
                                  SizedBox(width: 4),
                                  Text('Verified Quality', style: TextStyle(fontWeight: FontWeight.w700, color: Color(0xFF1D4ED8), fontSize: 13)),
                                ],
                              ),
                            ),
                          ],
                        ),
                        const SizedBox(height: 16),
                        Container(
                          width: double.infinity,
                          padding: const EdgeInsets.all(14),
                          decoration: BoxDecoration(
                            color: const Color(0xFFF8FAFC),
                            borderRadius: BorderRadius.circular(14),
                            border: Border.all(color: const Color(0xFFE2E8F0)),
                          ),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              const Text('Service Information', style: TextStyle(fontWeight: FontWeight.w800, fontSize: 14, color: GlowSpaceSalonDetailScreen.navy)),
                              const SizedBox(height: 10),
                              _detailRow('Products & Ingredients', sIngredients.isNotEmpty ? sIngredients : 'Standard Salon Quality Products', Icons.sanitizer_outlined),
                              const SizedBox(height: 10),
                              _detailRow('Allergen Information', sAllergens.isNotEmpty ? sAllergens : 'None reported / Patch test available', Icons.medical_services_outlined),
                              if (sDesc.isNotEmpty) ...[
                                const SizedBox(height: 10),
                                _detailRow('Overview', sDesc, Icons.description_outlined),
                              ],
                              const SizedBox(height: 10),
                              _detailRow('Service Availability', 'At salon or doorstep delivery', Icons.room_service_outlined),
                              const SizedBox(height: 10),
                              _detailRow('Cancellation Policy', GlowCatalog.cancelPolicy, Icons.shield_outlined),
                            ],
                          ),
                        ),
                        const SizedBox(height: 20),
                        SizedBox(
                          width: double.infinity,
                          child: FilledButton.icon(
                            onPressed: () => setLocal(() => step = 2),
                            icon: const Icon(Icons.calendar_month_outlined, size: 18),
                            label: const Text('Proceed with Booking', style: TextStyle(fontWeight: FontWeight.w800, fontSize: 15)),
                            style: FilledButton.styleFrom(
                              backgroundColor: GlowSpaceSalonDetailScreen.primary,
                              padding: const EdgeInsets.symmetric(vertical: 14),
                              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                            ),
                          ),
                        ),
                      ] else ...[
                        // Step 2: Schedule & Confirm
                        Row(
                          children: [
                            TextButton.icon(
                              onPressed: () => setLocal(() => step = 1),
                              icon: const Icon(Icons.arrow_back, size: 16),
                              label: const Text('View Service Details'),
                              style: TextButton.styleFrom(foregroundColor: GlowSpaceSalonDetailScreen.primary),
                            ),
                            const Spacer(),
                            IconButton(
                              icon: const Icon(Icons.close),
                              onPressed: () => Navigator.of(ctx).pop(),
                            ),
                          ],
                        ),
                        const SizedBox(height: 4),
                        Container(
                          padding: const EdgeInsets.all(12),
                          decoration: BoxDecoration(
                            color: GlowSpaceSalonDetailScreen.primary.withValues(alpha: 0.08),
                            borderRadius: BorderRadius.circular(12),
                          ),
                          child: Row(
                            children: [
                              Expanded(
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Text(sName, style: const TextStyle(fontWeight: FontWeight.w800, color: GlowSpaceSalonDetailScreen.navy)),
                                    if (sSalon.isNotEmpty)
                                      Text(sSalon, style: const TextStyle(fontSize: 12, color: GlowSpaceSalonDetailScreen.textGray)),
                                  ],
                                ),
                              ),
                              if (sPrice != null)
                                Text('₹$sPrice', style: const TextStyle(fontWeight: FontWeight.w800, color: GlowSpaceSalonDetailScreen.primary, fontSize: 16)),
                            ],
                          ),
                        ),
                        const SizedBox(height: 12),
                        ListTile(
                          contentPadding: EdgeInsets.zero,
                          title: const Text('Select Date', style: TextStyle(fontWeight: FontWeight.w700)),
                          subtitle: Text('${pickedDate.year}-${pickedDate.month.toString().padLeft(2, '0')}-${pickedDate.day.toString().padLeft(2, '0')}'),
                          trailing: const Icon(Icons.calendar_today, color: GlowSpaceSalonDetailScreen.primary),
                          onTap: () async {
                            final d = await showDatePicker(
                              context: ctx,
                              initialDate: pickedDate,
                              firstDate: DateTime.now(),
                              lastDate: DateTime.now().add(const Duration(days: 60)),
                            );
                            if (d == null) return;
                            final key = '${d.year}-${d.month.toString().padLeft(2, '0')}-${d.day.toString().padLeft(2, '0')}';
                            final slotRes = await _api.salonSlots(
                              widget.salonId,
                              date: key,
                              durationMinutes: durationMinutes,
                            );
                            final fetched = GlowCatalog.startsFromSlotResponse(slotRes);
                            final filtered = GlowCatalog.filterAvailableSlots(d, fetched);
                            setLocal(() {
                              pickedDate = d;
                              slots = filtered;
                              pickedTime = slots.isNotEmpty ? slots.first : '';
                            });
                          },
                        ),
                        if (slots.isEmpty)
                          Padding(
                            padding: const EdgeInsets.symmetric(vertical: 8),
                            child: Container(
                              padding: const EdgeInsets.all(10),
                              decoration: BoxDecoration(
                                color: const Color(0xFFFEF2F2),
                                borderRadius: BorderRadius.circular(8),
                                border: Border.all(color: const Color(0xFFFECDD3)),
                              ),
                              child: Row(
                                children: [
                                  const Icon(Icons.info_outline, color: Color(0xFFE11D48), size: 18),
                                  const SizedBox(width: 8),
                                  Expanded(
                                    child: Text(
                                      isToday
                                          ? 'No available slots for today. Please select another date.'
                                          : 'No slots available on this date.',
                                      style: const TextStyle(
                                        color: Color(0xFF9F1239),
                                        fontSize: 12,
                                        fontWeight: FontWeight.w600,
                                      ),
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          )
                        else ...[
                          const SizedBox(height: 6),
                          DropdownButtonFormField<String>(
                            initialValue: slots.contains(pickedTime) ? pickedTime : slots.first,
                            items: slots.map((t) => DropdownMenuItem(value: t, child: Text(GlowCatalog.formatTimeLabel(t)))).toList(),
                            onChanged: (v) => setLocal(() => pickedTime = v ?? pickedTime),
                            decoration: const InputDecoration(labelText: 'Available Time Slot', border: OutlineInputBorder()),
                          ),
                        ],
                        const SizedBox(height: 10),
                        DropdownButtonFormField<String>(
                          initialValue: type,
                          items: const [
                            DropdownMenuItem(value: 'ONLINE', child: Text('Online at salon')),
                            DropdownMenuItem(value: 'DOOR', child: Text('Door service')),
                          ],
                          onChanged: (v) => setLocal(() => type = v ?? 'ONLINE'),
                          decoration: const InputDecoration(labelText: 'Booking type', border: OutlineInputBorder()),
                        ),
                        if (type == 'DOOR') ...[
                          const SizedBox(height: 10),
                          TextField(controller: addressCtrl, maxLines: 2, decoration: const InputDecoration(labelText: 'Address', border: OutlineInputBorder())),
                        ],
                        const SizedBox(height: 10),
                        TextField(controller: notesCtrl, decoration: const InputDecoration(labelText: 'Special Notes / Requests (optional)', border: OutlineInputBorder())),
                        const SizedBox(height: 16),
                        SizedBox(
                          width: double.infinity,
                          child: FilledButton(
                            onPressed: !canConfirm
                                ? null
                                : () {
                                    if (!GlowCatalog.isFutureSlot(pickedDate, pickedTime)) {
                                      ScaffoldMessenger.of(context).showSnackBar(
                                        const SnackBar(content: Text('Selected time slot has already passed. Please select a future time slot.')),
                                      );
                                      return;
                                    }
                                    Navigator.of(ctx).pop({
                                      'bookingDate': '${pickedDate.year}-${pickedDate.month.toString().padLeft(2, '0')}-${pickedDate.day.toString().padLeft(2, '0')}',
                                      'preferredTime': pickedTime,
                                      'bookingType': type,
                                      'address': addressCtrl.text.trim(),
                                      'notes': notesCtrl.text.trim(),
                                    });
                                  },
                            style: FilledButton.styleFrom(
                              backgroundColor: GlowSpaceSalonDetailScreen.primary,
                              padding: const EdgeInsets.symmetric(vertical: 14),
                              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                            ),
                            child: const Text('Confirm Booking', style: TextStyle(fontWeight: FontWeight.w800, fontSize: 15)),
                          ),
                        ),
                      ],
                    ],
                  ),
                ),
              ),
            );
          },
        );
      },
    );
    if (payload == null) return;
    final bDate = DateTime.tryParse(payload['bookingDate'] ?? '');
    final bTime = payload['preferredTime'] ?? '';
    if (bDate == null || !GlowCatalog.isFutureSlot(bDate, bTime)) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Selected time slot has already passed. Please select a future time slot.')),
      );
      return;
    }

    final res = await _api.createBooking(
      itemType: itemType,
      itemId: itemId,
      bookingDate: payload['bookingDate'] ?? '',
      preferredTime: payload['preferredTime'] ?? '',
      bookingType: payload['bookingType'] ?? 'ONLINE',
      address: payload['address'],
      notes: payload['notes'],
    );
    if (!mounted) return;
    if (res['success'] == true) {
      final paymentRequired = res['paymentRequired'] == true;
      final bookingId = res['bookingId'] is int ? res['bookingId'] as int : int.tryParse('${res['bookingId']}');
      if (paymentRequired && bookingId != null) {
        await _startPayment(bookingId: bookingId, title: title);
      } else if (bookingId != null) {
        await Navigator.of(context).push(
          MaterialPageRoute(builder: (_) => GlowBookingConfirmationScreen(bookingId: bookingId)),
        );
      } else {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(res['message']?.toString() ?? 'Booking created')),
        );
      }
    } else {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(res['error']?.toString() ?? 'Booking failed')),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    final s = _salon;
    final image = _mediaUrl(s?['profileImageUrl']?.toString());
    return Scaffold(
      backgroundColor: const Color(0xFFF8FAFC),
      appBar: FdfAppBar(
        backgroundColor: Colors.white,
        foregroundColor: GlowSpaceSalonDetailScreen.navy,
        title: Text(s?['name']?.toString() ?? 'Salon'),
        actions: [
          IconButton(
            icon: Icon(_favorite ? Icons.favorite : Icons.favorite_border, color: GlowSpaceSalonDetailScreen.primary),
            onPressed: () async {
              final res = await _api.toggleFavorite(widget.salonId);
              if (!mounted) return;
              if (res['success'] == true) {
                setState(() => _favorite = res['favorite'] == true);
              }
            },
          ),
        ],
      ),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : _error != null
              ? Center(child: Text(_error!, style: const TextStyle(color: Colors.red)))
              : RefreshIndicator(
                  onRefresh: _load,
                  child: ListView(
                    padding: const EdgeInsets.fromLTRB(12, 10, 12, 20),
                    children: [
                      ClipRRect(
                        borderRadius: BorderRadius.circular(12),
                        child: image.isEmpty
                            ? Container(height: 180, color: const Color(0xFFFFE4E6), child: const Icon(Icons.spa_outlined, size: 44))
                            : Image.network(image, height: 180, fit: BoxFit.cover),
                      ),
                      const SizedBox(height: 12),
                      Text(s?['name']?.toString() ?? '', style: const TextStyle(fontSize: 20, fontWeight: FontWeight.w800)),
                      Text('${s?['city'] ?? ''} ${s?['state'] ?? ''}', style: const TextStyle(color: GlowSpaceSalonDetailScreen.textGray)),
                      const SizedBox(height: 8),
                      Wrap(
                        spacing: 8,
                        runSpacing: 6,
                        children: [
                          if (s?['rating'] != null) Chip(label: Text('★ ${s?['rating']}')),
                          if (s?['startingFee'] != null) Chip(label: Text('From ₹${s?['startingFee']}')),
                          if (_nextSlotLabel != null) Chip(label: Text(_nextSlotLabel!)),
                          if (s?['doorService'] == true) const Chip(label: Text('Door service')),
                          if (s?['femaleStaff'] == true) const Chip(label: Text('Female staff')),
                        ],
                      ),
                      if (_photos.isNotEmpty) ...[
                        const SizedBox(height: 10),
                        SizedBox(
                          height: 90,
                          child: ListView(
                            scrollDirection: Axis.horizontal,
                            children: _photos.map((p) {
                              final url = _mediaUrl(p);
                              return Padding(
                                padding: const EdgeInsets.only(right: 8),
                                child: ClipRRect(
                                  borderRadius: BorderRadius.circular(8),
                                  child: url.isEmpty
                                      ? Container(width: 90, color: const Color(0xFFFFE4E6))
                                      : Image.network(url, width: 90, height: 90, fit: BoxFit.cover),
                                ),
                              );
                            }).toList(),
                          ),
                        ),
                      ],
                      const SizedBox(height: 12),
                      if (s?['bio'] != null && '${s!['bio']}'.isNotEmpty) Text('${s['bio']}'),
                      if (_cancelPolicy != null) ...[
                        const SizedBox(height: 8),
                        Text(_cancelPolicy!, style: const TextStyle(fontSize: 12, color: GlowSpaceSalonDetailScreen.textGray)),
                      ],
                      const SizedBox(height: 16),
                      const Text('Services by category', style: TextStyle(fontWeight: FontWeight.w700)),
                      const SizedBox(height: 8),
                      if (_services.isEmpty)
                        const Text('No services listed', style: TextStyle(color: GlowSpaceSalonDetailScreen.textGray))
                      else
                        ..._groupedServiceSections(),
                      const SizedBox(height: 14),
                      const Text('Treatments', style: TextStyle(fontWeight: FontWeight.w700)),
                      const SizedBox(height: 8),
                      if (_treatments.isEmpty)
                        const Text('No treatments listed', style: TextStyle(color: GlowSpaceSalonDetailScreen.textGray))
                      else
                        ..._treatments.map((x) => _bookableRow(
                              title: x['serviceName']?.toString() ?? 'Treatment',
                              subtitle: '${x['category'] ?? ''} · ₹${x['price'] ?? 0}',
                              onTap: () => _book(
                                itemType: 'TREATMENT',
                                itemId: (x['id'] is int) ? x['id'] as int : int.parse('${x['id']}'),
                                title: x['serviceName']?.toString() ?? 'Treatment',
                                serviceDetails: x,
                              ),
                            )),
                      const SizedBox(height: 14),
                      const Text('Offers', style: TextStyle(fontWeight: FontWeight.w700)),
                      const SizedBox(height: 8),
                      if (_offers.isEmpty)
                        const Text('No active offers', style: TextStyle(color: GlowSpaceSalonDetailScreen.textGray))
                      else
                        ..._offers.map((x) => _bookableRow(
                              title: x['title']?.toString() ?? 'Offer',
                              subtitle: '${x['discountPercent'] ?? 0}% off · ₹${x['discountedPrice'] ?? x['offerPrice'] ?? 0}',
                              onTap: () => _book(
                                itemType: 'OFFER',
                                itemId: (x['id'] is int) ? x['id'] as int : int.parse('${x['id']}'),
                                title: x['title']?.toString() ?? 'Offer',
                                serviceDetails: x,
                              ),
                            )),
                      const SizedBox(height: 16),
                      Row(
                        children: [
                          const Expanded(child: Text('Reviews', style: TextStyle(fontWeight: FontWeight.w700))),
                          if (_canReview)
                            TextButton(onPressed: _writeReview, child: const Text('Write review')),
                        ],
                      ),
                      if (_reviews.isEmpty)
                        const Text('No reviews yet', style: TextStyle(color: GlowSpaceSalonDetailScreen.textGray))
                      else
                        ..._reviews.take(8).map((r) => ListTile(
                              contentPadding: EdgeInsets.zero,
                              leading: const Icon(Icons.star, color: Color(0xFFF59E0B)),
                              title: Text('${r['userName'] ?? 'Member'} · ${r['rating'] ?? ''}★'),
                              subtitle: Text(r['comment']?.toString() ?? ''),
                            )),
                    ],
                  ),
                ),
    );
  }

  Widget _bookableRow({
    required String title,
    required String subtitle,
    required VoidCallback onTap,
  }) {
    return Container(
      margin: const EdgeInsets.only(bottom: 8),
      padding: const EdgeInsets.all(10),
      decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(10)),
      child: Row(
        children: [
          Expanded(
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text(title, style: const TextStyle(fontWeight: FontWeight.w700)),
              Text(subtitle, style: const TextStyle(color: GlowSpaceSalonDetailScreen.textGray)),
            ]),
          ),
          FilledButton(
            onPressed: onTap,
            style: FilledButton.styleFrom(backgroundColor: GlowSpaceSalonDetailScreen.primary),
            child: const Text('Book'),
          ),
        ],
      ),
    );
  }

  List<Widget> _groupedServiceSections() {
    final grouped = <String, List<Map<String, dynamic>>>{};
    for (final x in _services) {
      final key = GlowCatalog.labelFor(x['category']?.toString());
      grouped.putIfAbsent(key, () => []).add(x);
    }
    final out = <Widget>[];
    for (final entry in grouped.entries) {
      out.add(Padding(
        padding: const EdgeInsets.only(top: 6, bottom: 6),
        child: Row(
          children: [
            Icon(GlowCatalog.iconFor(entry.value.first['category']?.toString()), size: 18, color: GlowSpaceSalonDetailScreen.primary),
            const SizedBox(width: 6),
            Text(entry.key, style: const TextStyle(fontWeight: FontWeight.w800)),
          ],
        ),
      ));
      for (final x in entry.value) {
        out.add(_bookableRow(
          title: x['name']?.toString() ?? 'Service',
          subtitle: '₹${x['price'] ?? 0} · ${x['durationMinutes'] ?? 0} min',
          onTap: () => _book(
            itemType: 'SERVICE',
            itemId: (x['id'] is int) ? x['id'] as int : int.parse('${x['id']}'),
            title: x['name']?.toString() ?? 'Service',
            serviceDetails: x,
          ),
        ));
      }
    }
    return out;
  }
}
