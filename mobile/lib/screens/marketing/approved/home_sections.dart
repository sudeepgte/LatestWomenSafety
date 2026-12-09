import 'package:flutter/material.dart';

import 'home_art.dart';
import 'home_palette.dart';

class HomeBrandHeader extends StatelessWidget {
  const HomeBrandHeader({super.key, required this.onNotifications, required this.onProfile});

  final VoidCallback onNotifications;
  final VoidCallback onProfile;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 6, 8, 4),
      child: SizedBox(
        height: 64,
        child: Row(
          children: [
            ClipRRect(
              borderRadius: BorderRadius.circular(10),
              child: Image.asset('assets/marketing/logo.png', width: 36, height: 36, fit: BoxFit.cover),
            ),
            const SizedBox(width: 10),
            const Expanded(
              child: Column(
                mainAxisAlignment: MainAxisAlignment.center,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    'Fight D Fear',
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(fontFamily: HomePalette.serif, fontSize: 17, height: 1.05, color: HomePalette.wine),
                  ),
                  SizedBox(height: 2),
                  Text(
                    'WOMEN HEALTHCARE & SAFETY',
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(fontFamily: HomePalette.sans, fontSize: 9, letterSpacing: 0.6, fontWeight: FontWeight.w600, color: HomePalette.editorialRose),
                  ),
                ],
              ),
            ),
            IconButton(
              tooltip: 'Notifications',
              onPressed: onNotifications,
              icon: const Icon(Icons.notifications_none_rounded, color: HomePalette.wine),
            ),
            IconButton(
              tooltip: 'Account',
              onPressed: onProfile,
              icon: const Icon(Icons.person_outline_rounded, color: HomePalette.wine),
            ),
          ],
        ),
      ),
    );
  }
}

class HomeSearchBar extends StatelessWidget {
  const HomeSearchBar({
    super.key,
    required this.controller,
    required this.onChanged,
    required this.onSubmit,
  });

  final TextEditingController controller;
  final ValueChanged<String> onChanged;
  final ValueChanged<String> onSubmit;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 8),
      child: TextField(
        controller: controller,
        onChanged: onChanged,
        onSubmitted: onSubmit,
        textInputAction: TextInputAction.search,
        style: const TextStyle(fontFamily: HomePalette.sans, fontSize: 14, color: HomePalette.text),
        decoration: InputDecoration(
          isDense: true,
          hintText: 'Search doctors, services, events...',
          hintStyle: const TextStyle(fontFamily: HomePalette.sans, fontSize: 14, color: HomePalette.muted),
          prefixIcon: const Icon(Icons.search_rounded, color: HomePalette.editorialRose, size: 22),
          filled: true,
          fillColor: HomePalette.white,
          contentPadding: const EdgeInsets.symmetric(vertical: 12),
          constraints: const BoxConstraints(minHeight: 46),
          border: OutlineInputBorder(borderRadius: BorderRadius.circular(999), borderSide: const BorderSide(color: HomePalette.roseBorder)),
          enabledBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(999), borderSide: const BorderSide(color: HomePalette.roseBorder)),
          focusedBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(999), borderSide: const BorderSide(color: HomePalette.rose, width: 1.4)),
        ),
      ),
    );
  }
}

class HomeHeroBanner extends StatelessWidget {
  const HomeHeroBanner({super.key, required this.drift, required this.onExplore});

  final double drift;
  final VoidCallback onExplore;

