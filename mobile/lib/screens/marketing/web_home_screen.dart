import 'dart:async';

import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../../services/auth_state.dart';
import '../auth/login_screen.dart';
import '../auth/register_screen.dart';
import '../doctors/doctor_portal_login_screen.dart';
import '../doctors/women_doctors_screen.dart';
import '../entrepreneur/entrepreneur_portal_login_screen.dart';
import '../events/event_host_portal_login_screen.dart';
import '../events/women_events_screen.dart';
import '../fitness/fitness_trainer_portal_login_screen.dart';
import '../fitness/fitness_wellness_screen.dart';
import '../glow/glow_provider_login_screen.dart';
import '../glow/glow_space_screen.dart';
import '../investor/investor_portal_login_screen.dart';
import '../martial_arts/martial_arts_centre_login_screen.dart';
import '../martial_arts/martial_arts_screen.dart';
import '../marketplace/women_lawyer_portal_login_screen.dart';
import '../user/user_dashboard_screen.dart';

/// Public homepage matching the current marketing website on a phone.
class WebHomeScreen extends StatefulWidget {
  const WebHomeScreen({super.key});

  @override
  State<WebHomeScreen> createState() => _WebHomeScreenState();
}

class _WebHomeScreenState extends State<WebHomeScreen> with SingleTickerProviderStateMixin {
  static const _wine = Color(0xFF5E1B3C);
  static const _rose = Color(0xFFE4506E);
  static const _coral = Color(0xFFF2707A);
  static const _cream = Color(0xFFFFF8F7);
  static const _muted = Color(0xFF7A6470);
  static const _gold = Color(0xFFD9A066);
  static const _planKey = 'fdf.protectionPlan';

  final _scroll = ScrollController();
  final _androidKey = GlobalKey();
  late final AnimationController _ticker;
  Timer? _slides;
  int _slide = 0;
  Set<String> _plan = {};

  static const _slideCopy = [
    "Women's Safety & Empowerment Platform",
    'Healthcare, legal guidance and wellness designed around women.',
    'Build confidence, stay active and grow with a supportive community.',
  ];

