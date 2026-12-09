import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../../../services/api_client.dart';
import '../../../services/auth_state.dart';
import '../../../widgets/module_theme.dart';
import '../../auth/login_screen.dart';
import '../../doctors/doctor_portal_login_screen.dart';
import '../../doctors/women_doctors_screen.dart';
import '../../entrepreneur/entrepreneur_dashboard_screen.dart';
import '../../entrepreneur/entrepreneur_portal_login_screen.dart';
import '../../events/event_host_portal_login_screen.dart';
import '../../events/women_event_detail_screen.dart';
import '../../events/women_events_screen.dart';
import '../../fitness/fitness_trainer_portal_login_screen.dart';
import '../../fitness/fitness_wellness_screen.dart';
import '../../glow/glow_provider_login_screen.dart';
import '../../glow/glow_space_screen.dart';
import '../../investor/investor_portal_login_screen.dart';
import '../../landing/landing_notifications_screen.dart';
import '../../martial_arts/martial_arts_centre_login_screen.dart';
import '../../martial_arts/martial_arts_screen.dart';
import '../../marketplace/provider_catalog_screen.dart';
import '../../marketplace/women_lawyer_portal_login_screen.dart';
import '../../user/profile_screen.dart';
import '../../user/user_dashboard_screen.dart';
import 'home_art.dart';
import 'home_palette.dart';
import 'home_sections.dart';

/// Approved mobile homepage. Service modules keep their existing screens.
class FightDFearHomeScreen extends StatefulWidget {
  const FightDFearHomeScreen({super.key});

  @override
  State<FightDFearHomeScreen> createState() => _FightDFearHomeScreenState();
}

class _FightDFearHomeScreenState extends State<FightDFearHomeScreen> with TickerProviderStateMixin, WidgetsBindingObserver {
  static const _planKey = 'fdf.protectionPlan';

  final _scroll = ScrollController();
  final _servicesKey = GlobalKey();
  final _search = TextEditingController();
  late final AnimationController _silk;