  @override
  Widget build(BuildContext context) {
    final scale = MediaQuery.textScalerOf(context).scale(16) / 16;
    final heading = scale > 1.25 ? 28.0 : 32.0;
    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 4),
      child: ClipRRect(
        borderRadius: BorderRadius.circular(22),
        child: ConstrainedBox(
          constraints: const BoxConstraints(minHeight: 248),
          child: Stack(
            children: [
              Positioned.fill(child: CustomPaint(painter: HeroSilkPainter(drift: drift))),
              Padding(
                padding: const EdgeInsets.fromLTRB(18, 18, 18, 16),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    SizedBox(
                      width: 210,
                      child: Text(
                        'Your Life.\nYour Strength.',
                        style: TextStyle(fontFamily: HomePalette.serif, fontSize: heading, height: 1.05, color: HomePalette.wine),
                      ),
                    ),
                    const SizedBox(height: 8),
                    const SizedBox(
                      width: 200,
                      child: Text(
                        'Healthcare, legal guidance and opportunities for every woman.',
                        style: TextStyle(fontFamily: HomePalette.sans, fontSize: 13.5, height: 1.35, color: HomePalette.text),
                      ),
                    ),
                    const SizedBox(height: 16),
                    FilledButton(
                      style: FilledButton.styleFrom(
                        backgroundColor: HomePalette.rose,
                        foregroundColor: HomePalette.white,
                        minimumSize: const Size(0, 44),
                        padding: const EdgeInsets.symmetric(horizontal: 16),
                        shape: const StadiumBorder(),
                      ),
                      onPressed: onExplore,
                      child: const Text('Explore Services  →', style: TextStyle(fontFamily: HomePalette.sans, fontWeight: FontWeight.w600, fontSize: 14)),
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

class ServiceShortcut {
  const ServiceShortcut({required this.label, required this.icon, required this.onTap});

  final String label;
  final Widget icon;
  final VoidCallback onTap;
}

class ServiceShortcutGrid extends StatelessWidget {
  const ServiceShortcutGrid({super.key, required this.items});

  final List<ServiceShortcut> items;

  @override
  Widget build(BuildContext context) {
    return GridView.builder(
      shrinkWrap: true,
      physics: const NeverScrollableScrollPhysics(),
      itemCount: items.length,
      gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
        crossAxisCount: 4,
        mainAxisSpacing: 10,
        crossAxisSpacing: 8,
        childAspectRatio: 0.78,
      ),
      itemBuilder: (context, index) {
        final item = items[index];
        return InkWell(
          borderRadius: BorderRadius.circular(18),
          onTap: item.onTap,
          child: Column(
            children: [
              Container(
                width: 62,
                height: 62,
                alignment: Alignment.center,
                decoration: BoxDecoration(
                  color: HomePalette.softRose,
                  borderRadius: BorderRadius.circular(18),
                ),
                child: IconTheme(
                  data: const IconThemeData(color: HomePalette.rose, size: 26),
                  child: item.icon,
                ),
              ),
              const SizedBox(height: 6),
              Text(
                item.label,
                textAlign: TextAlign.center,
                maxLines: 2,
                overflow: TextOverflow.ellipsis,
                style: const TextStyle(fontFamily: HomePalette.sans, fontSize: 11.5, height: 1.15, color: HomePalette.text),
              ),
            ],
          ),
        );
      },
    );
  }
}

class FeaturedEventRow extends StatelessWidget {
  const FeaturedEventRow({
    super.key,
    required this.loading,
    required this.event,
    required this.failed,
    required this.onOpen,
    required this.onBrowse,
  });

  final bool loading;
  final Map<String, dynamic>? event;
  final bool failed;
  final VoidCallback onOpen;
  final VoidCallback onBrowse;

  @override
  Widget build(BuildContext context) {
    if (loading) {
      return const Padding(
        padding: EdgeInsets.symmetric(vertical: 18),
        child: Center(child: SizedBox(width: 22, height: 22, child: CircularProgressIndicator(strokeWidth: 2, color: HomePalette.rose))),
      );
    }
    if (failed || event == null) {
      return Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            failed ? 'Events could not be loaded.' : 'No upcoming events are published right now.',
            style: const TextStyle(fontFamily: HomePalette.sans, fontSize: 13.5, color: HomePalette.muted),
          ),
          TextButton(onPressed: onBrowse, child: const Text('Browse Events', style: TextStyle(fontFamily: HomePalette.sans, color: HomePalette.rose, fontWeight: FontWeight.w600))),
        ],
      );
    }
    final rawDate = '${event!['eventDate'] ?? ''}'.trim();
    final parts = rawDate.split(RegExp(r'\s+'));
    final day = parts.isNotEmpty && int.tryParse(parts.first) != null ? parts.first : '';
    final month = parts.length > 1 && day.isNotEmpty ? parts[1] : rawDate;
    final name = '${event!['name'] ?? event!['title'] ?? 'Event'}';
    final format = '${event!['eventFormat'] ?? ''}'.toUpperCase();
    final venue = '${event!['venue'] ?? event!['locationText'] ?? ''}'.trim();
    final place = format == 'ONLINE' ? 'Online' : (venue.isEmpty ? 'Venue not listed' : venue);
    final free = event!['free'] == true;
    final fee = event!['entryFee'] ?? event!['fee'];
    final feeNum = fee is num ? fee : num.tryParse('$fee');
    final price = free || (feeNum != null && feeNum <= 0)
        ? 'Free'
        : (feeNum == null ? 'Price on request' : '₹${feeNum == feeNum.roundToDouble() ? feeNum.toInt() : feeNum}');

    return Material(
      color: HomePalette.white,
      borderRadius: BorderRadius.circular(16),
      child: InkWell(
        borderRadius: BorderRadius.circular(16),
        onTap: onOpen,
        child: Container(
          padding: const EdgeInsets.all(12),
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(16),
            border: Border.all(color: HomePalette.roseBorder),
          ),
          child: Row(
            children: [
              Container(
                width: 52,
                height: 52,
                alignment: Alignment.center,
                decoration: BoxDecoration(color: HomePalette.softRose, borderRadius: BorderRadius.circular(14)),
                child: day.isEmpty
                    ? Text(month, textAlign: TextAlign.center, style: const TextStyle(fontFamily: HomePalette.sans, fontSize: 10, color: HomePalette.rose, fontWeight: FontWeight.w600))
                    : Column(
                        mainAxisAlignment: MainAxisAlignment.center,
                        children: [
                          Text(day, style: const TextStyle(fontFamily: HomePalette.serif, fontSize: 16, height: 1, color: HomePalette.rose)),
                          Text(month, style: const TextStyle(fontFamily: HomePalette.sans, fontSize: 10, color: HomePalette.rose)),
                        ],
                      ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(name, maxLines: 2, overflow: TextOverflow.ellipsis, style: const TextStyle(fontFamily: HomePalette.sans, fontSize: 15, fontWeight: FontWeight.w600, color: HomePalette.text)),
                    const SizedBox(height: 2),
                    Text('$place  ·  $price', maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(fontFamily: HomePalette.sans, fontSize: 12.5, color: HomePalette.muted)),
                  ],
                ),
              ),
              const Icon(Icons.arrow_forward_ios_rounded, size: 14, color: HomePalette.rose),
            ],
          ),
        ),
      ),
    );
  }
}

class EntrepreneurLaunchpadBanner extends StatelessWidget {
  const EntrepreneurLaunchpadBanner({super.key, required this.onStart});

