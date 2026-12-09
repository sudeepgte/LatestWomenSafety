import 'package:flutter/material.dart';

import '../creator/creator_portal_login_screen.dart';
import '../doctors/doctor_portal_login_screen.dart';
import '../entrepreneur/entrepreneur_portal_login_screen.dart';
import '../events/event_host_portal_login_screen.dart';
import '../financial/financial_educator_portal_login_screen.dart';
import '../fitness/fitness_trainer_portal_login_screen.dart';
import '../glow/glow_provider_login_screen.dart';
import '../investor/investor_portal_login_screen.dart';
import '../marketplace/marketplace_provider_login_screen.dart';
import '../marketplace/women_jobs_portal_login_screen.dart';
import '../marketplace/women_lawyer_portal_login_screen.dart';
import '../martial_arts/martial_arts_centre_login_screen.dart';
import 'login_screen.dart';

/// Opens the in-app sign-in screen for a password-reset return link
/// (`fightdfear://login?portal=doctor`).
Widget loginScreenForPortal(String? portal) {
  switch ((portal ?? 'user').toLowerCase()) {
    case 'doctor':
      return const DoctorPortalLoginScreen();
    case 'centre':
      return const MartialArtsCentreLoginScreen();
    case 'fitness':
      return const FitnessTrainerPortalLoginScreen();
    case 'salon':
      return const GlowProviderLoginScreen();
    case 'provider':
      return const MarketplaceProviderLoginScreen();
    case 'entrepreneur':
      return const EntrepreneurPortalLoginScreen();
    case 'investor':
      return const InvestorPortalLoginScreen();
    case 'host':
      return const EventHostPortalLoginScreen();
    case 'lawyer':
      return const WomenLawyerPortalLoginScreen();
    case 'jobs':
      return const WomenJobsPortalLoginScreen();
    case 'creator':
      return const CreatorPortalLoginScreen();
    case 'financial':
      return const FinancialEducatorPortalLoginScreen();
    default:
      return const LoginScreen();
  }
}

String? portalFromAppLink(String? route) {
  if (route == null || !route.contains('login')) return null;
  final uri = Uri.tryParse(route.startsWith('/') ? 'fightdfear:/$route' : route);
  if (uri == null) return 'user';
  final host = uri.host.toLowerCase();
  final path = uri.path.toLowerCase();
  if (host != 'login' && !path.contains('login')) return null;
  return uri.queryParameters['portal'] ?? 'user';
}