  int _tab = 0;
  String _query = '';
  Set<String> _plan = {};
  bool _eventsLoading = true;
  bool _eventsFailed = false;
  Map<String, dynamic>? _event;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    _silk = AnimationController(vsync: this, duration: const Duration(seconds: 16));
    _loadPlan();
    _loadEvent();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      if (MediaQuery.disableAnimationsOf(context)) return;
      _silk.repeat();
    });
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed) {
      if (mounted && !MediaQuery.disableAnimationsOf(context)) _silk.repeat();
    } else {
      _silk.stop();
    }
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _silk.dispose();
    _scroll.dispose();
    _search.dispose();
    super.dispose();
  }

  Future<void> _loadPlan() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final raw = prefs.getStringList(_planKey) ?? const <String>[];
      if (mounted) setState(() => _plan = raw.toSet());
    } catch (_) {}
  }

  Future<void> _togglePlan(String key) async {
    setState(() {
      if (_plan.contains(key)) {
        _plan.remove(key);
      } else {
        _plan.add(key);
      }
    });
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setStringList(_planKey, _plan.toList());
    } catch (_) {}
  }

  Future<void> _loadEvent() async {
    try {
      final res = await context.read<AuthState>().api.get('/api/women-events?sort=newest', auth: false);
      if (!mounted) return;
      if (res['success'] == true) {
        final events = ModuleTheme.toList(res['events']);
        setState(() {
          _eventsLoading = false;
          _eventsFailed = false;
          _event = events.isEmpty ? null : events.first;
        });
      } else {
        setState(() {
          _eventsLoading = false;
          _eventsFailed = true;
        });
      }
    } catch (_) {
      if (mounted) {
        setState(() {
          _eventsLoading = false;
          _eventsFailed = true;
        });
      }
    }
  }

  void _push(Widget screen) {
    Navigator.of(context).push(MaterialPageRoute(builder: (_) => screen));
  }

  Future<void> _requireMember(VoidCallback action) async {
    if (context.read<AuthState>().loggedIn) {
      action();
      return;
    }
    final ok = await Navigator.of(context).push<bool>(
      MaterialPageRoute(builder: (_) => const LoginScreen(popOnSuccess: true)),
    );
    if (ok == true && mounted && context.read<AuthState>().loggedIn) action();
  }

  void _openDoctors() => _requireMember(() => _push(const WomenDoctorsScreen()));
  void _openLawyers() => _requireMember(() => _push(const ProviderCatalogScreen(title: 'Women Lawyers', kind: CatalogKind.lawyers)));
  void _openFitness() => _requireMember(() => _push(const FitnessWellnessScreen()));
  void _openGlow() => _requireMember(() => _push(const GlowSpaceScreen()));
  void _openMartial() => _requireMember(() => _push(const MartialArtsScreen()));
  void _openEvents() => _requireMember(() => _push(const WomenEventsScreen()));

  void _openProposal() {
    final role = context.read<AuthState>().portalRole;
    if (role == AuthRole.entrepreneur) {
      _push(const EntrepreneurDashboardScreen());
      return;
    }
    _push(const EntrepreneurPortalLoginScreen(startRegister: true));
  }

  void _openPartners() {
    showModalBottomSheet<void>(
      context: context,
      showDragHandle: true,
      backgroundColor: HomePalette.cream,
      builder: (ctx) => SafeArea(
        child: ListView(
          shrinkWrap: true,
          children: [
            const ListTile(
              title: Text('Join as a Partner', style: TextStyle(fontFamily: HomePalette.serif, fontSize: 22, color: HomePalette.wine)),
              subtitle: Text('Registration opens the existing professional account for that role.', style: TextStyle(fontFamily: HomePalette.sans, fontSize: 12)),
            ),
            _partner(ctx, 'Women Doctors', const DoctorPortalLoginScreen(startRegister: true)),
            _partner(ctx, 'Women Lawyers', const WomenLawyerPortalLoginScreen(startRegister: true)),
            _partner(ctx, 'Fitness trainers', const FitnessTrainerPortalLoginScreen(startRegister: true)),
            _partner(ctx, 'Glow Space providers', const GlowProviderLoginScreen(startRegister: true)),
            _partner(ctx, 'Martial arts centres', const MartialArtsCentreLoginScreen(startRegister: true)),
            _partner(ctx, 'Event hosts', const EventHostPortalLoginScreen(startRegister: true)),
            _partner(ctx, 'Entrepreneurs', const EntrepreneurPortalLoginScreen(startRegister: true)),
            _partner(ctx, 'Investor registration', const InvestorPortalLoginScreen(startRegister: true)),
          ],
        ),
      ),
    );
  }

  Widget _partner(BuildContext ctx, String label, Widget screen) {
    return ListTile(
      title: Text(label, style: const TextStyle(fontFamily: HomePalette.sans, color: HomePalette.text)),
      trailing: const Icon(Icons.arrow_forward_rounded, size: 16, color: HomePalette.rose),
      onTap: () {
        Navigator.pop(ctx);
        _push(screen);
      },
    );
  }

  void _openFeaturedEvent() {
    final event = _event;
    final raw = event?['id'];
    final id = raw is int ? raw : int.tryParse('$raw');
    if (id == null) {
      _openEvents();
      return;
    }
    _requireMember(() => _push(WomenEventDetailScreen(eventId: id, initialSummary: event)));
  }

  void _openBookings() => _requireMember(() => _push(const UserDashboardScreen()));
  void _openProfile() => _requireMember(() => _push(const ProfileScreen()));
  void _openNotifications() => _requireMember(() => _push(const LandingNotificationsScreen()));

  void _explore() {
    if (_tab != 0) setState(() => _tab = 0);
    WidgetsBinding.instance.addPostFrameCallback((_) {
      final target = _servicesKey.currentContext;
      if (target == null) return;
      Scrollable.ensureVisible(target, duration: const Duration(milliseconds: 420), curve: Curves.easeOutCubic, alignment: 0.02);
    });
  }

  List<ServiceShortcut> get _shortcuts => [
        ServiceShortcut(label: 'Doctors', icon: const StethoscopeIcon(), onTap: _openDoctors),
        ServiceShortcut(label: 'Lawyers', icon: const Icon(Icons.balance_outlined), onTap: _openLawyers),
        ServiceShortcut(label: 'Fitness', icon: const Icon(Icons.fitness_center_outlined), onTap: _openFitness),
        ServiceShortcut(label: 'Glow Space', icon: const Icon(Icons.auto_awesome_outlined), onTap: _openGlow),
        ServiceShortcut(label: 'Martial Arts', icon: const Icon(Icons.shield_outlined), onTap: _openMartial),
        ServiceShortcut(label: 'Events', icon: const Icon(Icons.calendar_today_outlined), onTap: _openEvents),
        ServiceShortcut(label: 'Business', icon: const Icon(Icons.work_outline), onTap: _openProposal),
        ServiceShortcut(label: 'Partners', icon: const Icon(Icons.handshake_outlined), onTap: _openPartners),
      ];

  List<({String label, String hint, VoidCallback open})> get _searchHits {
    final q = _query.trim().toLowerCase();
    if (q.isEmpty) return const [];
    final all = <({String label, List<String> keys, String hint, VoidCallback open})>[
      (label: 'Doctors', keys: ['doctor', 'health', 'medical'], hint: 'Opens the women doctors catalog', open: _openDoctors),
      (label: 'Lawyers', keys: ['lawyer', 'legal'], hint: 'Opens the women lawyers catalog', open: _openLawyers),
      (label: 'Fitness', keys: ['fitness', 'wellness', 'trainer'], hint: 'Opens fitness and wellness', open: _openFitness),
      (label: 'Glow Space', keys: ['glow', 'salon', 'beauty', 'care'], hint: 'Opens Glow Space', open: _openGlow),
      (label: 'Martial Arts', keys: ['martial', 'defense', 'defence', 'self'], hint: 'Opens self-defense centres', open: _openMartial),
      (label: 'Events', keys: ['event', 'workshop'], hint: 'Opens women events', open: _openEvents),
      (label: 'Business', keys: ['business', 'entrepreneur', 'proposal'], hint: 'Opens entrepreneur registration', open: _openProposal),
      (label: 'Partners', keys: ['partner', 'register', 'investor'], hint: 'Opens partner registration. Investors are not a public directory.', open: _openPartners),
      (label: 'Bookings', keys: ['booking', 'appointment'], hint: 'Opens your appointments', open: _openBookings),
      (label: 'Profile', keys: ['profile', 'account'], hint: 'Opens your profile', open: _openProfile),
    ];
    return [
      for (final item in all)
        if (item.label.toLowerCase().contains(q) || item.keys.any(q.contains) || item.keys.any((key) => key.contains(q)))
          (label: item.label, hint: item.hint, open: item.open),
    ];
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: HomePalette.cream,
      body: SafeArea(
        bottom: false,
        child: _tab == 0 ? _home() : _servicesPage(),
      ),
      bottomNavigationBar: MainBottomNavigation(
        index: _tab,
        onTap: (index) {
          if (index == 2) {
            _openBookings();
            return;
          }
          if (index == 3) {
            _openProfile();
            return;
          }
          setState(() => _tab = index);
        },
      ),
    );
  }

  Widget _home() {
    return CustomScrollView(
      controller: _scroll,
      slivers: [
        SliverToBoxAdapter(child: HomeBrandHeader(onNotifications: _openNotifications, onProfile: _openProfile)),
        SliverToBoxAdapter(
          child: HomeSearchBar(
            controller: _search,
            onChanged: (value) => setState(() => _query = value),
            onSubmit: (_) {
              final hits = _searchHits;
              if (hits.length == 1) hits.first.open();
            },
          ),
        ),
        if (_query.trim().isNotEmpty)
          SliverToBoxAdapter(
            child: Padding(
              padding: const EdgeInsets.fromLTRB(16, 0, 16, 8),
              child: _searchPanel(),
            ),
          ),
        SliverToBoxAdapter(
          child: AnimatedBuilder(
            animation: _silk,
            builder: (_, _) => HomeHeroBanner(drift: _silk.value, onExplore: _explore),
          ),
        ),
        SliverToBoxAdapter(
          child: Padding(
            key: _servicesKey,
            padding: const EdgeInsets.fromLTRB(16, 18, 16, 0),
            child: const Text('Explore Our Services', style: TextStyle(fontFamily: HomePalette.serif, fontSize: 22, color: HomePalette.wine)),
          ),
        ),
        SliverToBoxAdapter(
          child: Padding(
            padding: const EdgeInsets.fromLTRB(12, 12, 12, 0),
            child: ServiceShortcutGrid(items: _shortcuts),
          ),
        ),
        SliverToBoxAdapter(child: _sectionHeader('Upcoming Events & Workshops', 'View all', _openEvents)),
        SliverToBoxAdapter(
          child: Padding(
            padding: const EdgeInsets.fromLTRB(16, 0, 16, 0),
            child: FeaturedEventRow(
              loading: _eventsLoading,
              failed: _eventsFailed,
              event: _event,
              onOpen: _openFeaturedEvent,
              onBrowse: _openEvents,
            ),
          ),
        ),
        SliverToBoxAdapter(
          child: Padding(
            padding: const EdgeInsets.fromLTRB(16, 22, 16, 0),
            child: EntrepreneurLaunchpadBanner(onStart: _openProposal),
          ),
        ),
        const SliverToBoxAdapter(
          child: Padding(
            padding: EdgeInsets.fromLTRB(16, 22, 16, 0),
            child: BrandPromiseSection(),
          ),
        ),
        SliverToBoxAdapter(
          child: Padding(
            padding: const EdgeInsets.fromLTRB(16, 8, 16, 0),
            child: ProtectionPlanSelector(selected: _plan, onToggle: _togglePlan),
          ),
        ),
        SliverToBoxAdapter(
          child: Padding(
            padding: const EdgeInsets.fromLTRB(16, 22, 16, 0),
            child: PartnerInvitationBanner(onRegister: _openPartners),
          ),
        ),
        const SliverToBoxAdapter(
          child: Padding(
            padding: EdgeInsets.fromLTRB(16, 16, 16, 0),
            child: HelplineInformationPanel(),
          ),
        ),
        const SliverToBoxAdapter(
          child: SizedBox(height: 28, width: double.infinity, child: CustomPaint(painter: RibbonPainter(), child: SizedBox.expand())),
        ),
        const SliverToBoxAdapter(child: SizedBox(height: 12)),
      ],
    );
  }

  Widget _sectionHeader(String title, String action, VoidCallback onAction) {
    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 20, 8, 8),
      child: Row(
        children: [
          Expanded(child: Text(title, style: const TextStyle(fontFamily: HomePalette.serif, fontSize: 21, height: 1.15, color: HomePalette.wine))),
          TextButton(
            style: TextButton.styleFrom(visualDensity: VisualDensity.compact, foregroundColor: HomePalette.rose),
            onPressed: onAction,
            child: Text(action, style: const TextStyle(fontFamily: HomePalette.sans, color: HomePalette.rose, fontWeight: FontWeight.w600)),
          ),
        ],
      ),
    );
  }

  Widget _searchPanel() {
    final hits = _searchHits;
    return Material(
      color: HomePalette.white,
      borderRadius: BorderRadius.circular(16),
      child: Container(
        constraints: const BoxConstraints(maxHeight: 240),
        decoration: BoxDecoration(borderRadius: BorderRadius.circular(16), border: Border.all(color: HomePalette.roseBorder)),
        child: hits.isEmpty
            ? const Padding(
                padding: EdgeInsets.all(14),
                child: Text(
                  'No matching service. Search opens supported destinations. It does not search professional records.',
                  style: TextStyle(fontFamily: HomePalette.sans, fontSize: 13, color: HomePalette.muted),
                ),
              )
            : ListView(
                shrinkWrap: true,
                children: [
                  for (final hit in hits)
                    ListTile(
                      dense: true,
                      title: Text(hit.label, style: const TextStyle(fontFamily: HomePalette.sans, fontWeight: FontWeight.w600, color: HomePalette.text)),
                      subtitle: Text(hit.hint, style: const TextStyle(fontFamily: HomePalette.sans, fontSize: 12, color: HomePalette.muted)),
                      onTap: hit.open,
                    ),
                ],
              ),
      ),
    );
  }

  Widget _servicesPage() {
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 16, 16, 24),
      children: [
        const Text('Services', style: TextStyle(fontFamily: HomePalette.serif, fontSize: 28, color: HomePalette.wine)),
        const SizedBox(height: 6),
        const Text(
          'Choose a service. Private investor records are not listed here.',
          style: TextStyle(fontFamily: HomePalette.sans, fontSize: 13.5, color: HomePalette.muted),
        ),
        const SizedBox(height: 16),
        ServiceShortcutGrid(items: _shortcuts),
      ],
    );
  }
}