  final VoidCallback onStart;

  @override
  Widget build(BuildContext context) {
    return Container(
      height: 164,
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(20),
        gradient: const LinearGradient(colors: [HomePalette.plum, HomePalette.wine, HomePalette.editorialRose], begin: Alignment.centerLeft, end: Alignment.centerRight),
      ),
      clipBehavior: Clip.antiAlias,
      child: Stack(
        children: [
          const Positioned.fill(child: CustomPaint(painter: LotusPainter())),
          Positioned.fill(
            child: Padding(
            padding: const EdgeInsets.fromLTRB(16, 16, 16, 14),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text('Entrepreneurs Launchpad', style: TextStyle(fontFamily: HomePalette.serif, fontSize: 22, color: Colors.white, height: 1.1)),
                const SizedBox(height: 6),
                const SizedBox(
                  width: 230,
                  child: Text(
                    'Present your business proposal for administrator review.',
                    style: TextStyle(fontFamily: HomePalette.sans, fontSize: 13, height: 1.3, color: Color(0xFFFFF1F2)),
                  ),
                ),
                const Spacer(),
                FilledButton(
                  style: FilledButton.styleFrom(
                    backgroundColor: Colors.white,
                    foregroundColor: HomePalette.wine,
                    minimumSize: const Size(0, 40),
                    shape: const StadiumBorder(),
                  ),
                  onPressed: onStart,
                  child: const Text('Start a Proposal  →', style: TextStyle(fontFamily: HomePalette.sans, fontWeight: FontWeight.w600, fontSize: 13)),
                ),
              ],
            ),
          ),
          ),
        ],
      ),
    );
  }
}

