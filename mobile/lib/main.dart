import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'screens/auth/app_link_login.dart';
import 'screens/marketing/approved/fight_d_fear_home_screen.dart';
import 'services/api_client.dart';
import 'services/auth_state.dart';
import 'services/background_location_service.dart';
import 'services/navigation_service.dart';
import 'widgets/sos_incoming_watcher.dart';

void main() async {
  WidgetsFlutterBinding.ensureInitialized();
  try {
    await BackgroundLocationService.instance.init();
  } catch (e) {
    debugPrint('Warning: BackgroundLocationService init failed: $e');
  }

  FlutterError.onError = (details) {
    FlutterError.presentError(details);
    debugPrint('FlutterError: ${details.exceptionAsString()}');
    debugPrint(details.stack?.toString() ?? '');
  };
  PlatformDispatcher.instance.onError = (error, stack) {
    debugPrint('Uncaught async error: $error\n$stack');
    return true;
  };
  ErrorWidget.builder = (details) {
    return Material(
      color: Colors.white,
      child: Center(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Text(
            'UI error:\n${details.exceptionAsString()}',
            textAlign: TextAlign.center,
            style: const TextStyle(color: Colors.red, fontSize: 14),
          ),
        ),
      ),
    );
  };
  runApp(const FightDFearApp());
}

class _AppHome extends StatefulWidget {
  const _AppHome();

  @override
  State<_AppHome> createState() => _AppHomeState();
}

class _AppHomeState extends State<_AppHome> {
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) => _openResetLogin());
  }

  void _openResetLogin() {
    final portal = portalFromAppLink(WidgetsBinding.instance.platformDispatcher.defaultRouteName);
    if (portal == null || !mounted) return;
    Navigator.of(context).push(
      MaterialPageRoute(builder: (_) => loginScreenForPortal(portal)),
    );
  }

  @override
  Widget build(BuildContext context) => const FightDFearHomeScreen();
}

class FightDFearApp extends StatelessWidget {
  const FightDFearApp({super.key});

  @override
  Widget build(BuildContext context) {
    return ChangeNotifierProvider(
      create: (_) {
        final auth = AuthState();
        Future<void> start() async {
          for (var attempt = 0; attempt < 8; attempt++) {
            try {
              ApiClient.setPreferences(await SharedPreferences.getInstance());
              break;
            } catch (e) {
              debugPrint('SharedPreferences retry ${attempt + 1}: $e');
              await Future<void>.delayed(Duration(milliseconds: 250 * (attempt + 1)));
            }
          }
          await auth.bootstrap();
        }
        Future.microtask(start);
        return auth;
      },
      child: MaterialApp(
        title: 'Fight D Fear',
        navigatorKey: NavigationService.navigatorKey,
        debugShowCheckedModeBanner: false,
        themeMode: ThemeMode.light,
        theme: ThemeData(
          colorScheme: ColorScheme.fromSeed(
            seedColor: const Color(0xFFF43F5E),
            brightness: Brightness.light,
          ),
          scaffoldBackgroundColor: const Color(0xFFF8FAFC),
          useMaterial3: true,
        ),
        builder: (context, child) => SosIncomingWatcher(child: child ?? const SizedBox.shrink()),
        home: const _AppHome(),
        onGenerateRoute: (settings) {
          final portal = portalFromAppLink(settings.name);
          if (portal == null) return null;
          return MaterialPageRoute(builder: (_) => loginScreenForPortal(portal));
        },
      ),
    );
  }
}
