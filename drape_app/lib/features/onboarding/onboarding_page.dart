import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../../app/theme.dart';
import '../../shared/widgets/drape_monogram.dart';

const _kOnboardedKey = 'drape_onboarded_v1';

class OnboardingPage extends ConsumerStatefulWidget {
  const OnboardingPage({super.key});

  @override
  ConsumerState<OnboardingPage> createState() => _OnboardingPageState();
}

class _OnboardingPageState extends ConsumerState<OnboardingPage> {
  final _controller = PageController();
  int _index = 0;

  static const _slides = <_Slide>[
    _Slide(
      eyebrow: 'WOVEN HERITAGE',
      title: 'Curated by\nmaster artisans',
      body: 'Every saree in Drape is sourced from India\'s most skilled weavers — keeping centuries of craft alive.',
      icon: Icons.auto_awesome_rounded,
      gradient: [kPrimary, kPrimaryDark],
    ),
    _Slide(
      eyebrow: 'FOR EVERY MOMENT',
      title: 'From everyday\nto unforgettable',
      body: 'Festive Kanchipurams, breezy cottons, bridal Banarasis. Find the drape for every chapter of your life.',
      icon: Icons.favorite_rounded,
      gradient: [kSecondary, Color(0xFFB88A30)],
    ),
    _Slide(
      eyebrow: 'DELIVERED WITH CARE',
      title: 'Authentic,\nalways',
      body: 'Verified authenticity, free shipping over ₹999 and 7-day easy returns. Your trust is woven in.',
      icon: Icons.verified_rounded,
      gradient: [kAccent, Color(0xFF0F4A33)],
    ),
  ];

  Future<void> _finish() async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setBool(_kOnboardedKey, true);
    if (!mounted) return;
    context.go('/');
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final isLast = _index == _slides.length - 1;