class BrandPromiseSection extends StatelessWidget {
  const BrandPromiseSection({super.key});

  @override
  Widget build(BuildContext context) {
    const first = [
      (Icons.favorite_border, 'Dignity'),
      (Icons.accessibility_new_outlined, 'Accessibility'),
      (Icons.lock_outline, 'Privacy'),
    ];
    const second = [
      (Icons.self_improvement_outlined, 'Confidence'),
      (Icons.trending_up, 'Opportunity'),
    ];
    Widget item(IconData icon, String label) {
      return SizedBox(
        width: 96,
        child: Column(
          children: [
            Icon(icon, color: HomePalette.rose, size: 22),
            const SizedBox(height: 4),
            Text(label, textAlign: TextAlign.center, style: const TextStyle(fontFamily: HomePalette.sans, fontSize: 12.5, color: HomePalette.text)),
          ],
        ),
      );
    }

    return Column(
      children: [
        const Text('Our Promise to Every Woman', textAlign: TextAlign.center, style: TextStyle(fontFamily: HomePalette.serif, fontSize: 22, color: HomePalette.wine)),
        const SizedBox(height: 14),
        Row(mainAxisAlignment: MainAxisAlignment.spaceEvenly, children: [for (final v in first) item(v.$1, v.$2)]),
        const SizedBox(height: 12),
        Row(mainAxisAlignment: MainAxisAlignment.center, children: [for (final v in second) item(v.$1, v.$2)]),
        const SizedBox(height: 8),
        const SizedBox(
          height: 36,
          width: double.infinity,
          child: CustomPaint(painter: PromiseAccentPainter(), child: SizedBox.expand()),
        ),
      ],
    );
  }
}

class ProtectionPlanSelector extends StatelessWidget {
  const ProtectionPlanSelector({super.key, required this.selected, required this.onToggle});

  final Set<String> selected;
  final ValueChanged<String> onToggle;

  static const chips = [
    'Self-Defense',
    'Legal Help',
    'Women Doctors',
    'Fitness',
    'Salon & Self-Care',
    'Women Events',
  ];

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const Text('Weave Your Protection Plan', style: TextStyle(fontFamily: HomePalette.serif, fontSize: 22, color: HomePalette.wine)),
        const SizedBox(height: 6),
        const Text(
          'Create a personal shortlist for your health, safety and growth needs.',
          style: TextStyle(fontFamily: HomePalette.sans, fontSize: 13.5, height: 1.35, color: HomePalette.muted),
        ),
        const SizedBox(height: 4),
        const Text(
          'Saved on this phone. This does not start an emergency response.',
          style: TextStyle(fontFamily: HomePalette.sans, fontSize: 12, color: HomePalette.muted),
        ),
        const SizedBox(height: 10),
        Wrap(
          spacing: 8,
          runSpacing: 8,
          children: [
            for (final chip in chips)
              FilterChip(
                label: Text(chip, style: const TextStyle(fontFamily: HomePalette.sans, fontSize: 13)),
                selected: selected.contains(chip),
                showCheckmark: false,
                selectedColor: HomePalette.roseLight,
                backgroundColor: HomePalette.white,
                side: BorderSide(color: selected.contains(chip) ? HomePalette.rose : HomePalette.roseBorder),
                labelStyle: TextStyle(fontFamily: HomePalette.sans, color: selected.contains(chip) ? HomePalette.rose : HomePalette.text, fontWeight: selected.contains(chip) ? FontWeight.w600 : FontWeight.w500),
                onSelected: (_) => onToggle(chip),
                visualDensity: VisualDensity.compact,
              ),
          ],
        ),
      ],
    );
  }
}