  @override
  void initState() {
    super.initState();
    _ticker = AnimationController(vsync: this, duration: const Duration(seconds: 28))..repeat();
    _loadPlan();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      if (MediaQuery.disableAnimationsOf(context)) return;
      _slides = Timer.periodic(const Duration(seconds: 5), (_) {
        if (!mounted) return;
        setState(() => _slide = (_slide + 1) % _slideCopy.length);
      });
    });
  }

  Future<void> _loadPlan() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final raw = prefs.getStringList(_planKey) ?? const [];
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

  @override
  void dispose() {
    _slides?.cancel();
    _ticker.dispose();
    _scroll.dispose();
    super.dispose();
  }

  void _push(Widget screen) {
    Navigator.of(context).push(MaterialPageRoute(builder: (_) => screen));
  }

  void _account() {
    final auth = context.read<AuthState>();
    if (auth.loggedIn) {
      _push(const UserDashboardScreen());
    } else {
      _push(const LoginScreen());
    }
  }

  @override
  Widget build(BuildContext context) {
    final loggedIn = context.watch<AuthState>().loggedIn;
    return Scaffold(
      backgroundColor: _cream,
      drawer: _menu(loggedIn),
      body: SafeArea(
        child: CustomScrollView(
          controller: _scroll,
          slivers: [
            SliverToBoxAdapter(child: _nav(loggedIn)),
            SliverToBoxAdapter(child: _hero()),
            SliverToBoxAdapter(child: _ecosystem()),
            SliverToBoxAdapter(child: _promise()),
            SliverToBoxAdapter(child: _tickerBand()),
            SliverToBoxAdapter(child: _events()),
            SliverToBoxAdapter(child: _launchpad()),
            SliverToBoxAdapter(child: _protection()),
            SliverToBoxAdapter(child: _android()),
            SliverToBoxAdapter(child: _footer()),
          ],
        ),
      ),
    );
  }

  Widget _nav(bool loggedIn) {
    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 8, 12, 4),
      child: Row(
        children: [
          ClipRRect(
            borderRadius: BorderRadius.circular(8),
            child: Image.asset('assets/marketing/logo.png', width: 36, height: 36, fit: BoxFit.cover),
          ),
          const SizedBox(width: 8),
          const Expanded(
            child: Text('Fight D Fear', style: TextStyle(fontFamily: 'Playfair Display', color: _wine, fontSize: 18)),
          ),
          if (loggedIn)
            TextButton(
              onPressed: _account,
              child: const Text('Dashboard', style: TextStyle(fontFamily: 'Outfit', color: _wine)),
            ),
          Builder(
            builder: (context) => Material(
              color: Colors.white,
              shape: const CircleBorder(side: BorderSide(color: Color(0x22E4506E))),
              child: IconButton(
                onPressed: () => Scaffold.of(context).openDrawer(),
                icon: const Icon(Icons.menu, color: _wine),
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _menu(bool loggedIn) {
    return Drawer(
      backgroundColor: _cream,
      child: SafeArea(
        child: ListView(
          padding: const EdgeInsets.all(16),
          children: [
            const Text('Fight D Fear', style: TextStyle(fontFamily: 'Playfair Display', fontSize: 28, color: _wine)),
            const SizedBox(height: 12),
            _drawerLink('Home', () => Navigator.pop(context)),
            _drawerLink('Women Doctors', () { Navigator.pop(context); _push(const WomenDoctorsScreen()); }),
            _drawerLink('Sign In', () { Navigator.pop(context); _push(const LoginScreen()); }),
            _drawerLink('Sign Up', () { Navigator.pop(context); _push(const RegisterScreen()); }),
            _drawerLink(loggedIn ? 'Dashboard' : 'Join as Partner', () {
              Navigator.pop(context);
              if (loggedIn) {
                _push(const UserDashboardScreen());
              } else {
                _partners();
              }
            }),
          ],
        ),
      ),
    );
  }

  Widget _drawerLink(String label, VoidCallback onTap) {
    return ListTile(contentPadding: EdgeInsets.zero, title: Text(label, style: const TextStyle(fontFamily: 'Outfit', color: _wine)), onTap: onTap);
  }

  void _partners() {
    showModalBottomSheet<void>(
      context: context,
      showDragHandle: true,
      builder: (ctx) => SafeArea(
        child: ListView(
          shrinkWrap: true,
          children: [
            const ListTile(title: Text('Join as a professional', style: TextStyle(fontFamily: 'Playfair Display', fontSize: 22, color: _wine))),
            _partnerTile(ctx, 'Register as Doctor', const DoctorPortalLoginScreen(startRegister: true)),
            _partnerTile(ctx, 'Register as Lawyer', const WomenLawyerPortalLoginScreen(startRegister: true)),
            _partnerTile(ctx, 'Register as Fitness Trainer', const FitnessTrainerPortalLoginScreen(startRegister: true)),
            _partnerTile(ctx, 'Register as Provider', const GlowProviderLoginScreen(startRegister: true)),
            _partnerTile(ctx, 'Register Centre', const MartialArtsCentreLoginScreen(startRegister: true)),
            _partnerTile(ctx, 'Register as Host', const EventHostPortalLoginScreen(startRegister: true)),
            _partnerTile(ctx, 'Register as Entrepreneur', const EntrepreneurPortalLoginScreen(startRegister: true)),
            _partnerTile(ctx, 'Register as Investor', const InvestorPortalLoginScreen(startRegister: true)),
          ],
        ),
      ),
    );
  }

  Widget _partnerTile(BuildContext ctx, String label, Widget screen) {
    return ListTile(
      title: Text(label, style: const TextStyle(fontFamily: 'Outfit')),
      trailing: const Icon(Icons.arrow_forward, size: 16, color: _rose),
      onTap: () {
        Navigator.pop(ctx);
        _push(screen);
      },
    );
  }

  Widget _hero() {
    return SizedBox(
      height: 430,
      child: Stack(
        children: [
          const Positioned.fill(child: CustomPaint(painter: _SilkPainter())),
          Padding(
            padding: const EdgeInsets.fromLTRB(24, 28, 24, 20),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                  decoration: BoxDecoration(color: Colors.white.withValues(alpha: .75), borderRadius: BorderRadius.circular(999), border: Border.all(color: const Color(0x1A5E1B3C))),
                  child: const Text('SAFETY  ·  WELLNESS  ·  GROWTH', style: TextStyle(fontFamily: 'Outfit', fontSize: 11, letterSpacing: 1.2, color: _rose)),
                ),
                const SizedBox(height: 16),
                const Text('FightDFear', style: TextStyle(fontFamily: 'Playfair Display', fontSize: 46, height: 1, color: _wine)),
                const SizedBox(height: 12),
                AnimatedSwitcher(
                  duration: const Duration(milliseconds: 400),
                  child: Text(_slideCopy[_slide], key: ValueKey(_slide), style: const TextStyle(fontFamily: 'Outfit', fontSize: 16, height: 1.4, color: Color(0xFF3A1F2E))),
                ),
                const Spacer(),
                Row(
                  children: [
                    _pill('Explore Services', () => _push(const WomenDoctorsScreen()), filled: true),
                    const SizedBox(width: 8),
                    _pill('Join as Partner', _partners, filled: false),
                  ],
                ),
                const SizedBox(height: 14),
                Row(
                  children: List.generate(_slideCopy.length, (index) {
                    final on = index == _slide;
                    return Container(
                      width: on ? 18 : 7,
                      height: 7,
                      margin: const EdgeInsets.only(right: 6),
                      decoration: BoxDecoration(color: on ? _rose : _gold, borderRadius: BorderRadius.circular(99)),
                    );
                  }),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _pill(String label, VoidCallback onTap, {required bool filled}) {
    return Expanded(
      child: Material(
        color: filled ? Colors.transparent : Colors.white,
        elevation: 0,
        shape: const StadiumBorder(side: BorderSide(color: Color(0x33E4506E))),
        clipBehavior: Clip.antiAlias,
        child: InkWell(
          onTap: onTap,
          child: Ink(
            decoration: filled ? const BoxDecoration(gradient: LinearGradient(colors: [_coral, _rose])) : const BoxDecoration(color: Colors.white),
            child: Padding(
              padding: const EdgeInsets.symmetric(vertical: 12),
              child: Text(label, textAlign: TextAlign.center, style: TextStyle(fontFamily: 'Outfit', fontWeight: FontWeight.w600, color: filled ? Colors.white : _rose)),
            ),
          ),
        ),
      ),
    );
  }

  Widget _ecosystem() {
    const cards = [
      ('assets/marketing/self-defense.jpg', 'Self-Defense', 'Build confidence with structured training.'),
      ('assets/marketing/fitness.jpg', 'Fitness & Wellness', 'Train with women-focused coaches.'),
      ('assets/marketing/doctor.png', 'Women Doctors', 'Book care with verified women doctors.'),
      ('assets/marketing/beauty.jpg', 'Glow Space', 'Reserve beauty and self-care services.'),
      ('assets/marketing/community.jpg', 'Women Events', 'Workshops and community gatherings.'),
      ('assets/marketing/networking.jpg', 'Entrepreneurs', 'Register and present a business proposal.'),
    ];
    return _section(
      'Our Ecosystem of Care & Protection',
      SizedBox(
        height: 250,
        child: ListView.separated(
          scrollDirection: Axis.horizontal,
          padding: const EdgeInsets.symmetric(horizontal: 20),
          itemCount: cards.length,
          separatorBuilder: (_, _) => const SizedBox(width: 12),
          itemBuilder: (_, index) {
            final card = cards[index];
            return SizedBox(
              width: 220,
              child: Material(
                color: Colors.white,
                borderRadius: BorderRadius.circular(20),
                clipBehavior: Clip.antiAlias,
                child: InkWell(
                  onTap: () => _openCard(index),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Image.asset(card.$1, height: 140, width: 220, fit: BoxFit.cover),
                      Padding(
                        padding: const EdgeInsets.all(12),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(card.$2, style: const TextStyle(fontFamily: 'Playfair Display', fontSize: 18, color: _wine)),
                            const SizedBox(height: 4),
                            Text(card.$3, style: const TextStyle(fontFamily: 'Outfit', fontSize: 13, color: _muted)),
                          ],
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            );
          },
        ),
      ),
    );
  }

  void _openCard(int index) {
    switch (index) {
      case 0:
        _push(const MartialArtsScreen());
      case 1:
        _push(const FitnessWellnessScreen());
      case 2:
        _push(const WomenDoctorsScreen());
      case 3:
        _push(const GlowSpaceScreen());
      case 4:
        _push(const WomenEventsScreen());
      default:
        _push(const EntrepreneurPortalLoginScreen(startRegister: true));
    }
  }

  Widget _promise() {
    const values = ['Safety', 'Dignity', 'Privacy', 'Accessibility', 'Confidence', 'Opportunity'];
    return Padding(
      padding: const EdgeInsets.fromLTRB(24, 8, 24, 8),
      child: Column(
        children: [
          const Text('THE HEART OF FIGHT D FEAR', style: TextStyle(fontFamily: 'Outfit', letterSpacing: 1.4, fontSize: 11, color: _rose)),
          const SizedBox(height: 8),
          const Text('Our Promise to Every Woman', textAlign: TextAlign.center, style: TextStyle(fontFamily: 'Playfair Display', fontSize: 30, color: _wine)),
          const SizedBox(height: 12),
          const Text('She deserves to feel safe.', textAlign: TextAlign.center, style: TextStyle(fontFamily: 'Playfair Display', fontSize: 22, color: _wine)),
          const Text('To dream without fear.', textAlign: TextAlign.center, style: TextStyle(fontFamily: 'Playfair Display', fontSize: 20, fontStyle: FontStyle.italic, color: _rose)),
          const Text('To live without limits.', textAlign: TextAlign.center, style: TextStyle(fontFamily: 'Playfair Display', fontSize: 22, color: _wine)),
          const SizedBox(height: 10),
          const Text(
            'We believe every woman deserves dignity, access to professional support, the confidence to make her own choices and the opportunity to build her own future.',
            textAlign: TextAlign.center,
            style: TextStyle(fontFamily: 'Outfit', height: 1.45, color: _muted),
          ),
          const SizedBox(height: 12),
          Wrap(
            alignment: WrapAlignment.center,
            spacing: 8,
            runSpacing: 8,
            children: values.map((value) => Chip(label: Text(value, style: const TextStyle(fontFamily: 'Outfit', color: _wine)), backgroundColor: Colors.white, side: const BorderSide(color: Color(0x33D9A066)))).toList(),
          ),
          const SizedBox(height: 12),
          const Text('Her Life. Her Choices. Her Future.', textAlign: TextAlign.center, style: TextStyle(fontFamily: 'Playfair Display', fontSize: 18, color: _wine)),
        ],
      ),
    );
  }

  Widget _tickerBand() {
    const words = ['Empowerment', 'Safety', 'Self-Defense', 'Community', 'Support', 'Wellness', 'Confidence', 'Independence'];
    final line = '${words.join('    ·    ')}    ·    ';
    return Container(
      height: 46,
      margin: const EdgeInsets.only(top: 16),
      decoration: const BoxDecoration(gradient: LinearGradient(colors: [Color(0xFF3E0F27), Color(0xFF5E1B3C), Color(0xFF7B2A4E)])),
      clipBehavior: Clip.hardEdge,
      child: AnimatedBuilder(
        animation: _ticker,
        builder: (_, _) {
          return OverflowBox(
            alignment: Alignment.centerLeft,
            maxWidth: 4000,
            child: Transform.translate(
              offset: Offset(-_ticker.value * 1400, 0),
              child: Text('$line$line', style: const TextStyle(fontFamily: 'Outfit', color: Colors.white, fontSize: 14, letterSpacing: .4)),
            ),
          );
        },
      ),
    );
  }

  Widget _events() {
    return _section(
      'Upcoming Events & Workshops',
      Column(
        children: [
          ClipRRect(borderRadius: BorderRadius.circular(20), child: Image.asset('assets/marketing/community.jpg', height: 160, width: double.infinity, fit: BoxFit.cover)),
          const SizedBox(height: 10),
          const Text('See upcoming dates on Women Events. Demo listings are not shown as scheduled public events.', textAlign: TextAlign.center, style: TextStyle(fontFamily: 'Outfit', color: _muted)),
          TextButton(onPressed: () => _push(const WomenEventsScreen()), child: const Text('Browse events', style: TextStyle(fontFamily: 'Outfit', color: _rose))),
        ],
      ),
    );
  }

  Widget _launchpad() {
    return Container(
      margin: const EdgeInsets.fromLTRB(16, 8, 16, 8),
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(borderRadius: BorderRadius.circular(24), gradient: const LinearGradient(colors: [Color(0xFF3E0F27), Color(0xFF7B2A4E)])),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Text('Entrepreneurs Launchpad', style: TextStyle(fontFamily: 'Playfair Display', fontSize: 28, color: Colors.white)),
          const SizedBox(height: 8),
          const Text('Present a business proposal for administrator review. Investor identities stay private.', style: TextStyle(fontFamily: 'Outfit', color: Color(0xFFF9D6DC), height: 1.4)),
          const SizedBox(height: 14),
          FilledButton(
            style: FilledButton.styleFrom(backgroundColor: Colors.white, foregroundColor: _wine),
            onPressed: () => _push(const EntrepreneurPortalLoginScreen(startRegister: true)),
            child: const Text('Start a proposal', style: TextStyle(fontFamily: 'Outfit')),
          ),
        ],
      ),
    );
  }

  Widget _protection() {
    const chips = ['Self-Defense', 'Legal Help', 'Women Doctors', 'Fitness', 'Salon & Self-Care', 'Women Events'];
    return _section(
      'Weave Your Protection Plan',
      Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Text('A personal shortlist saved on this phone. It does not activate an emergency service.', style: TextStyle(fontFamily: 'Outfit', color: _muted)),
          const SizedBox(height: 10),
          Wrap(
            spacing: 8,
            runSpacing: 8,
            children: chips.map((chip) {
              final on = _plan.contains(chip);
              return FilterChip(
                label: Text(chip, style: const TextStyle(fontFamily: 'Outfit')),
                selected: on,
                selectedColor: const Color(0xFFF9D6DC),
                checkmarkColor: _wine,
                onSelected: (_) => _togglePlan(chip),
              );
            }).toList(),
          ),
        ],
      ),
    );
  }

  Widget _android() {
    return Padding(
      key: _androidKey,
      padding: const EdgeInsets.fromLTRB(24, 8, 24, 8),
      child: const Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text('You are in the Fight D Fear app', style: TextStyle(fontFamily: 'Playfair Display', fontSize: 26, color: _wine)),
          SizedBox(height: 6),
          Text('Helplines: 112 Emergency · 1091 Women. Emergency SOS is not active in this release.', style: TextStyle(fontFamily: 'Outfit', color: _muted, height: 1.4)),
        ],
      ),
    );
  }

  Widget _footer() {
    return Container(
      width: double.infinity,
      margin: const EdgeInsets.only(top: 12),
      padding: const EdgeInsets.fromLTRB(24, 22, 24, 28),
      color: const Color(0xFFFDF0F1),
      child: const Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text('FightDFear', style: TextStyle(fontFamily: 'Playfair Display', fontSize: 22, color: _wine)),
          SizedBox(height: 4),
          Text('Empowering Every Woman', style: TextStyle(fontFamily: 'Outfit', color: _muted)),
          SizedBox(height: 8),
          Text('Doctors · Lawyers · Fitness · Glow Space · Events', style: TextStyle(fontFamily: 'Outfit', color: _wine)),
        ],
      ),
    );
  }

  Widget _section(String title, Widget child) {
    return Padding(
      padding: const EdgeInsets.fromLTRB(0, 18, 0, 8),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(20, 0, 20, 12),
            child: Text(title, style: const TextStyle(fontFamily: 'Playfair Display', fontSize: 28, height: 1.15, color: _wine)),
          ),
          child,
        ],
      ),
    );
  }
}

