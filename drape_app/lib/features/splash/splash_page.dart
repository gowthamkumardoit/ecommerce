import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../../app/theme.dart';
import '../../shared/widgets/drape_monogram.dart';

const _kOnboardedKey = 'drape_onboarded_v1';

class SplashPage extends ConsumerStatefulWidget {
  const SplashPage({super.key});

  @override
  ConsumerState<SplashPage> createState() => _SplashPageState();
}

class _SplashPageState extends ConsumerState<SplashPage>
    with TickerProviderStateMixin {
  late final AnimationController _fadeCtl;
  late final AnimationController _pulseCtl;
  late final Animation<double> _fade;
  late final Animation<double> _scale;
  late final Animation<double> _pulse;

  @override
  void initState() {
    super.initState();
    _fadeCtl = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 1400),
    );
    _pulseCtl = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 2200),
    )..repeat(reverse: true);

    _fade = CurvedAnimation(parent: _fadeCtl, curve: Curves.easeOut);
    _scale = Tween<double>(begin: 0.88, end: 1.0)
        .animate(CurvedAnimation(parent: _fadeCtl, curve: Curves.easeOutBack));
    _pulse = Tween<double>(begin: 0.85, end: 1.0)
        .animate(CurvedAnimation(parent: _pulseCtl, curve: Curves.easeInOut));

    _fadeCtl.forward();
    _route();
  }

  Future<void> _route() async {
    await Future<void>.delayed(const Duration(milliseconds: 2200));
    if (!mounted) return;
    final prefs = await SharedPreferences.getInstance();
    final onboarded = prefs.getBool(_kOnboardedKey) ?? false;
    if (!mounted) return;
    context.go(onboarded ? '/' : '/onboarding');
  }

  @override
  void dispose() {
    _fadeCtl.dispose();
    _pulseCtl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: Container(
        decoration: const BoxDecoration(
          gradient: RadialGradient(
            center: Alignment(0, -0.3),
            radius: 1.1,
            colors: [Color(0xFF9A2134), kPrimary, kPrimaryDark],
            stops: [0.0, 0.6, 1.0],
          ),
        ),
        child: Stack(
          children: [
            // Subtle paisley corner decorations
            const Positioned(
              top: -40,
              left: -40,
              child: Opacity(
                opacity: 0.12,
                child: DrapeMonogram(size: 200, ringColor: kSecondary),
              ),
            ),
            const Positioned(
              bottom: -60,
              right: -60,
              child: Opacity(
                opacity: 0.08,
                child: DrapeMonogram(size: 240, ringColor: kSecondary),
              ),
            ),
            Center(
              child: FadeTransition(
                opacity: _fade,
                child: Column(
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    ScaleTransition(
                      scale: _scale,
                      child: AnimatedBuilder(
                        animation: _pulse,
                        builder: (_, child) => Container(
                          decoration: BoxDecoration(
                            shape: BoxShape.circle,
                            boxShadow: [
                              BoxShadow(
                                color: kSecondary.withValues(alpha: 0.35 * _pulse.value),
                                blurRadius: 50 * _pulse.value,
                                spreadRadius: 6 * _pulse.value,
                              ),
                            ],
                          ),
                          child: child,
                        ),
                        child: const DrapeMonogram(size: 150),
                      ),
                    ),
                    const SizedBox(height: 32),
                    // Brand name with gold underline
                    Column(
                      children: [
                        Text(
                          'DRAPE',
                          style: TextStyle(
                            color: Colors.white,
                            fontSize: 34,
                            fontWeight: FontWeight.w800,
                            letterSpacing: 12,
                            shadows: [
                              Shadow(
                                color: kSecondary.withValues(alpha: 0.4),
                                blurRadius: 20,
                              ),
                            ],
                          ),
                        ),
                        const SizedBox(height: 8),
                        Container(
                          width: 40,
                          height: 2,
                          decoration: BoxDecoration(
                            gradient: const LinearGradient(
                              colors: [Colors.transparent, kSecondary, Colors.transparent],
                            ),
                            borderRadius: BorderRadius.circular(1),
                          ),
                        ),
                        const SizedBox(height: 10),
                        Text(
                          'WOVEN HERITAGE',
                          style: TextStyle(
                            color: kSecondary.withValues(alpha: 0.9),
                            fontSize: 10,
                            letterSpacing: 4,
                            fontWeight: FontWeight.w600,
                          ),
                        ),
                      ],
                    ),
                  ],
                ),
              ),
            ),
            // Bottom subtle indicator
            Positioned(
              bottom: 50,
              left: 0,
              right: 0,
              child: FadeTransition(
                opacity: _fade,
                child: Column(
                  children: [
                    SizedBox(
                      width: 28,
                      height: 28,
                      child: CircularProgressIndicator(
                        strokeWidth: 1.5,
                        valueColor: AlwaysStoppedAnimation(
                          kSecondary.withValues(alpha: 0.6),
                        ),
                      ),
                    ),
                    const SizedBox(height: 12),
                    Text(
                      'Curating your experience',
                      style: TextStyle(
                        color: Colors.white.withValues(alpha: 0.65),
                        fontSize: 11,
                        letterSpacing: 1.5,
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