    return Scaffold(
      backgroundColor: kBg,
      body: SafeArea(
        child: Column(
          children: [
            // Top bar with skip button
            Padding(
              padding: const EdgeInsets.fromLTRB(20, 12, 20, 0),
              child: Row(
                children: [
                  const _BrandLogoMini(),
                  const Spacer(),
                  if (!isLast)
                    TextButton(
                      onPressed: _finish,
                      style: TextButton.styleFrom(
                        foregroundColor: kTextSecondary,
                      ),
                      child: const Text(
                        'Skip',
                        style: TextStyle(fontSize: 13, fontWeight: FontWeight.w600),
                      ),
                    ),
                ],
              ),
            ),
            // Slide content
            Expanded(
              child: PageView.builder(
                controller: _controller,
                onPageChanged: (i) => setState(() => _index = i),
                itemCount: _slides.length,
                itemBuilder: (_, i) => _SlideView(slide: _slides[i]),
              ),
            ),
            // Dot indicators
            Padding(
              padding: const EdgeInsets.symmetric(vertical: 20),
              child: Row(
                mainAxisAlignment: MainAxisAlignment.center,
                children: List.generate(_slides.length, (i) {
                  final active = i == _index;
                  return AnimatedContainer(
                    duration: const Duration(milliseconds: 300),
                    curve: Curves.easeOut,
                    margin: const EdgeInsets.symmetric(horizontal: 4),
                    width: active ? 28 : 8,
                    height: 8,
                    decoration: BoxDecoration(
                      color: active ? kPrimary : kBorder,
                      borderRadius: BorderRadius.circular(4),
                    ),
                  );
                }),
              ),
            ),
            // CTA buttons
            Padding(
              padding: const EdgeInsets.fromLTRB(24, 0, 24, 24),
              child: Row(
                children: [
                  if (!isLast)
                    Expanded(
                      child: OutlinedButton(
                        onPressed: _finish,
                        child: const Text('Explore now'),
                      ),
                    ),
                  if (!isLast) const SizedBox(width: 12),
                  Expanded(
                    flex: isLast ? 1 : 1,
                    child: ElevatedButton.icon(
                      icon: Icon(
                        isLast ? Icons.arrow_forward_rounded : Icons.arrow_forward_ios_rounded,
                        size: isLast ? 18 : 14,
                      ),
                      label: Text(isLast ? 'Start shopping' : 'Next'),
                      onPressed: () {
                        if (isLast) {
                          _finish();
                        } else {
                          _controller.nextPage(
                            duration: const Duration(milliseconds: 320),
                            curve: Curves.easeOut,
                          );
                        }
                      },
                    ),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _Slide {
  const _Slide({
    required this.eyebrow,
    required this.title,
    required this.body,
    required this.icon,
    required this.gradient,
  });
  final String eyebrow;
  final String title;
  final String body;
  final IconData icon;
  final List<Color> gradient;
}

class _SlideView extends StatelessWidget {
  const _SlideView({required this.slide});
  final _Slide slide;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 24),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const SizedBox(height: 16),
          // Hero illustration medallion
          Expanded(
            child: Center(
              child: Stack(
                alignment: Alignment.center,
                children: [
                  // Outer glow
                  Container(
                    width: 280,
                    height: 280,
                    decoration: BoxDecoration(
                      shape: BoxShape.circle,
                      gradient: RadialGradient(
                        colors: [
                          slide.gradient.first.withValues(alpha: 0.18),
                          Colors.transparent,
                        ],
                      ),
                    ),
                  ),
                  // Gradient medallion
                  Container(
                    width: 220,
                    height: 220,
                    decoration: BoxDecoration(
                      shape: BoxShape.circle,
                      gradient: LinearGradient(
                        colors: slide.gradient,
                        begin: Alignment.topLeft,
                        end: Alignment.bottomRight,
                      ),
                      boxShadow: [
                        BoxShadow(
                          color: slide.gradient.first.withValues(alpha: 0.3),
                          blurRadius: 32,
                          offset: const Offset(0, 12),
                        ),
                      ],
                    ),
                  ),
                  // Gold ornament ring
                  Container(
                    width: 240,
                    height: 240,
                    decoration: BoxDecoration(
                      shape: BoxShape.circle,
                      border: Border.all(color: kSecondary.withValues(alpha: 0.4), width: 1),
                    ),
                  ),
                  // Inner ring
                  Container(
                    width: 206,
                    height: 206,
                    decoration: BoxDecoration(
                      shape: BoxShape.circle,
                      border: Border.all(color: Colors.white.withValues(alpha: 0.25), width: 0.5),
                    ),
                  ),
                  // Center icon
                  Icon(slide.icon, color: Colors.white, size: 72),
                  // 4 cardinal ornament dots
                  for (final align in const [
                    Alignment(0, -1),
                    Alignment(1, 0),
                    Alignment(0, 1),
                    Alignment(-1, 0),
                  ])
                    Align(
                      alignment: align,
                      child: Transform.translate(
                        offset: Offset(
                          align.x * 120,
                          align.y * 120,
                        ),
                        child: Container(
                          width: 8,
                          height: 8,
                          decoration: const BoxDecoration(
                            color: kSecondary,
                            shape: BoxShape.circle,
                          ),
                        ),
                      ),
                    ),
                ],
              ),
            ),
          ),
          // Text content
          Text(
            slide.eyebrow,
            style: const TextStyle(
              color: kSecondary,
              fontSize: 11,
              letterSpacing: 3,
              fontWeight: FontWeight.w800,
            ),
          ),
          const SizedBox(height: 12),
          Text(
            slide.title,
            style: Theme.of(context).textTheme.headlineMedium?.copyWith(
                  height: 1.15,
                  fontSize: 30,
                ),
          ),
          const SizedBox(height: 12),
          Text(
            slide.body,
            style: const TextStyle(
              color: kTextSecondary,
              fontSize: 14,
              height: 1.55,
            ),
          ),
          const SizedBox(height: 16),
        ],
      ),
    );
  }
}

class _BrandLogoMini extends StatelessWidget {
  const _BrandLogoMini();

  @override
  Widget build(BuildContext context) {
    return Row(
      children: [
        const DrapeMonogram(
          size: 28,
          letterColor: kPrimary,
          ringColor: kSecondary,
        ),
        const SizedBox(width: 10),
        Text(
          'DRAPE',
          style: TextStyle(
            color: kPrimary,
            fontSize: 14,
            fontWeight: FontWeight.w800,
            letterSpacing: 4,
            fontFamily: Theme.of(context).textTheme.titleLarge?.fontFamily,
          ),
        ),
      ],
    );
  }
}
