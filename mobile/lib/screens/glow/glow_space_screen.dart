import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:razorpay_flutter/razorpay_flutter.dart';
import '../../widgets/fdf_app_bar.dart';

import '../../config/glow_catalog.dart';
import '../../services/auth_state.dart';
import '../../services/glow_space_service.dart';
import '../../widgets/detail_listing_card.dart';
import '../landing/landing_notifications_screen.dart';
import 'glow_booking_confirmation_screen.dart';
import 'glow_space_salon_detail_screen.dart';

class GlowSpaceScreen extends StatefulWidget {
  const GlowSpaceScreen({super.key});

  static const Color primary = Color(0xFFF43F5E);
  static const Color navy = Color(0xFF1E1B4B);
  static const Color textGray = Color(0xFF64748B);

  @override
  State<GlowSpaceScreen> createState() => _GlowSpaceScreenState();
}

class _GlowSpaceScreenState extends State<GlowSpaceScreen>
    with SingleTickerProviderStateMixin {
  late final GlowSpaceService _api;
  late final TabController _tabs;
  late final Razorpay _razorpay;
  bool _loading = true;
  bool _loadingBookings = false;
  String? _error;
  List<Map<String, dynamic>> _salons = [];
  List<Map<String, dynamic>> _liveServices = [];
  List<Map<String, dynamic>> _offers = [];
  List<Map<String, dynamic>> _bookings = [];
  String _section = 'SERVICES';
  String? _selectedCategory;
  int? _pendingPayBookingId;
  final _cityFilter = TextEditingController();
  final _searchFilter = TextEditingController();
  bool _availableToday = false;
  bool _doorOnly = false;
  String _sort = 'rating';
  String _bookingFilter = 'ALL';
  List<Map<String, dynamic>> _favorites = [];
  final Set<int> _favoriteIds = {};

  @override
  void initState() {
    super.initState();
    final api = context.read<AuthState>().api;
    _api = GlowSpaceService(api);
    _razorpay = Razorpay();
    _razorpay.on(Razorpay.EVENT_PAYMENT_SUCCESS, _onPaymentSuccess);
    _razorpay.on(Razorpay.EVENT_PAYMENT_ERROR, _onPaymentError);
    _tabs = TabController(length: 3, vsync: this);
    _tabs.addListener(() {
      if (_tabs.indexIsChanging) return;
      if (_tabs.index == 1) _loadFavorites();
      if (_tabs.index == 2) _loadBookings();
    });
    _loadExplore();
  }

  @override
  void dispose() {
    _razorpay.clear();
    _cityFilter.dispose();
    _searchFilter.dispose();
    _tabs.dispose();
    super.dispose();
  }

  String _mediaUrl(String? path) {
    if (path == null || path.isEmpty) return '';
    if (path.startsWith('http')) return path;
    final base = context.read<AuthState>().api.baseUrl;
    return path.startsWith('/') ? '$base$path' : '$base/$path';
  }

  Future<void> _loadExplore() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final salonsRes = await _api.salons(
        city: _cityFilter.text.trim().isEmpty ? null : _cityFilter.text.trim(),
        search: _searchFilter.text.trim().isEmpty ? null : _searchFilter.text.trim(),
        category: _selectedCategory,
        availableToday: _availableToday ? true : null,
        doorService: _doorOnly ? true : null,
        sort: _sort,
      );
      final servicesRes = await _api.services();
      final offersRes = await _api.offers();
      if (!mounted) return;
      if (salonsRes['success'] == true) {
        _salons = _toList(salonsRes['salons']);
        _liveServices = _toList(servicesRes['services']);
        _offers = _toList(offersRes['offers']);
        _loadFavorites();
      } else {
        _error = salonsRes['error']?.toString() ?? 'Could not load Glow Space';
      }
    } catch (e) {
      _error = '$e';
    }
    if (mounted) setState(() => _loading = false);
  }

  Future<void> _loadBookings() async {
    setState(() => _loadingBookings = true);
    try {
      final res = await _api.myBookings();
      if (!mounted) return;
      if (res['success'] == true) {
        _bookings = _toList(res['bookings']);
      }
    } catch (_) {}
    if (mounted) setState(() => _loadingBookings = false);
  }

  Future<void> _loadFavorites() async {
    try {
      final res = await _api.favorites();
      if (!mounted) return;
      if (res['success'] == true) {
        final saved = _toList(res['salons']);
        setState(() {
          _favorites = saved;
          _favoriteIds
            ..clear()
            ..addAll(saved.map((s) {
              final id = s['id'];
              return id is int ? id : int.tryParse('$id');
            }).whereType<int>());
        });
      }
    } catch (_) {}
  }

  List<Map<String, dynamic>> _toList(dynamic raw) =>
      raw is List ? raw.whereType<Map>().map((e) => Map<String, dynamic>.from(e)).toList() : <Map<String, dynamic>>[];

  List<Map<String, dynamic>> get _filteredLiveServices {
    if (_selectedCategory == null) return _liveServices;
    return _liveServices.where((s) {
      final code = s['category']?.toString().toUpperCase();
      final mapped = GlowCatalog.byCode(code);
      return mapped?.code == _selectedCategory;
    }).toList();
  }

  Widget _detailRow(String label, String value, IconData icon) {
    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Icon(icon, size: 16, color: GlowSpaceScreen.primary),
        const SizedBox(width: 8),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(label, style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 12, color: GlowSpaceScreen.navy)),
              const SizedBox(height: 2),
              Text(value, style: const TextStyle(fontSize: 13, color: GlowSpaceScreen.textGray, height: 1.35)),
            ],
          ),
        ),
      ],
    );
  }

  Future<void> _bookItem({
    required String itemType,
    required int itemId,
    required String title,
    int? salonId,
    Map<String, dynamic>? serviceDetails,
  }) async {
    DateTime date = DateTime.now();
    List<String> rawSlots = GlowCatalog.defaultSlots();
    List<String> slots = GlowCatalog.filterAvailableSlots(date, rawSlots);
    String time = slots.isNotEmpty ? slots.first : '';
    final addressCtrl = TextEditingController();
    final notesCtrl = TextEditingController();
    String bookingType = 'ONLINE';
    int step = 1; // 1 = View Service Details, 2 = Booking Schedule

    final details = serviceDetails ??
        _liveServices.firstWhere(
          (s) => '${s['id']}' == '$itemId',
          orElse: () => <String, dynamic>{'name': title},
        );

    final sName = details['name']?.toString() ??
        details['title']?.toString() ??
        details['serviceName']?.toString() ??
        title;
    final sCat = details['category']?.toString() ?? '';
    final sCatLabel = details['categoryLabel']?.toString() ?? GlowCatalog.labelFor(sCat);
    final sSalon = details['salonName']?.toString() ?? '';
    final sPrice = details['price'] ?? details['discountedPrice'] ?? details['offerPrice'];
    final sDuration = details['durationMinutes'] ?? details['duration'];
    final sIngredients = details['ingredients']?.toString() ?? '';
    final sAllergens = details['allergenInfo']?.toString() ?? '';
    final sDesc = details['description']?.toString() ?? '';

    final ok = await showModalBottomSheet<bool>(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.white,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
      ),
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setLocal) {
          final isToday = GlowCatalog.isSameDay(date, DateTime.now());
          final canConfirm = slots.isNotEmpty && time.isNotEmpty && GlowCatalog.isFutureSlot(date, time);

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
                              color: GlowSpaceScreen.primary.withValues(alpha: 0.12),
                              borderRadius: BorderRadius.circular(999),
                            ),
                            child: Row(
                              mainAxisSize: MainAxisSize.min,
                              children: [
                                Icon(GlowCatalog.iconFor(sCat), size: 14, color: GlowSpaceScreen.primary),
                                const SizedBox(width: 4),
                                Text(sCatLabel, style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w800, color: GlowSpaceScreen.primary)),
                              ],
                            ),
                          ),
                          const Spacer(),
                          IconButton(
                            icon: const Icon(Icons.close),
                            onPressed: () => Navigator.of(ctx).pop(false),
                          ),
                        ],
                      ),
                      const SizedBox(height: 10),
                      Text(
                        sName,
                        style: const TextStyle(fontSize: 20, fontWeight: FontWeight.w900, color: GlowSpaceScreen.navy),
                      ),
                      if (sSalon.isNotEmpty) ...[
                        const SizedBox(height: 4),
                        Row(
                          children: [
                            const Icon(Icons.storefront_outlined, size: 15, color: GlowSpaceScreen.textGray),
                            const SizedBox(width: 6),
                            Expanded(
                              child: Text(sSalon, style: const TextStyle(fontSize: 13, color: GlowSpaceScreen.textGray, fontWeight: FontWeight.w600)),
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
                                Text('Verified Partner', style: TextStyle(fontWeight: FontWeight.w700, color: Color(0xFF1D4ED8), fontSize: 13)),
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
                            const Text('Service Information', style: TextStyle(fontWeight: FontWeight.w800, fontSize: 14, color: GlowSpaceScreen.navy)),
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
                            backgroundColor: GlowSpaceScreen.primary,
                            padding: const EdgeInsets.symmetric(vertical: 14),
                            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                          ),
                        ),
                      ),
                    ] else ...[
                      // Step 2: Booking Schedule & Confirm
                      Row(
                        children: [
                          TextButton.icon(
                            onPressed: () => setLocal(() => step = 1),
                            icon: const Icon(Icons.arrow_back, size: 16),
                            label: const Text('View Service Details'),
                            style: TextButton.styleFrom(foregroundColor: GlowSpaceScreen.primary),
                          ),
                          const Spacer(),
                          IconButton(
                            icon: const Icon(Icons.close),
                            onPressed: () => Navigator.of(ctx).pop(false),
                          ),
                        ],
                      ),
                      const SizedBox(height: 4),
                      Container(
                        padding: const EdgeInsets.all(12),
                        decoration: BoxDecoration(
                          color: GlowSpaceScreen.primary.withValues(alpha: 0.08),
                          borderRadius: BorderRadius.circular(12),
                        ),
                        child: Row(
                          children: [
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(sName, style: const TextStyle(fontWeight: FontWeight.w800, color: GlowSpaceScreen.navy)),
                                  if (sSalon.isNotEmpty)
                                    Text(sSalon, style: const TextStyle(fontSize: 12, color: GlowSpaceScreen.textGray)),
                                ],
                              ),
                            ),
                            if (sPrice != null)
                              Text('₹$sPrice', style: const TextStyle(fontWeight: FontWeight.w800, color: GlowSpaceScreen.primary, fontSize: 16)),
                          ],
                        ),
                      ),
                      const SizedBox(height: 12),
                      ListTile(
                        contentPadding: EdgeInsets.zero,
                        title: const Text('Select Date', style: TextStyle(fontWeight: FontWeight.w700)),
                        subtitle: Text('${date.year}-${date.month.toString().padLeft(2, '0')}-${date.day.toString().padLeft(2, '0')}'),
                        trailing: const Icon(Icons.calendar_today, color: GlowSpaceScreen.primary),
                        onTap: () async {
                          final picked = await showDatePicker(
                            context: ctx,
                            initialDate: date,
                            firstDate: DateTime.now(),
                            lastDate: DateTime.now().add(const Duration(days: 60)),
                          );
                          if (picked == null) return;
                          List<String> fetched = GlowCatalog.defaultSlots();
                          if (salonId != null) {
                            final key = '${picked.year}-${picked.month.toString().padLeft(2, '0')}-${picked.day.toString().padLeft(2, '0')}';
                            final slotRes = await _api.salonSlots(salonId, date: key);
                            if (slotRes['slots'] is List && (slotRes['slots'] as List).isNotEmpty) {
                              fetched = (slotRes['slots'] as List).map((e) => e.toString()).toList();
                            }
                          }
                          final filtered = GlowCatalog.filterAvailableSlots(picked, fetched);
                          setLocal(() {
                            date = picked;
                            slots = filtered;
                            time = slots.isNotEmpty ? slots.first : '';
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
                          initialValue: slots.contains(time) ? time : slots.first,
                          items: slots.map((t) => DropdownMenuItem(value: t, child: Text(GlowCatalog.formatTimeLabel(t)))).toList(),
                          onChanged: (v) => setLocal(() => time = v ?? time),
                          decoration: const InputDecoration(labelText: 'Available Time Slot', border: OutlineInputBorder()),
                        ),
                      ],
                      const SizedBox(height: 10),
                      DropdownButtonFormField<String>(
                        initialValue: bookingType,
                        items: const [
                          DropdownMenuItem(value: 'ONLINE', child: Text('At salon (In-person)')),
                          DropdownMenuItem(value: 'DOOR', child: Text('Doorstep service')),
                        ],
                        onChanged: (v) => setLocal(() => bookingType = v ?? 'ONLINE'),
                        decoration: const InputDecoration(labelText: 'Booking Type', border: OutlineInputBorder()),
                      ),
                      if (bookingType == 'DOOR') ...[
                        const SizedBox(height: 10),
                        TextField(controller: addressCtrl, maxLines: 2, decoration: const InputDecoration(labelText: 'Doorstep Address', border: OutlineInputBorder())),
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
                                  if (!GlowCatalog.isFutureSlot(date, time)) {
                                    ScaffoldMessenger.of(context).showSnackBar(
                                      const SnackBar(content: Text('Selected time slot has already passed. Please select a future time slot.')),
                                    );
                                    return;
                                  }
                                  Navigator.of(ctx).pop(true);
                                },
                          style: FilledButton.styleFrom(
                            backgroundColor: GlowSpaceScreen.primary,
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
      ),
    );

    if (ok != true) return;
    if (!GlowCatalog.isFutureSlot(date, time)) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Selected time slot has already passed. Please select a future time slot.')),
      );
      return;
    }
    final res = await _api.createBooking(
      itemType: itemType,
      itemId: itemId,
      bookingDate: '${date.year}-${date.month.toString().padLeft(2, '0')}-${date.day.toString().padLeft(2, '0')}',
      preferredTime: time,
      bookingType: bookingType,
      address: addressCtrl.text.trim(),
      notes: notesCtrl.text.trim(),
    );
    if (!mounted) return;
    if (res['success'] == true) {
      final paymentRequired = res['paymentRequired'] == true;
      final bookingId = res['bookingId'] is int ? res['bookingId'] as int : int.tryParse('${res['bookingId']}');
      if (paymentRequired && bookingId != null) {
        await _startPayment(bookingId: bookingId);
      } else if (bookingId != null) {
        await _openConfirmation(bookingId);
      } else {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(res['message']?.toString() ?? 'Booking created')),
        );
      }
      _tabs.animateTo(2);
      await _loadBookings();
    } else {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(res['error']?.toString() ?? 'Booking failed')),
      );
    }
  }

  Future<void> _openConfirmation(int bookingId) async {
    if (!mounted) return;
    await Navigator.of(context).push(
      MaterialPageRoute(builder: (_) => GlowBookingConfirmationScreen(bookingId: bookingId)),
    );
    await _loadBookings();
  }

  Future<void> _startPayment({required int bookingId}) async {
    _pendingPayBookingId = bookingId;
    final orderRes = await _api.createPaymentOrder(bookingId);
    if (!mounted) return;
    if (orderRes['orderId'] == null) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(orderRes['error']?.toString() ?? 'Payment gateway unavailable')),
      );
      return;
    }
    _razorpay.open({
      'key': orderRes['key'],
      'amount': orderRes['amount'],
      'order_id': orderRes['orderId'],
      'name': 'Fight D Fear',
      'description': 'Glow Space Booking',
    });
  }

  Future<void> _onPaymentSuccess(PaymentSuccessResponse response) async {
    try {
      final verify = await _api.verifyPayment({
        'razorpay_order_id': response.orderId,
        'razorpay_payment_id': response.paymentId,
        'razorpay_signature': response.signature,
        'type': 'GLOW_BOOKING',
        'bookingId': _pendingPayBookingId,
      });
      if (!mounted) return;
      if (verify['error'] != null) {
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(verify['error'].toString())));
      } else {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Payment successful — booking confirmed')),
        );
        if (_pendingPayBookingId != null) {
          await _openConfirmation(_pendingPayBookingId!);
        } else {
          await _loadBookings();
        }
      }
    } catch (e) {
      if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text('$e')));
    }
  }

  void _onPaymentError(PaymentFailureResponse response) {
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(content: Text(response.message ?? 'Payment failed')),
    );
  }

  Future<void> _rescheduleBooking(Map<String, dynamic> b) async {
    final id = b['id'] is int ? b['id'] as int : int.tryParse('${b['id']}');
    final salonId = b['salon'] is Map ? (b['salon'] as Map)['id'] : null;
    if (id == null || salonId == null) return;
    final sid = salonId is int ? salonId : int.tryParse('$salonId');
    if (sid == null) return;

    DateTime date = DateTime.tryParse(b['bookingDate']?.toString() ?? '') ?? DateTime.now().add(const Duration(days: 1));
    final durationMinutes = b['durationMinutes'] is int
        ? b['durationMinutes'] as int
        : int.tryParse('${b['durationMinutes'] ?? (b['item'] is Map ? (b['item'] as Map)['durationMinutes'] : '')}');
    List<String> slots = const [];
    String time = b['preferredTime']?.toString() ?? '';
    final initialKey =
        '${date.year.toString().padLeft(4, '0')}-${date.month.toString().padLeft(2, '0')}-${date.day.toString().padLeft(2, '0')}';
    final initialSlots = await _api.salonSlots(sid, date: initialKey, durationMinutes: durationMinutes);
    slots = GlowCatalog.filterAvailableSlots(date, GlowCatalog.startsFromSlotResponse(initialSlots));
    if (slots.isNotEmpty && !slots.contains(time)) time = slots.first;

    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setLocal) {
          final isToday = GlowCatalog.isSameDay(date, DateTime.now());
          final canConfirm = slots.isNotEmpty && time.isNotEmpty && GlowCatalog.isFutureSlot(date, time);
          return AlertDialog(
            title: const Text('Reschedule booking'),
            content: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                ListTile(
                  title: const Text('New date'),
                  subtitle: Text('${date.year}-${date.month.toString().padLeft(2, '0')}-${date.day.toString().padLeft(2, '0')}'),
                  onTap: () async {
                    final picked = await showDatePicker(
                      context: ctx,
                      initialDate: date,
                      firstDate: DateTime.now(),
                      lastDate: DateTime.now().add(const Duration(days: 60)),
                    );
                    if (picked == null) return;
                    final key = '${picked.year}-${picked.month.toString().padLeft(2, '0')}-${picked.day.toString().padLeft(2, '0')}';
                    final slotRes = await _api.salonSlots(sid, date: key, durationMinutes: durationMinutes);
                    final fetched = GlowCatalog.startsFromSlotResponse(slotRes);
                    final filtered = GlowCatalog.filterAvailableSlots(picked, fetched);
                    setLocal(() {
                      date = picked;
                      slots = filtered;
                      time = slots.isNotEmpty ? slots.first : '';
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
                else
                  DropdownButtonFormField<String>(
                    value: slots.contains(time) ? time : slots.first,
                    items: slots.map((t) => DropdownMenuItem(value: t, child: Text(GlowCatalog.formatTimeLabel(t)))).toList(),
                    onChanged: (v) => setLocal(() => time = v ?? time),
                    decoration: const InputDecoration(labelText: 'Time'),
                  ),
              ],
            ),
            actions: [
              TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Cancel')),
              FilledButton(
                onPressed: !canConfirm
                    ? null
                    : () {
                        if (!GlowCatalog.isFutureSlot(date, time)) {
                          ScaffoldMessenger.of(context).showSnackBar(
                            const SnackBar(content: Text('Selected time slot has already passed. Please select a future time slot.')),
                          );
                          return;
                        }
                        Navigator.pop(ctx, true);
                      },
                child: const Text('Confirm'),
              ),
            ],
          );
        },
      ),
    );
    if (ok != true) return;
    if (!GlowCatalog.isFutureSlot(date, time)) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Selected time slot has already passed. Please select a future time slot.')),
      );
      return;
    }
    final res = await _api.rescheduleBooking(
      id,
      bookingDate: '${date.year}-${date.month.toString().padLeft(2, '0')}-${date.day.toString().padLeft(2, '0')}',
      preferredTime: time,
    );
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(content: Text(res['success'] == true ? 'Booking rescheduled' : (res['error']?.toString() ?? 'Failed'))),
    );
    if (res['success'] == true) _loadBookings();
  }

  Future<void> _reviewSalon(int salonId) async {
    int rating = 5;
    final comment = TextEditingController();
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setLocal) => AlertDialog(
          title: const Text('Rate & Review'),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              DropdownButtonFormField<int>(
                initialValue: rating,
                items: const [1, 2, 3, 4, 5].map((e) => DropdownMenuItem(value: e, child: Text('$e ★'))).toList(),
                onChanged: (v) => setLocal(() => rating = v ?? 5),
                decoration: const InputDecoration(labelText: 'Rating'),
              ),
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
    final res = await _api.addReview(salonId, rating: rating, comment: comment.text.trim());
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(content: Text(res['success'] == true ? 'Review saved' : (res['error']?.toString() ?? 'Failed'))),
    );
    if (res['success'] == true) _loadBookings();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFFF8FAFC),
      appBar: FdfAppBar(
        backgroundColor: Colors.white,
        foregroundColor: GlowSpaceScreen.navy,
        title: const Text('Glow Space', style: TextStyle(fontWeight: FontWeight.w700)),
        actions: [
          IconButton(
            tooltip: 'Notifications',
            onPressed: () {
              Navigator.of(context).push(MaterialPageRoute(
                builder: (_) => const LandingNotificationsScreen(),
              ));
            },
            icon: const Icon(Icons.notifications_outlined),
          ),
        ],
        bottom: TabBar(
          controller: _tabs,
          labelColor: GlowSpaceScreen.primary,
          unselectedLabelColor: GlowSpaceScreen.textGray,
          indicatorColor: GlowSpaceScreen.primary,
          tabs: const [
            Tab(text: 'Explore'),
            Tab(text: 'Favourites'),
            Tab(text: 'My Bookings'),
          ],
        ),
      ),
      body: TabBarView(
        controller: _tabs,
        children: [
          _buildExplore(),
          _buildFavorites(),
          _buildBookings(),
        ],
      ),
    );
  }

  Widget _buildExplore() {
    if (_loading) return const Center(child: CircularProgressIndicator());
    if (_error != null) {
      return Center(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Text(_error!, style: const TextStyle(color: Colors.red)),
            TextButton(onPressed: _loadExplore, child: const Text('Retry')),
          ],
        ),
      );
    }

    return Column(
      children: [
        const SizedBox(height: 10),
        CategoryPillBar(
          options: const [
            (value: 'SERVICES', label: 'Services', icon: Icons.spa_outlined),
            (value: 'CATEGORIES', label: 'Categories', icon: Icons.grid_view_rounded),
            (value: 'SALONS', label: 'Salons', icon: Icons.storefront_outlined),
            (value: 'OFFERS', label: 'Offers', icon: Icons.local_offer_outlined),
          ],
          selected: _section,
          onSelected: (v) => setState(() {
            _section = v;
            if (v == 'CATEGORIES') _selectedCategory = null;
          }),
        ),
        if (_section == 'SALONS') _salonFilters(),
        if (_section == 'SERVICES' || _selectedCategory != null) _categoryFilterChips(),
        Expanded(
          child: RefreshIndicator(
            onRefresh: _loadExplore,
            color: GlowSpaceScreen.primary,
            child: ListView(
              padding: const EdgeInsets.fromLTRB(16, 8, 16, 24),
              children: switch (_section) {
                'CATEGORIES' => [_categoriesGrid()],
                'SERVICES' => _serviceTiles(),
                'SALONS' => _salons.map(_salonTile).toList(),
                _ => _offers.map(_offerTile).toList(),
              },
            ),
          ),
        ),
      ],
    );
  }

  Widget _salonFilters() {
    return Padding(
      padding: const EdgeInsets.fromLTRB(12, 0, 12, 8),
      child: Column(
        children: [
          TextField(
            controller: _searchFilter,
            decoration: InputDecoration(
              hintText: 'Search salons or services',
              prefixIcon: const Icon(Icons.search, size: 18),
              suffixIcon: IconButton(icon: const Icon(Icons.search), onPressed: _loadExplore),
              isDense: true,
              border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
            ),
            onSubmitted: (_) => _loadExplore(),
          ),
          const SizedBox(height: 6),
          TextField(
            controller: _cityFilter,
            decoration: InputDecoration(
              hintText: 'City',
              prefixIcon: const Icon(Icons.search, size: 18),
              suffixIcon: IconButton(icon: const Icon(Icons.tune), onPressed: _loadExplore),
              isDense: true,
              border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
            ),
            onSubmitted: (_) => _loadExplore(),
          ),
          const SizedBox(height: 6),
          Wrap(
            spacing: 6,
            children: [
              FilterChip(
                label: const Text('Available today'),
                selected: _availableToday,
                onSelected: (v) {
                  setState(() => _availableToday = v);
                  _loadExplore();
                },
              ),
              FilterChip(
                label: const Text('Door service'),
                selected: _doorOnly,
                onSelected: (v) {
                  setState(() => _doorOnly = v);
                  _loadExplore();
                },
              ),
              ChoiceChip(
                label: const Text('Top rated'),
                selected: _sort == 'rating',
                onSelected: (_) {
                  setState(() => _sort = 'rating');
                  _loadExplore();
                },
              ),
              ChoiceChip(
                label: const Text('Fee'),
                selected: _sort == 'fee',
                onSelected: (_) {
                  setState(() => _sort = 'fee');
                  _loadExplore();
                },
              ),
              ChoiceChip(
                label: const Text('Nearest'),
                selected: _sort == 'nearest',
                onSelected: (_) {
                  setState(() => _sort = 'nearest');
                  _loadExplore();
                },
              ),
            ],
          ),
        ],
      ),
    );
  }

  Widget _buildFavorites() {
    if (_favorites.isEmpty) {
      return RefreshIndicator(
        onRefresh: _loadFavorites,
        child: ListView(
          children: const [
            SizedBox(height: 140),
            Center(child: Text('No favourites yet — tap the heart on a salon')),
          ],
        ),
      );
    }
    return RefreshIndicator(
      onRefresh: _loadFavorites,
      child: ListView(
        padding: const EdgeInsets.fromLTRB(16, 8, 16, 24),
        children: _favorites.map(_salonTile).toList(),
      ),
    );
  }

  Widget _categoryFilterChips() {
    return SizedBox(
      height: 44,
      child: ListView(
        scrollDirection: Axis.horizontal,
        padding: const EdgeInsets.symmetric(horizontal: 12),
        children: [
          Padding(
            padding: const EdgeInsets.only(right: 6),
            child: ChoiceChip(
              label: const Text('All'),
              selected: _selectedCategory == null,
              onSelected: (_) => setState(() => _selectedCategory = null),
              selectedColor: GlowSpaceScreen.primary.withValues(alpha: 0.15),
            ),
          ),
          ...GlowCatalog.categories.map((c) => Padding(
                padding: const EdgeInsets.only(right: 6),
                child: ChoiceChip(
                  avatar: Icon(c.icon, size: 16),
                  label: Text(c.label),
                  selected: _selectedCategory == c.code,
                  onSelected: (_) => setState(() {
                    _selectedCategory = c.code;
                    _section = 'SERVICES';
                  }),
                  selectedColor: GlowSpaceScreen.primary.withValues(alpha: 0.15),
                ),
              )),
        ],
      ),
    );
  }

  Widget _categoriesGrid() {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const Text(
          'What Glow Space provides',
          style: TextStyle(fontSize: 18, fontWeight: FontWeight.w800, color: GlowSpaceScreen.navy),
        ),
        const SizedBox(height: 4),
        const Text(
          'Browse hair, skin, spa, bridal and more — then book from verified salons.',
          style: TextStyle(color: GlowSpaceScreen.textGray, height: 1.35),
        ),
        const SizedBox(height: 14),
        ...GlowCatalog.categories.map((cat) {
          final liveCount = _liveServices.where((s) {
            final mapped = GlowCatalog.byCode(s['category']?.toString());
            return mapped?.code == cat.code;
          }).length;
          return Card(
            margin: const EdgeInsets.only(bottom: 10),
            elevation: 0,
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(14),
              side: BorderSide(color: Colors.grey.shade200),
            ),
            child: InkWell(
              borderRadius: BorderRadius.circular(14),
              onTap: () => setState(() {
                _selectedCategory = cat.code;
                _section = 'SERVICES';
              }),
              child: Padding(
                padding: const EdgeInsets.all(14),
                child: Row(
                  children: [
                    CircleAvatar(
                      backgroundColor: GlowSpaceScreen.primary.withValues(alpha: 0.12),
                      child: Icon(cat.icon, color: GlowSpaceScreen.primary),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(cat.label, style: const TextStyle(fontWeight: FontWeight.w800)),
                          const SizedBox(height: 2),
                          Text(cat.description, style: const TextStyle(color: GlowSpaceScreen.textGray, fontSize: 12)),
                          const SizedBox(height: 6),
                          Text(
                            '${cat.services.length} catalogue services · $liveCount bookable now',
                            style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w600, color: GlowSpaceScreen.primary),
                          ),
                        ],
                      ),
                    ),
                    const Icon(Icons.chevron_right, color: GlowSpaceScreen.textGray),
                  ],
                ),
              ),
            ),
          );
        }),
      ],
    );
  }

  List<Widget> _serviceTiles() {
    final cat = GlowCatalog.byCode(_selectedCategory);
    final live = _filteredLiveServices;
    final widgets = <Widget>[];

    if (cat != null) {
      widgets.add(Text(cat.label, style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w800, color: GlowSpaceScreen.navy)));
      widgets.add(const SizedBox(height: 4));
      widgets.add(Text(cat.description, style: const TextStyle(color: GlowSpaceScreen.textGray)));
      widgets.add(const SizedBox(height: 12));
    }

    if (live.isNotEmpty) {
      widgets.add(const Text('Bookable now', style: TextStyle(fontWeight: FontWeight.w700)));
      widgets.add(const SizedBox(height: 8));
      for (final s in live) {
        widgets.add(_liveServiceTile(s));
      }
      widgets.add(const SizedBox(height: 16));
    }

    if (cat != null) {
      widgets.add(const Text('Full service menu', style: TextStyle(fontWeight: FontWeight.w700)));
      widgets.add(const SizedBox(height: 8));
      for (final name in cat.services) {
        final match = live.where((s) => (s['name']?.toString() ?? '').toLowerCase() == name.toLowerCase()).toList();
        widgets.add(Card(
          margin: const EdgeInsets.only(bottom: 8),
          elevation: 0,
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(12),
            side: BorderSide(color: Colors.grey.shade200),
          ),
          child: ListTile(
            title: Text(name, style: const TextStyle(fontWeight: FontWeight.w600)),
            subtitle: Text(
              match.isEmpty
                  ? 'Available at Glow Space salons'
                  : 'From ₹${match.first['price'] ?? 0} · ${match.first['salonName'] ?? 'Salon'}',
            ),
            trailing: match.isEmpty
                ? TextButton(
                    onPressed: () => setState(() => _section = 'SALONS'),
                    child: const Text('Find salon'),
                  )
                : FilledButton(
                    onPressed: () {
                      final id = match.first['id'] is int
                          ? match.first['id'] as int
                          : int.tryParse('${match.first['id']}');
                      if (id == null) return;
                      final sid = match.first['salonId'] is int
                          ? match.first['salonId'] as int
                          : int.tryParse('${match.first['salonId']}');
                      _bookItem(
                        itemType: 'SERVICE',
                        itemId: id,
                        title: name,
                        salonId: sid,
                        serviceDetails: match.first,
                      );
                    },
                    style: FilledButton.styleFrom(backgroundColor: GlowSpaceScreen.primary),
                    child: const Text('Book'),
                  ),
          ),
        ));
      }
    } else if (live.isEmpty) {
      widgets.add(const Padding(
        padding: EdgeInsets.only(top: 40),
        child: Center(child: Text('No bookable services yet. Browse categories or salons.')),
      ));
    }

    return widgets;
  }

  Widget _liveServiceTile(Map<String, dynamic> s) {
    final id = s['id'] is int ? s['id'] as int : int.tryParse('${s['id']}');
    return DetailListingCard(
      title: s['name']?.toString() ?? 'Service',
      eyebrow: GlowCatalog.labelFor(s['category']?.toString()),
      location: s['salonName']?.toString(),
      showMediaActions: false,
      tags: [
        DetailTag(
          label: '₹${s['price'] ?? 0}',
          icon: Icons.currency_rupee,
          background: const Color(0xFFE0E7FF),
          foreground: const Color(0xFF3730A3),
        ),
        if (s['durationMinutes'] != null)
          DetailTag(label: '${s['durationMinutes']} min', icon: Icons.timer_outlined),
      ],
      primaryLabel: 'Book',
      onPrimary: id == null
          ? null
          : () => _bookItem(
                itemType: 'SERVICE',
                itemId: id,
                title: s['name']?.toString() ?? 'Service',
                salonId: s['salonId'] is int
                    ? s['salonId'] as int
                    : int.tryParse('${s['salonId']}'),
                serviceDetails: s,
              ),
    );
  }

  Widget _filterBookingChip(String key, String label) {
    final active = _bookingFilter == key;
    return ChoiceChip(
      label: Text(label, style: TextStyle(
        fontWeight: active ? FontWeight.w700 : FontWeight.w500,
        color: active ? Colors.white : const Color(0xFF334155),
        fontSize: 12,
      )),
      selected: active,
      selectedColor: GlowSpaceScreen.primary,
      backgroundColor: const Color(0xFFF1F5F9),
      onSelected: (_) => setState(() => _bookingFilter = key),
    );
  }

  Widget _buildBookings() {
    if (_loadingBookings) return const Center(child: CircularProgressIndicator());

    final upcomingCount = _bookings.where((b) {
      final st = (b['status']?.toString() ?? 'PENDING').toUpperCase();
      return st == 'PENDING' || st == 'CONFIRMED' || st == 'PAID';
    }).length;

    final completedCount = _bookings.where((b) {
      final st = (b['status']?.toString() ?? '').toUpperCase();
      return st == 'COMPLETED';
    }).length;

    final cancelledCount = _bookings.where((b) {
      final st = (b['status']?.toString() ?? '').toUpperCase();
      return st == 'CANCELLED' || st == 'REJECTED';
    }).length;

    final filtered = _bookings.where((b) {
      final st = (b['status']?.toString() ?? 'PENDING').toUpperCase();
      if (_bookingFilter == 'UPCOMING') {
        return st == 'PENDING' || st == 'CONFIRMED' || st == 'PAID';
      } else if (_bookingFilter == 'COMPLETED') {
        return st == 'COMPLETED';
      } else if (_bookingFilter == 'CANCELLED') {
        return st == 'CANCELLED' || st == 'REJECTED';
      }
      return true;
    }).toList();

    return Column(
      children: [
        Container(
          color: Colors.white,
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
          child: SingleChildScrollView(
            scrollDirection: Axis.horizontal,
            child: Row(
              children: [
                _filterBookingChip('ALL', 'All (${_bookings.length})'),
                const SizedBox(width: 8),
                _filterBookingChip('UPCOMING', 'Upcoming ($upcomingCount)'),
                const SizedBox(width: 8),
                _filterBookingChip('COMPLETED', 'Completed ($completedCount)'),
                const SizedBox(width: 8),
                _filterBookingChip('CANCELLED', 'Cancelled ($cancelledCount)'),
              ],
            ),
          ),
        ),
        Expanded(
          child: filtered.isEmpty
              ? RefreshIndicator(
                  onRefresh: _loadBookings,
                  child: ListView(
                    children: [
                      const SizedBox(height: 120),
                      Center(
                        child: Column(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            Icon(
                              _bookingFilter == 'CANCELLED' ? Icons.cancel_outlined : Icons.event_busy_outlined,
                              size: 40,
                              color: const Color(0xFF94A3B8),
                            ),
                            const SizedBox(height: 10),
                            Text(
                              _bookingFilter == 'CANCELLED'
                                  ? 'No cancelled bookings'
                                  : (_bookingFilter == 'UPCOMING'
                                      ? 'No upcoming bookings'
                                      : (_bookingFilter == 'COMPLETED'
                                          ? 'No completed bookings'
                                          : 'No Glow bookings yet')),
                              style: const TextStyle(color: GlowSpaceScreen.textGray, fontSize: 14),
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
                )
              : RefreshIndicator(
                  onRefresh: _loadBookings,
                  child: ListView.separated(
                    padding: const EdgeInsets.all(12),
                    itemCount: filtered.length,
                    separatorBuilder: (_, __) => const SizedBox(height: 10),
                    itemBuilder: (_, i) {
                      final b = filtered[i];
                      final bookingId = b['id'] ?? b['bookingId'];
                      final salon = b['salon'] is Map ? Map<String, dynamic>.from(b['salon'] as Map) : <String, dynamic>{};
                      final item = b['item'] is Map ? Map<String, dynamic>.from(b['item'] as Map) : <String, dynamic>{};
                      final type = b['itemType']?.toString() ?? '';
                      final status = (b['status']?.toString() ?? 'PENDING').toUpperCase();
                      final isCancelled = status == 'CANCELLED' || status == 'REJECTED';
                      final itemTitle = item['name']?.toString() ?? item['serviceName']?.toString() ?? item['title']?.toString() ?? type;

                      return Container(
                        padding: const EdgeInsets.all(14),
                        decoration: BoxDecoration(
                          color: Colors.white,
                          borderRadius: BorderRadius.circular(12),
                          border: Border.all(
                            color: isCancelled ? const Color(0xFFFECDD3) : Colors.grey.shade200,
                            width: isCancelled ? 1.2 : 1.0,
                          ),
                        ),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Row(
                              mainAxisAlignment: MainAxisAlignment.spaceBetween,
                              children: [
                                Text(
                                  'Booking #$bookingId',
                                  style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 13, color: GlowSpaceScreen.navy),
                                ),
                                _statusChip(
                                  status,
                                  color: isCancelled
                                      ? const Color(0xFFE11D48)
                                      : (status == 'COMPLETED' ? const Color(0xFF059669) : GlowSpaceScreen.primary),
                                ),
                              ],
                            ),
                            const SizedBox(height: 6),
                            Text(itemTitle, style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 15)),
                            const SizedBox(height: 4),
                            Text(
                              '${salon['name'] ?? 'Salon'} · ${b['bookingDate'] ?? ''} ${GlowCatalog.formatTimeLabel('${b['preferredTime'] ?? ''}')}'
                              '${b['refundStatus'] == null ? '' : ' · Refund ${b['refundStatus']}'}',
                              style: const TextStyle(color: GlowSpaceScreen.textGray, fontSize: 13),
                            ),
                            const SizedBox(height: 8),
                            Wrap(
                              spacing: 8,
                              children: [
                                _statusChip(b['bookingType']?.toString() ?? 'ONLINE', color: Colors.indigo),
                                if (b['price'] != null) _statusChip('₹${b['price']}', color: Colors.teal),
                              ],
                            ),
                            if (isCancelled)
                              Container(
                                margin: const EdgeInsets.only(top: 10),
                                padding: const EdgeInsets.all(10),
                                decoration: BoxDecoration(
                                  color: const Color(0xFFFFF1F2),
                                  borderRadius: BorderRadius.circular(8),
                                  border: Border.all(color: const Color(0xFFFFE4E6)),
                                ),
                                child: Row(
                                  children: [
                                    const Icon(Icons.cancel_outlined, size: 18, color: Color(0xFFE11D48)),
                                    const SizedBox(width: 8),
                                    Expanded(
                                      child: Text(
                                        status == 'REJECTED'
                                            ? 'This booking was rejected. Details remain in your history.'
                                            : 'This booking was cancelled. Details remain in your history.',
                                        style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w600, color: Color(0xFFBE123C)),
                                      ),
                                    ),
                                  ],
                                ),
                              )
                            else ...[
                              const SizedBox(height: 8),
                              _trackRow('Placed', true),
                              _trackRow('Confirmed', const ['CONFIRMED', 'PAID', 'COMPLETED'].contains(status)),
                              _trackRow('Completed', status == 'COMPLETED'),
                            ],
                            if (!isCancelled && b['paymentRequired'] == true) ...[
                              const SizedBox(height: 8),
                              Align(
                                alignment: Alignment.centerRight,
                                child: FilledButton(
                                  onPressed: () {
                                    final id = b['id'] is int ? b['id'] as int : int.tryParse('${b['id']}');
                                    if (id != null) _startPayment(bookingId: id);
                                  },
                                  style: FilledButton.styleFrom(backgroundColor: GlowSpaceScreen.primary),
                                  child: const Text('Pay now'),
                                ),
                              ),
                            ],
                            Row(
                              mainAxisAlignment: MainAxisAlignment.end,
                              children: [
                                if (!isCancelled && (b['canCancel'] == true || status == 'PENDING') &&
                                    (b['id'] is int || int.tryParse('${b['id']}') != null))
                                  TextButton(
                                    onPressed: () async {
                                      final id = b['id'] is int ? b['id'] as int : int.tryParse('${b['id']}');
                                      if (id == null) return;
                                      final confirm = await showDialog<bool>(
                                        context: context,
                                        builder: (ctx) => AlertDialog(
                                          title: const Text('Cancel Booking'),
                                          content: const Text('Are you sure you want to cancel this booking?'),
                                          actions: [
                                            TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Keep Booking')),
                                            FilledButton(
                                              style: FilledButton.styleFrom(backgroundColor: const Color(0xFFBE123C)),
                                              onPressed: () => Navigator.pop(ctx, true),
                                              child: const Text('Cancel Booking'),
                                            ),
                                          ],
                                        ),
                                      );
                                      if (confirm != true) return;
                                      final messenger = ScaffoldMessenger.of(context);
                                      final res = await _api.cancelBooking(id);
                                      if (!mounted) return;
                                      messenger.showSnackBar(SnackBar(
                                        content: Text(res['success'] == true
                                            ? 'Booking cancelled successfully'
                                            : (res['error']?.toString() ?? 'Cancel failed')),
                                      ));
                                      if (res['success'] == true) {
                                        setState(() {
                                          b['status'] = 'CANCELLED';
                                          b['canCancel'] = false;
                                        });
                                        await _loadBookings();
                                      }
                                    },
                                    child: Text(
                                      b['canCancelFree'] == true ? 'Cancel (free)' : 'Cancel booking',
                                      style: const TextStyle(color: Color(0xFFE11D48)),
                                    ),
                                  ),
                                if (!isCancelled && b['canReschedule'] == true && (b['id'] is int || int.tryParse('${b['id']}') != null))
                                  TextButton(
                                    onPressed: () => _rescheduleBooking(b),
                                    child: const Text('Reschedule'),
                                  ),
                                if (!isCancelled && b['canReview'] == true && salon['id'] != null)
                                  TextButton(
                                    onPressed: () => _reviewSalon(
                                      salon['id'] is int ? salon['id'] as int : int.parse('${salon['id']}'),
                                    ),
                                    child: const Text('Rate & Review'),
                                  ),
                                if (b['id'] is int || int.tryParse('${b['id']}') != null)
                                  TextButton(
                                    onPressed: () {
                                      final id = b['id'] is int ? b['id'] as int : int.tryParse('${b['id']}');
                                      if (id != null) _openConfirmation(id);
                                    },
                                    child: const Text('View details'),
                                  ),
                              ],
                            ),
                          ],
                        ),
                      );
                    },
                  ),
                ),
        ),
      ],
    );
  }

  Widget _salonTile(Map<String, dynamic> s) {
    final id = s['id'] is int ? s['id'] as int : int.tryParse('${s['id']}');
    final image = _mediaUrl(s['profileImageUrl']?.toString());
    final loc = [s['city'], s['state'], s['address']]
        .where((e) => e != null && e.toString().trim().isNotEmpty)
        .map((e) => e.toString())
        .join(', ');
    final saved = id != null && _favoriteIds.contains(id);
    return Stack(
      children: [
        DetailListingCard(
      title: s['name']?.toString() ?? 'Salon',
      eyebrow: 'Glow Space',
      location: loc.isEmpty ? 'Location not set' : loc,
      photoUrl: image.isEmpty ? null : image,
      phone: s['phone']?.toString(),
      tags: [
        if (s['rating'] != null)
          DetailTag(
            label: '${s['rating']}',
            icon: Icons.star,
            background: const Color(0xFFFEF3C7),
            foreground: const Color(0xFFB45309),
          ),
        if (s['startingFee'] != null && s['startingFee'] != 0)
          DetailTag(label: 'From ₹${s['startingFee']}', icon: Icons.currency_rupee),
        if (s['availableToday'] == true)
          DetailTag(label: 'Today', icon: Icons.event_available, background: const Color(0xFFDCFCE7), foreground: const Color(0xFF166534)),
        if (s['nextSlot'] is Map)
          DetailTag(label: '${(s['nextSlot'] as Map)['label'] ?? 'Next slot'}', icon: Icons.schedule),
        if (s['availabilityHours'] != null)
          DetailTag(label: '${s['availabilityHours']}', icon: Icons.access_time),
      ],
      primaryLabel: 'View & Book',
      onPrimary: id == null
          ? null
          : () async {
              await Navigator.of(context).push(
                MaterialPageRoute(builder: (_) => GlowSpaceSalonDetailScreen(salonId: id)),
              );
              await _loadBookings();
            },
        ),
        if (id != null)
          Positioned(
            top: 8,
            right: 8,
            child: Material(
              color: Colors.white,
              shape: const CircleBorder(),
              child: IconButton(
                tooltip: saved ? 'Remove from favourites' : 'Add to favourites',
                onPressed: () => _toggleFavorite(id),
                icon: Icon(
                  saved ? Icons.favorite : Icons.favorite_border,
                  color: GlowSpaceScreen.primary,
                ),
              ),
            ),
          ),
      ],
    );
  }

  Future<void> _toggleFavorite(int salonId) async {
    final res = await _api.toggleFavorite(salonId);
    if (!mounted) return;
    if (res['success'] == true) {
      setState(() {
        if (res['favorite'] == true) {
          _favoriteIds.add(salonId);
        } else {
          _favoriteIds.remove(salonId);
        }
      });
      await _loadFavorites();
    } else {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(res['error']?.toString() ?? 'Could not update favourites')),
      );
    }
  }

  Widget _offerTile(Map<String, dynamic> o) {
    final id = o['id'] is int ? o['id'] as int : int.tryParse('${o['id']}');
    final discount = o['discountPercent'];
    return DetailListingCard(
      title: o['title']?.toString() ?? 'Offer',
      eyebrow: 'Special Offer',
      location: o['salonName']?.toString(),
      showMediaActions: false,
      tags: [
        if (discount != null)
          DetailTag(
            label: '$discount% off',
            icon: Icons.local_offer_outlined,
            background: const Color(0xFFFFE4E6),
            foreground: GlowSpaceScreen.primary,
          ),
        DetailTag(
          label: '₹${o['discountedPrice'] ?? o['offerPrice'] ?? 0}',
          icon: Icons.currency_rupee,
          background: const Color(0xFFDCFCE7),
          foreground: const Color(0xFF166534),
        ),
      ],
      primaryLabel: 'Book offer',
      onPrimary: id == null
          ? null
          : () => _bookItem(
                itemType: 'OFFER',
                itemId: id,
                title: o['title']?.toString() ?? 'Offer',
                salonId: o['salonId'] is int
                    ? o['salonId'] as int
                    : int.tryParse('${o['salonId']}'),
                serviceDetails: o,
              ),
    );
  }

  Widget _trackRow(String label, bool done) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 2),
      child: Row(
        children: [
          Icon(done ? Icons.check_circle : Icons.radio_button_unchecked,
              size: 14, color: done ? const Color(0xFF16A34A) : const Color(0xFFCBD5E1)),
          const SizedBox(width: 6),
          Text(label, style: TextStyle(fontSize: 12, color: done ? const Color(0xFF166534) : GlowSpaceScreen.textGray)),
        ],
      ),
    );
  }

  Widget _statusChip(String label, {Color color = GlowSpaceScreen.primary}) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
      decoration: BoxDecoration(
        color: color.withValues(alpha: 0.12),
        borderRadius: BorderRadius.circular(16),
      ),
      child: Text(label, style: TextStyle(color: color, fontSize: 11, fontWeight: FontWeight.w700)),
    );
  }
}
