import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:provider/provider.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../../../services/api_client.dart';
import '../../../services/auth_state.dart';
import '../../../widgets/module_theme.dart';
import '../../auth/login_screen.dart';
import '../../auth/register_screen.dart';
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
import 'cinematic_silk.dart';

/// Public homepage. Service modules keep their existing screens.
class CinematicHomeScreen extends StatefulWidget {
  const CinematicHomeScreen({super.key});

  @override
  State<CinematicHomeScreen> createState() => _CinematicHomeScreenState();
}

class _CinematicHomeScreenState extends State<CinematicHomeScreen> with TickerProviderStateMixin, WidgetsBindingObserver {
  static const _planKey = 'fdf.protectionPlan';
  static const _overlay = SystemUiOverlayStyle(
    statusBarColor: Colors.transparent,
    statusBarIconBrightness: Brightness.dark,
    statusBarBrightness: Brightness.light,
    systemNavigationBarColor: _C.white,
    systemNavigationBarIconBrightness: Brightness.dark,
  );

  final _scroll = ScrollController();
  final _search = TextEditingController();
  final _servicesKey = GlobalKey();
  late final AnimationController _splash;
  late final AnimationController _ambient;
  late final AnimationController _reveal;
  int _tab = 0;
  String _query = '';
  String _filter = 'All';
  bool _splashOn = true;
  bool _ambientOn = true;
  bool _eventsLoading = true;
  bool _eventsFailed = false;
  Map<String, dynamic>? _event;
  final Set<String> _plan = {};

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    _splash = AnimationController(vsync: this, duration: const Duration(milliseconds: 1200))..forward();
    _splash.addStatusListener((status) {
      if (status == AnimationStatus.completed && mounted) setState(() => _splashOn = false);
    });
    _ambient = AnimationController(vsync: this, duration: const Duration(seconds: 8))..repeat();
    _reveal = AnimationController(vsync: this, duration: const Duration(milliseconds: 560))..forward();
    _scroll.addListener(_onScroll);
    WidgetsBinding.instance.addPostFrameCallback((_) {
      _loadEvent();
      _loadPlan();
    });
  }

  void _onScroll() {
    final heroGone = _scroll.hasClients && _scroll.offset > 420;
    if (heroGone == _ambientOn) {
      _ambientOn = !heroGone;
      if (_ambientOn && !_reduce) {
        _ambient.repeat();
      } else {
        _ambient.stop();
      }
    }
  }

  bool get _reduce => mounted && MediaQuery.disableAnimationsOf(context);

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    final background = state != AppLifecycleState.resumed;
    if (background || _reduce) {
      _ambient.stop();
    } else if (_ambientOn && _tab == 0) {
      _ambient.repeat();
    }
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _splash.dispose();
    _ambient.dispose();
    _reveal.dispose();
    _scroll.dispose();
    _search.dispose();
    super.dispose();
  }

  Future<void> _loadPlan() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final raw = prefs.getStringList(_planKey) ?? const <String>[];
      if (mounted) setState(() => _plan.addAll(raw));
    } catch (_) {}
  }

  Future<void> _togglePlan(String key) async {
    HapticFeedback.selectionClick();
    setState(() => _plan.contains(key) ? _plan.remove(key) : _plan.add(key));
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setStringList(_planKey, _plan.toList());
    } catch (_) {}
  }

  Future<void> _loadEvent() async {
    try {
      final res = await context.read<AuthState>().api.get('/api/women-events?sort=newest', auth: false);
      if (!mounted) return;
      final events = res['success'] == true ? ModuleTheme.toList(res['events']) : const <Map<String, dynamic>>[];
      setState(() {
        _eventsLoading = false;
        _eventsFailed = res['success'] != true;
        _event = events.isEmpty ? null : events.first;
      });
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
    _ambient.stop();
    Navigator.of(context)
        .push(PageRouteBuilder(
          transitionDuration: const Duration(milliseconds: 280),
          reverseTransitionDuration: const Duration(milliseconds: 220),
          pageBuilder: (_, animation, _) => FadeTransition(opacity: animation, child: screen),
        ))
        .then((_) {
      if (mounted && _ambientOn && !_reduce && _tab == 0) _ambient.repeat();
    });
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
      backgroundColor: _C.white,
      builder: (ctx) => SafeArea(
        child: ListView(
          shrinkWrap: true,
          children: [
            const ListTile(
              title: Text('Join as a Partner', style: _Type.section),
              subtitle: Text(
                'Opens the existing registration for that profession. Investor registration is not a public directory.',
                style: _Type.support,
              ),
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
      title: Text(label, style: _Type.component),
      trailing: const Icon(Icons.arrow_forward_rounded, size: 18, color: _C.rose),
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
  void _openSignIn() => _push(const LoginScreen(popOnSuccess: true));
  void _openSignUp() => _push(const RegisterScreen());

  void _explore() {
    if (_tab != 0) setState(() => _tab = 0);
    WidgetsBinding.instance.addPostFrameCallback((_) {
      final target = _servicesKey.currentContext;
      if (target == null || !target.mounted) return;
      Scrollable.ensureVisible(
        target,
        duration: _reduce ? Duration.zero : const Duration(milliseconds: 360),
        curve: Curves.easeOutCubic,
      );
    });
  }

  List<({String label, IconData icon, VoidCallback open})> get _shortcuts => [
        (label: 'Doctors', icon: Icons.medical_services_outlined, open: _openDoctors),
        (label: 'Lawyers', icon: Icons.balance_outlined, open: _openLawyers),
        (label: 'Fitness', icon: Icons.fitness_center_outlined, open: _openFitness),
        (label: 'Glow Space', icon: Icons.spa_outlined, open: _openGlow),
        (label: 'Martial Arts', icon: Icons.sports_martial_arts_outlined, open: _openMartial),
        (label: 'Events', icon: Icons.calendar_today_outlined, open: _openEvents),
        (label: 'Business', icon: Icons.work_outline, open: _openProposal),
        (label: 'Partners', icon: Icons.handshake_outlined, open: _openPartners),
      ];

  List<({String label, String hint, VoidCallback open})> get _searchHits {
    final q = _query.trim().toLowerCase();
    if (q.isEmpty) return const [];
    final all = <({String label, List<String> keys, String hint, VoidCallback open})>[
      (label: 'Doctors', keys: ['doctor', 'health', 'medical'], hint: 'Opens the women doctors catalog', open: _openDoctors),
      (label: 'Lawyers', keys: ['lawyer', 'legal'], hint: 'Opens the women lawyers catalog', open: _openLawyers),
      (label: 'Fitness', keys: ['fitness', 'wellness', 'trainer'], hint: 'Opens fitness and wellness', open: _openFitness),
      (label: 'Glow Space', keys: ['glow', 'salon', 'beauty'], hint: 'Opens Glow Space', open: _openGlow),
      (label: 'Martial Arts', keys: ['martial', 'defense', 'defence'], hint: 'Opens self-defense centres', open: _openMartial),
      (label: 'Events', keys: ['event', 'workshop'], hint: 'Opens women events', open: _openEvents),
      (label: 'Business', keys: ['business', 'entrepreneur', 'proposal'], hint: 'Opens entrepreneur registration', open: _openProposal),
      (label: 'Partners', keys: ['partner', 'register'], hint: 'Opens partner registration', open: _openPartners),
      (label: 'Bookings', keys: ['booking', 'appointment'], hint: 'Opens your appointments', open: _openBookings),
      (label: 'Profile', keys: ['profile', 'account'], hint: 'Opens your profile', open: _openProfile),
    ];
    return [
      for (final item in all)
        if (item.label.toLowerCase().contains(q) || item.keys.any((key) => key.contains(q) || q.contains(key)))
          (label: item.label, hint: item.hint, open: item.open),
    ];
  }

  @override
  Widget build(BuildContext context) {
    final signedIn = context.watch<AuthState>().loggedIn;
    return AnnotatedRegion<SystemUiOverlayStyle>(
      value: _overlay,
      child: Scaffold(
        backgroundColor: _C.cream,
        body: SafeArea(
          bottom: false,
          child: Stack(
            children: [
              _tab == 0 ? _home(signedIn) : _servicesPage(),
              if (_splashOn) _SplashOverlay(animation: _splash),
            ],
          ),
        ),
        bottomNavigationBar: _BottomNav(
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
      ),
    );
  }

  Widget _home(bool signedIn) {
    final hits = _searchHits;
    return ListView(
      controller: _scroll,
      padding: const EdgeInsets.only(bottom: 28),
      children: [
        _Header(
          signedIn: signedIn,
          onSignIn: _openSignIn,
          onSignUp: _openSignUp,
          onNotifications: _openNotifications,
          onProfile: _openProfile,
        ),
        _SearchBar(
          controller: _search,
          onChanged: (value) => setState(() => _query = value),
          onSubmit: (_) {
            final found = _searchHits;
            if (found.length == 1) found.first.open();
          },
        ),
        if (_query.trim().isNotEmpty)
          Padding(
            padding: const EdgeInsets.fromLTRB(20, 8, 20, 0),
            child: _searchPanel(hits),
          ),
        _Hero(motion: _ambient, onExplore: _explore),
        Padding(
          key: _servicesKey,
          padding: const EdgeInsets.fromLTRB(20, 28, 20, 12),
          child: const Text('Explore Our Services', style: _Type.section),
        ),
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 16),
          child: _ShortcutGrid(items: _shortcuts, reveal: _reveal),
        ),
        const Padding(
          padding: EdgeInsets.fromLTRB(20, 28, 20, 6),
          child: Text('Find the Right Support', style: _Type.section),
        ),
        const Padding(
          padding: EdgeInsets.fromLTRB(20, 0, 20, 12),
          child: Text('Explore services and programs designed around your needs.', style: _Type.body),
        ),
        _Filters(
          value: _filter,
          onChanged: (value) => setState(() => _filter = value),
        ),
        Padding(
          padding: const EdgeInsets.fromLTRB(20, 12, 20, 0),
          child: _Featured(filter: _filter, open: _featureOpen),
        ),
        _EventsBlock(
          loading: _eventsLoading,
          failed: _eventsFailed,
          event: _event,
          onOpen: _openFeaturedEvent,
          onBrowse: _openEvents,
        ),
        _Launchpad(onStart: _openProposal),
        const _Promise(),
        _Plan(selected: _plan, onToggle: _togglePlan),
        _PartnerInvite(onRegister: _openPartners),
        const _Helplines(),
      ],
    );
  }

  VoidCallback _featureOpen(String id) {
    return switch (id) {
      'doctors' => _openDoctors,
      'lawyers' => _openLawyers,
      'fitness' => _openFitness,
      'glow' => _openGlow,
      'martial' => _openMartial,
      'events' => _openEvents,
      'business' => _openProposal,
      _ => _openPartners,
    };
  }

  Widget _searchPanel(List<({String label, String hint, VoidCallback open})> hits) {
    return Material(
      color: _C.white,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16), side: const BorderSide(color: _C.line)),
      clipBehavior: Clip.antiAlias,
      child: hits.isEmpty
          ? const Padding(
              padding: EdgeInsets.all(16),
              child: Text(
                'No matching service. This search opens destinations. It does not search professional records.',
                style: _Type.support,
              ),
            )
          : Column(
              children: [
                for (final hit in hits)
                  ListTile(
                    title: Text(hit.label, style: _Type.component),
                    subtitle: Text(hit.hint, style: _Type.support),
                    onTap: hit.open,
                  ),
              ],
            ),
    );
  }

  Widget _servicesPage() {
    return ListView(
      padding: const EdgeInsets.fromLTRB(20, 20, 20, 24),
      children: [
        const Text('Services', style: _Type.display),
        const SizedBox(height: 8),
        const Text('Choose a service. Private investor records are not listed here.', style: _Type.body),
        const SizedBox(height: 20),
        _ShortcutGrid(items: _shortcuts, reveal: _reveal),
      ],
    );
  }
}

class _C {
  static const rose = Color(0xFFF43F5E);
  static const soft = Color(0xFFFFF1F2);
  static const roseLine = Color(0xFFFECDD3);
  static const white = Color(0xFFFFFFFF);
  static const ink = Color(0xFF0F172A);
  static const secondary = Color(0xFF334155);
  static const muted = Color(0xFF64748B);
  static const line = Color(0xFFE2E8F0);
  static const cream = Color(0xFFFFF8F7);
  static const wine = Color(0xFF5E1B3C);
  static const gold = Color(0xFFD9A066);
  static const sans = 'Outfit';
  static const serif = 'Playfair Display';
}

class _Type {
  static const display = TextStyle(fontFamily: _C.serif, fontSize: 32, height: 1.05, fontWeight: FontWeight.w700, color: _C.wine);
  static const section = TextStyle(fontFamily: _C.serif, fontSize: 24, height: 1.15, fontWeight: FontWeight.w700, color: _C.wine);
  static const component = TextStyle(fontFamily: _C.sans, fontSize: 16, height: 1.2, fontWeight: FontWeight.w600, color: _C.ink);
  static const body = TextStyle(fontFamily: _C.sans, fontSize: 14, height: 1.4, fontWeight: FontWeight.w500, color: _C.secondary);
  static const support = TextStyle(fontFamily: _C.sans, fontSize: 12, height: 1.35, fontWeight: FontWeight.w500, color: _C.muted);
  static const nav = TextStyle(fontFamily: _C.sans, fontSize: 11, height: 1.1, fontWeight: FontWeight.w600);
}

class _SplashOverlay extends StatelessWidget {
  const _SplashOverlay({required this.animation});
  final Animation<double> animation;

  @override
  Widget build(BuildContext context) {
    return FadeTransition(
      opacity: Tween<double>(begin: 1, end: 0).animate(CurvedAnimation(parent: animation, curve: const Interval(0.72, 1, curve: Curves.easeOutCubic))),
      child: ColoredBox(
        color: _C.cream,
        child: Center(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              FadeTransition(
                opacity: CurvedAnimation(parent: animation, curve: const Interval(0, 0.35, curve: Curves.easeOutCubic)),
                child: const _Logo(height: 72),
              ),
              const SizedBox(height: 16),
              FadeTransition(
                opacity: CurvedAnimation(parent: animation, curve: const Interval(0.28, 0.62, curve: Curves.easeOutCubic)),
                child: const Text('Fight D Fear', style: TextStyle(fontFamily: _C.sans, fontSize: 28, fontWeight: FontWeight.w700, color: _C.ink)),
              ),
              const SizedBox(height: 6),
              FadeTransition(
                opacity: CurvedAnimation(parent: animation, curve: const Interval(0.48, 0.75, curve: Curves.easeOutCubic)),
                child: const Text(
                  'WOMEN HEALTHCARE & SAFETY',
                  style: TextStyle(fontFamily: _C.sans, fontSize: 11, letterSpacing: 1.4, fontWeight: FontWeight.w600, color: _C.rose),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _Logo extends StatelessWidget {
  const _Logo({this.height = 40});
  final double height;

  @override
  Widget build(BuildContext context) {
    final box = height * 0.78;
    return SizedBox(
      width: box * 0.72,
      height: height,
      child: ClipRect(
        child: OverflowBox(
          alignment: const Alignment(0, -0.28),
          maxWidth: height * 1.55,
          maxHeight: height * 1.55,
          child: Image.asset('assets/marketing/logo.png', width: height * 1.55, height: height * 1.55, fit: BoxFit.fill, filterQuality: FilterQuality.medium),
        ),
      ),
    );
  }
}

class _Header extends StatelessWidget {
  const _Header({required this.signedIn, required this.onSignIn, required this.onSignUp, required this.onNotifications, required this.onProfile});
  final bool signedIn;
  final VoidCallback onSignIn;
  final VoidCallback onSignUp;
  final VoidCallback onNotifications;
  final VoidCallback onProfile;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.fromLTRB(20, 8, 8, 0),
      child: Row(
        children: [
          const _Logo(),
          const SizedBox(width: 10),
          const Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('Fight D Fear', maxLines: 1, overflow: TextOverflow.ellipsis, style: TextStyle(fontFamily: _C.sans, fontSize: 18, height: 1.1, fontWeight: FontWeight.w700, color: _C.ink)),
                SizedBox(height: 2),
                Text('WOMEN HEALTHCARE & SAFETY', maxLines: 1, overflow: TextOverflow.ellipsis, style: TextStyle(fontFamily: _C.sans, fontSize: 9, letterSpacing: 0.6, fontWeight: FontWeight.w600, color: _C.rose)),
              ],
            ),
          ),
          if (signedIn) ...[
            _IconHit(tooltip: 'Notifications', icon: Icons.notifications_none_rounded, onPressed: onNotifications),
            _IconHit(tooltip: 'Account', icon: Icons.person_outline_rounded, onPressed: onProfile),
          ]           else
            Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.end,
              children: [
                TextButton(
                  onPressed: onSignIn,
                  style: TextButton.styleFrom(
                    foregroundColor: _C.rose,
                    visualDensity: VisualDensity.compact,
                    padding: const EdgeInsets.symmetric(horizontal: 8),
                    minimumSize: const Size(48, 32),
                    tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                    textStyle: const TextStyle(fontFamily: _C.sans, fontSize: 14, fontWeight: FontWeight.w700),
                  ),
                  child: const Text('Sign in'),
                ),
                TextButton(
                  onPressed: onSignUp,
                  style: TextButton.styleFrom(
                    foregroundColor: _C.ink,
                    visualDensity: VisualDensity.compact,
                    padding: const EdgeInsets.symmetric(horizontal: 8),
                    minimumSize: const Size(48, 28),
                    tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                    textStyle: const TextStyle(fontFamily: _C.sans, fontSize: 12, fontWeight: FontWeight.w600),
                  ),
                  child: const Text('Sign up'),
                ),
              ],
            ),
        ],
      ),
    );
  }
}

class _IconHit extends StatelessWidget {
  const _IconHit({required this.tooltip, required this.icon, required this.onPressed});
  final String tooltip;
  final IconData icon;
  final VoidCallback onPressed;

  @override
  Widget build(BuildContext context) {
    return IconButton(
      tooltip: tooltip,
      onPressed: onPressed,
      iconSize: 24,
      style: IconButton.styleFrom(fixedSize: const Size(48, 48), foregroundColor: _C.ink),
      icon: Icon(icon),
    );
  }
}

class _SearchBar extends StatelessWidget {
  const _SearchBar({required this.controller, required this.onChanged, required this.onSubmit});
  final TextEditingController controller;
  final ValueChanged<String> onChanged;
  final ValueChanged<String> onSubmit;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.fromLTRB(20, 12, 20, 0),
      child: TextField(
        controller: controller,
        onChanged: onChanged,
        onSubmitted: onSubmit,
        textInputAction: TextInputAction.search,
        style: const TextStyle(fontFamily: _C.sans, fontSize: 15, fontWeight: FontWeight.w500, color: _C.ink),
        cursorColor: _C.rose,
        decoration: InputDecoration(
          isDense: true,
          hintText: 'Find doctors, services and more',
          hintStyle: const TextStyle(fontFamily: _C.sans, fontSize: 15, color: _C.muted),
          prefixIcon: const Icon(Icons.search_rounded, color: _C.muted, size: 22),
          filled: true,
          fillColor: _C.white,
          contentPadding: const EdgeInsets.symmetric(vertical: 14),
          constraints: const BoxConstraints(minHeight: 52),
          border: _border(_C.line),
          enabledBorder: _border(_C.line),
          focusedBorder: _border(_C.rose, width: 1.5),
        ),
      ),
    );
  }

  OutlineInputBorder _border(Color color, {double width = 1}) {
    return OutlineInputBorder(borderRadius: BorderRadius.circular(16), borderSide: BorderSide(color: color, width: width));
  }
}

class _Hero extends StatelessWidget {
  const _Hero({required this.motion, required this.onExplore});
  final Animation<double> motion;
  final VoidCallback onExplore;

  @override
  Widget build(BuildContext context) {
    final reduce = MediaQuery.disableAnimationsOf(context);
    return Padding(
      padding: const EdgeInsets.fromLTRB(20, 16, 20, 0),
      child: ClipRRect(
        borderRadius: BorderRadius.circular(22),
        child: ColoredBox(
          color: _C.cream,
          child: SizedBox(
            height: 340,
            child: Stack(
              fit: StackFit.expand,
              children: [
                AnimatedBuilder(
                  animation: motion,
                  builder: (context, _) => BrandSilk(motion: reduce ? 0.5 : motion.value, drift: 16),
                ),
                const DecoratedBox(
                  decoration: BoxDecoration(
                    gradient: LinearGradient(
                      begin: Alignment.centerLeft,
                      end: Alignment.centerRight,
                      colors: [_C.cream, Color(0xE6FFF8F7), Color(0x00FFF8F7)],
                      stops: [0, 0.34, 0.55],
                    ),
                  ),
                ),
                Align(
                  alignment: Alignment.centerRight,
                  child: FractionallySizedBox(
                    widthFactor: 0.42,
                    child: AnimatedBuilder(
                      animation: motion,
                      builder: (context, child) {
                        final scale = reduce ? 1.0 : 1 + (motion.value < 0.5 ? motion.value : 1 - motion.value) * 0.05;
                        return Transform.scale(scale: scale, child: child);
                      },
                      child: Image.asset(
                        'assets/marketing/self-defense.jpg',
                        fit: BoxFit.cover,
                        alignment: const Alignment(0, -0.15),
                        filterQuality: FilterQuality.medium,
                      ),
                    ),
                  ),
                ),
                Padding(
                  padding: const EdgeInsets.fromLTRB(18, 22, 18, 18),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const SizedBox(
                        width: 210,
                        child: FittedBox(
                          fit: BoxFit.scaleDown,
                          alignment: Alignment.centerLeft,
                          child: Text('Your Life.\nYour Strength.', style: _Type.display),
                        ),
                      ),
                      const SizedBox(height: 10),
                      const SizedBox(
                        width: 200,
                        child: Text('Care, legal guidance and opportunities designed for every woman.', style: _Type.body),
                      ),
                      const Spacer(),
                      _Press(
                        onTap: onExplore,
                        child: Container(
                          height: 46,
                          padding: const EdgeInsets.symmetric(horizontal: 16),
                          decoration: BoxDecoration(color: _C.rose, borderRadius: BorderRadius.circular(16)),
                          child: const Row(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              Text('Explore Services', style: TextStyle(fontFamily: _C.sans, fontSize: 15, fontWeight: FontWeight.w700, color: _C.white)),
                              SizedBox(width: 6),
                              Icon(Icons.arrow_forward_rounded, color: _C.white, size: 18),
                            ],
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _ShortcutGrid extends StatelessWidget {
  const _ShortcutGrid({required this.items, required this.reveal});
  final List<({String label, IconData icon, VoidCallback open})> items;
  final Animation<double> reveal;

  @override
  Widget build(BuildContext context) {
    final reduce = MediaQuery.disableAnimationsOf(context);
    return GridView.builder(
      shrinkWrap: true,
      physics: const NeverScrollableScrollPhysics(),
      itemCount: items.length,
      gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(crossAxisCount: 4, mainAxisSpacing: 8, crossAxisSpacing: 4, mainAxisExtent: 104),
      itemBuilder: (context, index) {
        final item = items[index];
        final start = (index * 0.07).clamp(0.0, 0.6);
        final animation = CurvedAnimation(parent: reveal, curve: Interval(start, (start + 0.4).clamp(0.0, 1.0), curve: Curves.easeOutCubic));
        final tile = _Press(
          onTap: () {
            HapticFeedback.selectionClick();
            item.open();
          },
          child: Column(
            children: [
              Container(
                width: 60,
                height: 60,
                alignment: Alignment.center,
                decoration: BoxDecoration(color: _C.soft, borderRadius: BorderRadius.circular(16)),
                child: Icon(item.icon, color: _C.rose, size: 28),
              ),
              const SizedBox(height: 8),
              Text(item.label, textAlign: TextAlign.center, maxLines: 2, overflow: TextOverflow.ellipsis, style: const TextStyle(fontFamily: _C.sans, fontSize: 12, height: 1.15, fontWeight: FontWeight.w600, color: _C.ink)),
            ],
          ),
        );
        if (reduce) return tile;
        return FadeTransition(
          opacity: animation,
          child: SlideTransition(position: Tween<Offset>(begin: const Offset(0, 0.12), end: Offset.zero).animate(animation), child: tile),
        );
      },
    );
  }
}

class _Filters extends StatelessWidget {
  const _Filters({required this.value, required this.onChanged});
  final String value;
  final ValueChanged<String> onChanged;

  @override
  Widget build(BuildContext context) {
    const filters = ['All', 'Health', 'Legal', 'Wellness', 'Growth'];
    return SizedBox(
      height: 40,
      child: ListView.separated(
        scrollDirection: Axis.horizontal,
        padding: const EdgeInsets.symmetric(horizontal: 20),
        itemCount: filters.length,
        separatorBuilder: (_, _) => const SizedBox(width: 8),
        itemBuilder: (context, index) {
          final label = filters[index];
          final selected = label == value;
          return ChoiceChip(
            label: Text(label),
            selected: selected,
            showCheckmark: false,
            labelStyle: TextStyle(fontFamily: _C.sans, fontSize: 13, fontWeight: FontWeight.w600, color: selected ? _C.white : _C.ink),
            selectedColor: _C.rose,
            backgroundColor: _C.white,
            side: BorderSide(color: selected ? _C.rose : _C.line),
            onSelected: (_) => onChanged(label),
          );
        },
      ),
    );
  }
}

class _Featured extends StatelessWidget {
  const _Featured({required this.filter, required this.open});
  final String filter;
  final VoidCallback Function(String id) open;

  @override
  Widget build(BuildContext context) {
    final cards = switch (filter) {
      'Health' => [
        _card('doctors', 'Women Doctors', 'Clinical care with women doctors.', 'assets/marketing/doctor.png', const Alignment(0, -0.2), true, 1.55),
        _card('fitness', 'Fitness', 'Strength and wellness programs.', 'assets/marketing/fitness.jpg', Alignment.center, false),
      ],
      'Legal' => [
        _card('lawyers', 'Legal Guidance', 'Counsel from women lawyers.', 'assets/marketing/lawyer.png', const Alignment(0.15, -0.35), true, 1.35),
      ],
      'Wellness' => [
        _card('fitness', 'Fitness', 'Trainers and classes.', 'assets/marketing/fitness.jpg', Alignment.center, true),
        _card('glow', 'Glow Space', 'Salon and self-care.', 'assets/marketing/beauty.jpg', const Alignment(0, -0.2), false),
        _card('martial', 'Martial Arts', 'Self-defense centres.', 'assets/marketing/self-defense.jpg', const Alignment(0, -0.1), false),
      ],
      'Growth' => [
        _card('business', 'Business', 'Submit a proposal for review.', 'assets/marketing/networking.jpg', Alignment.center, true),
        _card('events', 'Events', 'Workshops and gatherings.', 'assets/marketing/community.jpg', Alignment.center, false),
      ],
      _ => [
        _card('doctors', 'Women Doctors', 'Clinical care with women doctors.', 'assets/marketing/doctor.png', const Alignment(0, -0.2), true, 1.55),
        _card('lawyers', 'Legal Guidance', 'Counsel from women lawyers.', 'assets/marketing/lawyer.png', const Alignment(0.15, -0.35), true, 1.35),
        _card('fitness', 'Fitness', 'Trainers and classes.', 'assets/marketing/fitness.jpg', Alignment.center, false),
        _card('glow', 'Glow Space', 'Salon and self-care.', 'assets/marketing/beauty.jpg', const Alignment(0, -0.2), false),
      ],
    };
    final wide = cards.where((card) => card.wide).toList();
    final compact = cards.where((card) => !card.wide).toList();
    return AnimatedSwitcher(
      duration: const Duration(milliseconds: 280),
      switchInCurve: Curves.easeOutCubic,
      switchOutCurve: Curves.easeInCubic,
      child: Column(
        key: ValueKey(filter),
        children: [
          for (final card in wide) ...[
            _FeatureCard(card: card, onTap: open(card.id), height: 168),
            const SizedBox(height: 12),
          ],
          if (compact.isNotEmpty)
            Row(
              children: [
                for (var i = 0; i < compact.length; i++) ...[
                  if (i > 0) const SizedBox(width: 12),
                  Expanded(child: _FeatureCard(card: cardAt(compact, i), onTap: open(compact[i].id), height: 168)),
                ],
              ],
            ),
        ],
      ),
    );
  }

  _FeatureData cardAt(List<_FeatureData> items, int index) => items[index];

  _FeatureData _card(String id, String title, String body, String asset, Alignment align, bool wide, [double scale = 1]) {
    return _FeatureData(id: id, title: title, body: body, asset: asset, align: align, wide: wide, scale: scale);
  }
}

class _FeatureData {
  const _FeatureData({required this.id, required this.title, required this.body, required this.asset, required this.align, required this.wide, this.scale = 1});
  final String id;
  final String title;
  final String body;
  final String asset;
  final Alignment align;
  final bool wide;
  final double scale;
}

class _FeatureCard extends StatelessWidget {
  const _FeatureCard({required this.card, required this.onTap, required this.height});
  final _FeatureData card;
  final VoidCallback onTap;
  final double height;

  @override
  Widget build(BuildContext context) {
    return _Press(
      onTap: onTap,
      child: ClipRRect(
        borderRadius: BorderRadius.circular(18),
        child: SizedBox(
          height: height,
          width: double.infinity,
          child: Stack(
            fit: StackFit.expand,
            children: [
              Transform.scale(
                scale: card.scale,
                alignment: card.align,
                child: Image.asset(card.asset, fit: BoxFit.cover, alignment: card.align, filterQuality: FilterQuality.medium),
              ),
              const DecoratedBox(
                decoration: BoxDecoration(
                  gradient: LinearGradient(begin: Alignment.topCenter, end: Alignment.bottomCenter, colors: [Color(0x000F172A), Color(0xCC0F172A)], stops: [0.45, 1]),
                ),
              ),
              Padding(
                padding: const EdgeInsets.all(14),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  mainAxisAlignment: MainAxisAlignment.end,
                  children: [
                    Text(card.title, style: const TextStyle(fontFamily: _C.sans, fontSize: 17, fontWeight: FontWeight.w700, color: _C.white)),
                    const SizedBox(height: 2),
                    Row(
                      children: [
                        Expanded(child: Text(card.body, maxLines: 2, overflow: TextOverflow.ellipsis, style: const TextStyle(fontFamily: _C.sans, fontSize: 12, color: Color(0xFFE2E8F0)))),
                        const Icon(Icons.arrow_forward_rounded, color: _C.white, size: 18),
                      ],
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _EventsBlock extends StatelessWidget {
  const _EventsBlock({required this.loading, required this.failed, required this.event, required this.onOpen, required this.onBrowse});
  final bool loading;
  final bool failed;
  final Map<String, dynamic>? event;
  final VoidCallback onOpen;
  final VoidCallback onBrowse;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.fromLTRB(20, 28, 20, 0),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              const Expanded(child: Text('Upcoming Events & Workshops', style: _Type.section)),
              TextButton(onPressed: onBrowse, child: const Text('View all', style: TextStyle(fontFamily: _C.sans, fontWeight: FontWeight.w700, color: _C.rose))),
            ],
          ),
          const SizedBox(height: 8),
          if (loading)
            const Padding(padding: EdgeInsets.symmetric(vertical: 24), child: Center(child: CircularProgressIndicator(color: _C.rose)))
          else if (failed || event == null)
            Text(failed ? 'Events could not be loaded.' : 'No upcoming events are published right now.', style: _Type.body)
          else
            _EventCard(event: event!, onOpen: onOpen),
        ],
      ),
    );
  }
}

class _EventCard extends StatelessWidget {
  const _EventCard({required this.event, required this.onOpen});
  final Map<String, dynamic> event;
  final VoidCallback onOpen;

  @override
  Widget build(BuildContext context) {
    final name = '${event['name'] ?? event['title'] ?? 'Event'}';
    final when = '${event['eventDate'] ?? ''}'.trim();
    final format = '${event['eventFormat'] ?? ''}'.toUpperCase();
    final venue = '${event['venue'] ?? event['locationText'] ?? ''}'.trim();
    final place = format == 'ONLINE' ? 'Online' : (venue.isEmpty ? 'Venue not listed' : venue);
    final free = event['free'] == true;
    final fee = event['entryFee'] ?? event['fee'];
    final feeNum = fee is num ? fee : num.tryParse('$fee');
    final price = free || (feeNum != null && feeNum <= 0) ? 'Free' : (feeNum == null ? 'Price on request' : '₹${feeNum.toString()}');
    return _Press(
      onTap: onOpen,
      child: Container(
        decoration: BoxDecoration(color: _C.white, borderRadius: BorderRadius.circular(18), border: Border.all(color: _C.line)),
        clipBehavior: Clip.antiAlias,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            SizedBox(
              height: 150,
              width: double.infinity,
              child: Image.asset('assets/marketing/community.jpg', fit: BoxFit.cover, alignment: const Alignment(0, -0.1)),
            ),
            Padding(
              padding: const EdgeInsets.all(14),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(name, style: _Type.component),
                  const SizedBox(height: 6),
                  Text('${when.isEmpty ? 'Date to be announced' : when} · $place', style: _Type.support),
                  const SizedBox(height: 4),
                  Text(price, style: const TextStyle(fontFamily: _C.sans, fontSize: 13, fontWeight: FontWeight.w700, color: _C.rose)),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _Launchpad extends StatelessWidget {
  const _Launchpad({required this.onStart});
  final VoidCallback onStart;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.fromLTRB(20, 28, 20, 0),
      child: ClipRRect(
        borderRadius: BorderRadius.circular(22),
        child: Container(
          decoration: const BoxDecoration(
            gradient: LinearGradient(begin: Alignment.topLeft, end: Alignment.bottomRight, colors: [_C.wine, Color(0xFF9F1239), _C.rose]),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              SizedBox(
                height: 160,
                width: double.infinity,
                child: Image.asset('assets/marketing/networking.jpg', fit: BoxFit.cover, alignment: const Alignment(0, -0.1)),
              ),
              Padding(
                padding: const EdgeInsets.fromLTRB(18, 16, 18, 18),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Text('Entrepreneurs Launchpad', style: TextStyle(fontFamily: _C.serif, fontSize: 26, height: 1.1, fontWeight: FontWeight.w700, color: _C.white)),
                    const SizedBox(height: 8),
                    const Text('Present your business proposal for administrator review.', style: TextStyle(fontFamily: _C.sans, fontSize: 14, height: 1.4, color: Color(0xFFFFE4E6))),
                    const SizedBox(height: 14),
                    _Press(
                      onTap: onStart,
                      child: Container(
                        height: 46,
                        padding: const EdgeInsets.symmetric(horizontal: 16),
                        decoration: BoxDecoration(color: _C.white, borderRadius: BorderRadius.circular(16)),
                        child: const Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            Text('Start a Proposal', style: TextStyle(fontFamily: _C.sans, fontSize: 15, fontWeight: FontWeight.w700, color: _C.wine)),
                            SizedBox(width: 6),
                            Icon(Icons.arrow_forward_rounded, color: _C.wine, size: 18),
                          ],
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _Promise extends StatelessWidget {
  const _Promise();

  @override
  Widget build(BuildContext context) {
    const values = [
      (Icons.shield_outlined, 'Safety', 'Support for a more confident day.'),
      (Icons.favorite_border, 'Dignity', 'Respect in every interaction.'),
      (Icons.lock_outline, 'Privacy', 'Your choices stay yours.'),
      (Icons.accessibility_new_outlined, 'Accessibility', 'Support that is easier to reach.'),
      (Icons.auto_awesome_outlined, 'Confidence', 'Room to build strength.'),
      (Icons.trending_up_rounded, 'Opportunity', 'Space for work and growth.'),
    ];
    return Padding(
      padding: const EdgeInsets.fromLTRB(20, 28, 20, 0),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Text('Our Promise to Every Woman', style: _Type.section),
          const SizedBox(height: 8),
          const Text('These are brand principles, not guarantees of an outcome.', style: _Type.support),
          const SizedBox(height: 14),
          const Text('Her Life. Her Choices. Her Future.', style: TextStyle(fontFamily: _C.serif, fontSize: 20, fontStyle: FontStyle.italic, color: _C.rose)),
          const SizedBox(height: 14),
          for (final value in values)
            Padding(
              padding: const EdgeInsets.only(bottom: 10),
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Icon(value.$1, color: _C.gold, size: 20),
                  const SizedBox(width: 10),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(value.$2, style: _Type.component),
                        Text(value.$3, style: _Type.support),
                      ],
                    ),
                  ),
                ],
              ),
            ),
        ],
      ),
    );
  }
}

class _Plan extends StatelessWidget {
  const _Plan({required this.selected, required this.onToggle});
  final Set<String> selected;
  final ValueChanged<String> onToggle;

  @override
  Widget build(BuildContext context) {
    const chips = [
      ('defense', 'Self-Defense'),
      ('legal', 'Legal Help'),
      ('doctors', 'Women Doctors'),
      ('fitness', 'Fitness'),
      ('glow', 'Salon & Self-Care'),
      ('events', 'Women Events'),
      ('business', 'Business'),
    ];
    return Padding(
      padding: const EdgeInsets.fromLTRB(20, 18, 20, 0),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Text('Weave Your Protection Plan', style: _Type.section),
          const SizedBox(height: 8),
          const Text('A personal shortlist saved on this device. It does not start an emergency response.', style: _Type.body),
          const SizedBox(height: 12),
          Wrap(
            spacing: 8,
            runSpacing: 8,
            children: [
              for (final chip in chips)
                FilterChip(
                  label: Text(chip.$2),
                  selected: selected.contains(chip.$1),
                  showCheckmark: true,
                  checkmarkColor: _C.white,
                  labelStyle: TextStyle(fontFamily: _C.sans, fontSize: 13, fontWeight: FontWeight.w600, color: selected.contains(chip.$1) ? _C.white : _C.ink),
                  selectedColor: _C.rose,
                  backgroundColor: _C.white,
                  side: BorderSide(color: selected.contains(chip.$1) ? _C.rose : _C.roseLine),
                  onSelected: (_) => onToggle(chip.$1),
                ),
            ],
          ),
        ],
      ),
    );
  }
}

class _PartnerInvite extends StatelessWidget {
  const _PartnerInvite({required this.onRegister});
  final VoidCallback onRegister;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.fromLTRB(20, 28, 20, 0),
      child: Container(
        padding: const EdgeInsets.all(16),
        decoration: BoxDecoration(color: _C.soft, borderRadius: BorderRadius.circular(20), border: Border.all(color: _C.roseLine)),
        child: Row(
          children: [
            const _Logo(height: 48),
            const SizedBox(width: 12),
            const Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text('Join as a Partner', style: _Type.component),
                  SizedBox(height: 4),
                  Text('Bring your expertise to the Fight D Fear ecosystem.', style: _Type.support),
                ],
              ),
            ),
            _Press(
              onTap: onRegister,
              child: Container(
                height: 40,
                padding: const EdgeInsets.symmetric(horizontal: 12),
                alignment: Alignment.center,
                decoration: BoxDecoration(color: _C.rose, borderRadius: BorderRadius.circular(14)),
                child: const Text('Register', style: TextStyle(fontFamily: _C.sans, fontSize: 13, fontWeight: FontWeight.w700, color: _C.white)),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _Helplines extends StatelessWidget {
  const _Helplines();

  @override
  Widget build(BuildContext context) {
    return const Padding(
      padding: EdgeInsets.fromLTRB(20, 20, 20, 0),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text('Helplines', style: _Type.component),
          SizedBox(height: 6),
          Text('112 Emergency · 1091 Women.', style: _Type.body),
          SizedBox(height: 4),
          Text('Emergency SOS is not active in this release. This screen does not place a call or share your location.', style: _Type.support),
        ],
      ),
    );
  }
}

class _BottomNav extends StatelessWidget {
  const _BottomNav({required this.index, required this.onTap});
  final int index;
  final ValueChanged<int> onTap;

  @override
  Widget build(BuildContext context) {
    const items = [
      (Icons.home_outlined, Icons.home_rounded, 'Home'),
      (Icons.grid_view_outlined, Icons.grid_view_rounded, 'Services'),
      (Icons.calendar_month_outlined, Icons.calendar_month_rounded, 'Bookings'),
      (Icons.person_outline_rounded, Icons.person_rounded, 'Profile'),
    ];
    final reduce = MediaQuery.disableAnimationsOf(context);
    return DecoratedBox(
      decoration: const BoxDecoration(color: _C.white, border: Border(top: BorderSide(color: _C.line))),
      child: SafeArea(
        top: false,
        child: SizedBox(
          height: 64,
          child: Row(
            children: [
              for (var i = 0; i < items.length; i++)
                Expanded(
                  child: InkWell(
                    onTap: () => onTap(i),
                    child: Column(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        AnimatedContainer(
                          duration: reduce ? Duration.zero : const Duration(milliseconds: 180),
                          curve: Curves.easeOutCubic,
                          width: index == i ? 16 : 0,
                          height: 3,
                          margin: const EdgeInsets.only(bottom: 6),
                          decoration: BoxDecoration(color: _C.rose, borderRadius: BorderRadius.circular(2)),
                        ),
                        Icon(index == i ? items[i].$2 : items[i].$1, size: 24, color: index == i ? _C.rose : _C.muted),
                        const SizedBox(height: 2),
                        Text(items[i].$3, style: _Type.nav.copyWith(color: index == i ? _C.rose : _C.muted)),
                      ],
                    ),
                  ),
                ),
            ],
          ),
        ),
      ),
    );
  }
}

class _Press extends StatefulWidget {
  const _Press({required this.child, required this.onTap});
  final Widget child;
  final VoidCallback onTap;

  @override
  State<_Press> createState() => _PressState();
}

class _PressState extends State<_Press> {
  bool _down = false;

  @override
  Widget build(BuildContext context) {
    final reduce = MediaQuery.disableAnimationsOf(context);
    return GestureDetector(
      onTapDown: (_) => setState(() => _down = true),
      onTapCancel: () => setState(() => _down = false),
      onTapUp: (_) => setState(() => _down = false),
      onTap: widget.onTap,
      child: AnimatedScale(
        scale: !reduce && _down ? 0.97 : 1,
        duration: const Duration(milliseconds: 140),
        curve: Curves.easeOutCubic,
        child: widget.child,
      ),
    );
  }
}