class PartnerInvitationBanner extends StatelessWidget {
  const PartnerInvitationBanner({super.key, required this.onRegister});

  final VoidCallback onRegister;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.fromLTRB(16, 14, 16, 14),
      decoration: BoxDecoration(
        color: HomePalette.softRose,
        borderRadius: BorderRadius.circular(20),
      ),
      child: Stack(
        children: [
          Positioned(
            right: -6,
            bottom: -18,
            child: Icon(Icons.waves_rounded, size: 72, color: HomePalette.roseLight.withValues(alpha: 0.9)),
          ),
          Row(
            children: [
              ClipRRect(
                borderRadius: BorderRadius.circular(10),
                child: Image.asset('assets/marketing/logo.png', width: 36, height: 36, fit: BoxFit.cover),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Text('Join as a Partner', style: TextStyle(fontFamily: HomePalette.serif, fontSize: 18, color: HomePalette.wine)),
                    const SizedBox(height: 2),
                    const Text('Doctors, lawyers, trainers, service providers and more.', style: TextStyle(fontFamily: HomePalette.sans, fontSize: 12.5, height: 1.3, color: HomePalette.muted)),
                    const SizedBox(height: 8),
                    FilledButton(
                      style: FilledButton.styleFrom(
                        backgroundColor: HomePalette.rose,
                        foregroundColor: Colors.white,
                        minimumSize: const Size(0, 36),
                        visualDensity: VisualDensity.compact,
                        shape: const StadiumBorder(),
                      ),
                      onPressed: onRegister,
                      child: const Text('Register Now', style: TextStyle(fontFamily: HomePalette.sans, fontSize: 13, fontWeight: FontWeight.w600)),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

class HelplineInformationPanel extends StatelessWidget {
  const HelplineInformationPanel({super.key});

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(color: HomePalette.softRose, borderRadius: BorderRadius.circular(16)),
      child: const Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(Icons.phone_outlined, color: HomePalette.rose, size: 20),
          SizedBox(width: 10),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('Helplines', style: TextStyle(fontFamily: HomePalette.sans, fontWeight: FontWeight.w600, fontSize: 14, color: HomePalette.wine)),
                SizedBox(height: 2),
                Text('112 Emergency  ·  1091 Women', style: TextStyle(fontFamily: HomePalette.sans, fontSize: 13, color: HomePalette.text)),
                SizedBox(height: 4),
                Text(
                  'Emergency SOS is not active in this release. These are public helpline numbers. This panel does not send an alert.',
                  style: TextStyle(fontFamily: HomePalette.sans, fontSize: 12, height: 1.35, color: HomePalette.muted),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class MainBottomNavigation extends StatelessWidget {
  const MainBottomNavigation({super.key, required this.index, required this.onTap});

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
    return DecoratedBox(
      decoration: const BoxDecoration(
        color: HomePalette.white,
        border: Border(top: BorderSide(color: HomePalette.roseBorder)),
      ),
      child: SafeArea(
        top: false,
        child: SizedBox(
          height: 62,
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
                          duration: const Duration(milliseconds: 180),
                          width: index == i ? 18 : 0,
                          height: 3,
                          margin: const EdgeInsets.only(bottom: 4),
                          decoration: BoxDecoration(color: HomePalette.rose, borderRadius: BorderRadius.circular(99)),
                        ),
                        Icon(index == i ? items[i].$2 : items[i].$1, size: 22, color: index == i ? HomePalette.rose : HomePalette.muted),
                        const SizedBox(height: 2),
                        Text(
                          items[i].$3,
                          style: TextStyle(fontFamily: HomePalette.sans, fontSize: 11, fontWeight: index == i ? FontWeight.w600 : FontWeight.w500, color: index == i ? HomePalette.rose : HomePalette.muted),
                        ),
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