class _SilkPainter extends CustomPainter {
  const _SilkPainter();

  @override
  void paint(Canvas canvas, Size size) {
    canvas.drawRect(Offset.zero & size, Paint()..color = const Color(0xFFFFF6F7));
    void band(double y, Color color, double amplitude) {
      final path = Path()..moveTo(0, y);
      path.cubicTo(size.width * .25, y - amplitude, size.width * .55, y + amplitude, size.width, y - amplitude * .35);
      path.lineTo(size.width, size.height);
      path.lineTo(0, size.height);
      path.close();
      canvas.drawPath(path, Paint()..color = color);
    }
    band(size.height * .18, const Color(0x55F9D6DC), 36);
    band(size.height * .34, const Color(0x66F2707A), 48);
    band(size.height * .52, const Color(0x33E4506E), 40);
    final gold = Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1.4
      ..color = const Color(0x99D9A066);
    final line = Path()
      ..moveTo(0, size.height * .22)
      ..cubicTo(size.width * .3, size.height * .08, size.width * .6, size.height * .4, size.width, size.height * .16);
    canvas.drawPath(line, gold);
    final bead = Paint()..color = const Color(0xFFD9A066);
    canvas.drawCircle(Offset(size.width * .18, size.height * .12), 4, bead);
    canvas.drawCircle(Offset(size.width * .42, size.height * .2), 3, bead);
    canvas.drawCircle(Offset(size.width * .72, size.height * .1), 5, bead);
    canvas.drawCircle(Offset(size.width * .88, size.height * .28), 3, bead);
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}
