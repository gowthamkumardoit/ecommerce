import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../app/theme.dart';
import '../../data/providers.dart';

class ProfilePage extends ConsumerWidget {
  const ProfilePage({super.key});

  void _showThemePicker(BuildContext context, WidgetRef ref) {
    showModalBottomSheet(
      context: context,
      builder: (_) => Consumer(
        builder: (context, ref, __) {
          final current = ref.watch(themeModeProvider);
          return SafeArea(
            child: Padding(
              padding: const EdgeInsets.fromLTRB(16, 20, 16, 16),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Center(
                    child: Container(
                      width: 36,
                      height: 4,
                      decoration: BoxDecoration(
                        color: kBorder,
                        borderRadius: BorderRadius.circular(2),
                      ),
                    ),
                  ),
                  const SizedBox(height: 16),
                  Text('Appearance',
                      style: Theme.of(context).textTheme.titleLarge),
                  const SizedBox(height: 16),
                  RadioGroup<ThemeMode>(
                    groupValue: current,
                    onChanged: (v) {
                      if (v != null) {
                        ref.read(themeModeProvider.notifier).setMode(v);
                      }
                    },
                    child: Column(
                      children: [
                        for (final entry in [
                          (ThemeMode.system, 'System', Icons.settings_brightness),
                          (ThemeMode.light, 'Light', Icons.light_mode_outlined),
                          (ThemeMode.dark, 'Dark', Icons.dark_mode_outlined),
                        ])
                          RadioListTile<ThemeMode>(
                            value: entry.$1,
                            title: Text(entry.$2),
                            secondary: Icon(entry.$3),
                            activeColor: kPrimary,
                            shape: RoundedRectangleBorder(
                              borderRadius: BorderRadius.circular(kRadiusSm),
                            ),
                          ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 8),
                ],
              ),
            ),
          );
        },
      ),
    );
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final auth = ref.watch(authStateProvider).valueOrNull;

    if (auth == null) {
      return Center(
        child: Padding(
          padding: const EdgeInsets.all(32),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Container(
                width: 96,
                height: 96,
                decoration: const BoxDecoration(
                  color: kPrimarySoft,
                  shape: BoxShape.circle,
                ),
                child: const Icon(Icons.person_outline, size: 44, color: kPrimary),
              ),
              const SizedBox(height: 20),
              Text('Welcome to Drape',
                  style: Theme.of(context).textTheme.headlineSmall),
              const SizedBox(height: 8),
              const Text(
                'Sign in to track orders, save addresses\nand build your wishlist.',
                textAlign: TextAlign.center,
                style: TextStyle(color: kTextSecondary, height: 1.5),
              ),
              const SizedBox(height: 24),
              SizedBox(
                width: 220,
                child: ElevatedButton(
                  onPressed: () => context.push('/auth'),
                  child: const Text('Sign In'),
                ),
              ),
            ],
          ),
        ),
      );
    }

    final profile = ref.watch(userProfileStreamProvider).valueOrNull;
    final name = profile?.displayName.isNotEmpty == true
        ? profile!.displayName
        : (auth.isAnonymous ? 'Guest' : (auth.email ?? 'Customer'));
    final wishlistCount = ref.watch(wishlistProvider).length;

    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 8, 16, 120),
      children: [
        // Profile header card
        Container(
          padding: const EdgeInsets.all(20),
          decoration: BoxDecoration(
            gradient: const LinearGradient(
              colors: [kPrimary, kPrimaryDark],
              begin: Alignment.topLeft,
              end: Alignment.bottomRight,
            ),
            borderRadius: BorderRadius.circular(kRadiusLg),
            boxShadow: [
              BoxShadow(
                color: kPrimary.withValues(alpha: 0.25),
                blurRadius: 24,
                offset: const Offset(0, 12),
              ),
            ],
          ),
          child: Column(
            children: [
              Stack(
                children: [
                  Container(
                    width: 78,
                    height: 78,
                    decoration: BoxDecoration(
                      color: Colors.white,
                      shape: BoxShape.circle,
                      border: Border.all(color: kSecondary, width: 2.5),
                    ),
                    child: Center(
                      child: Text(
                        name.isNotEmpty ? name[0].toUpperCase() : '?',
                        style: const TextStyle(
                          color: kPrimary,
                          fontSize: 32,
                          fontWeight: FontWeight.w800,
                        ),
                      ),
                    ),
                  ),
                  Positioned(
                    bottom: 0,
                    right: 0,
                    child: Container(
                      width: 24,
                      height: 24,
                      decoration: BoxDecoration(
                        color: kSecondary,
                        shape: BoxShape.circle,
                        border: Border.all(color: Colors.white, width: 2),
                      ),
                      child: const Icon(Icons.diamond_outlined, size: 12, color: Colors.white),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 14),
              Text(
                name,
                style: const TextStyle(
                  color: Colors.white,
                  fontSize: 18,
                  fontWeight: FontWeight.w700,
                ),
              ),
              if (auth.email != null && !auth.isAnonymous)
                Padding(
                  padding: const EdgeInsets.only(top: 4),
                  child: Text(
                    auth.email!,
                    style: TextStyle(
                      color: Colors.white.withValues(alpha: 0.85),
                      fontSize: 12,
                    ),
                  ),
                ),
              if (auth.isAnonymous)
                Container(
                  margin: const EdgeInsets.only(top: 10),
                  padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                  decoration: BoxDecoration(
                    color: Colors.white.withValues(alpha: 0.2),
                    borderRadius: BorderRadius.circular(kRadiusFull),
                  ),
                  child: const Text(
                    'GUEST SESSION',
                    style: TextStyle(
                      fontSize: 10,
                      color: Colors.white,
                      fontWeight: FontWeight.w700,
                      letterSpacing: 1.2,
                    ),
                  ),
                ),
            ],
          ),
        ),
        const SizedBox(height: 16),
        // Quick stats
        Row(
          children: [
            Expanded(
              child: _StatCard(
                icon: Icons.inventory_2_outlined,
                label: 'Orders',
                onTap: () => context.push('/orders'),
              ),
            ),
            const SizedBox(width: 10),
            Expanded(
              child: _StatCard(
                icon: Icons.favorite_outline,
                label: 'Wishlist',
                badge: wishlistCount > 0 ? '$wishlistCount' : null,
                onTap: () => context.go('/wishlist'),
              ),
            ),
            const SizedBox(width: 10),
            Expanded(
              child: _StatCard(
                icon: Icons.location_on_outlined,
                label: 'Address',
                badge: profile == null ? null : '${profile.addresses.length}',
                onTap: () => context.push('/addresses'),
              ),
            ),
          ],
        ),
        const SizedBox(height: 24),
        const _SectionLabel('My account'),
        _MenuTile(
          icon: Icons.inventory_2_outlined,
          title: 'My Orders',
          subtitle: 'Track shipments and history',
          onTap: () => context.push('/orders'),
        ),
        _MenuTile(
          icon: Icons.shopping_bag_outlined,
          title: 'My Cart',
          onTap: () => context.go('/cart'),
        ),
        _MenuTile(
          icon: Icons.location_on_outlined,
          title: 'Saved Addresses',
          subtitle: profile == null ? null : '${profile.addresses.length} saved',
          onTap: () => context.push('/addresses'),
        ),
        const SizedBox(height: 12),
        const _SectionLabel('Support'),
        Builder(builder: (context) {
          final currentMode = ref.watch(themeModeProvider);
          final modeLabel = switch (currentMode) {
            ThemeMode.system => 'System',
            ThemeMode.light => 'Light',
            ThemeMode.dark => 'Dark',
          };
          return _MenuTile(
            icon: Icons.brightness_6,
            title: 'Appearance',
            subtitle: modeLabel,
            onTap: () => _showThemePicker(context, ref),
          );
        }),
        const _MenuTile(
          icon: Icons.help_outline_rounded,
          title: 'Help & Support',
          onTap: null,
        ),
        const _MenuTile(
          icon: Icons.policy_outlined,
          title: 'Returns & Policies',
          onTap: null,
        ),
        const SizedBox(height: 20),
        OutlinedButton.icon(
          icon: const Icon(Icons.logout_rounded, size: 18, color: kError),
          label: const Text('Sign Out', style: TextStyle(color: kError)),
          style: OutlinedButton.styleFrom(
            side: BorderSide(color: kError.withValues(alpha: 0.3)),
          ),
          onPressed: () async {
            await ref.read(authServiceProvider).signOut();
            if (context.mounted) context.go('/');
          },
        ),
      ],
    );
  }
}

class _SectionLabel extends StatelessWidget {
  const _SectionLabel(this.text);
  final String text;
  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.fromLTRB(4, 0, 4, 10),
      child: Text(
        text.toUpperCase(),
        style: const TextStyle(
          color: kTextSecondary,
          fontSize: 11,
          letterSpacing: 1.5,
          fontWeight: FontWeight.w700,
        ),
      ),
    );
  }
}

class _StatCard extends StatelessWidget {
  const _StatCard({
    required this.icon,
    required this.label,
    this.badge,
    this.onTap,
  });
  final IconData icon;
  final String label;
  final String? badge;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(kRadiusMd),
      child: Container(
        padding: const EdgeInsets.symmetric(vertical: 16, horizontal: 8),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(kRadiusMd),
          border: Border.all(color: kBorderSoft),
        ),
        child: Column(
          children: [
            Stack(
              clipBehavior: Clip.none,
              children: [
                Icon(icon, color: kPrimary, size: 22),
                if (badge != null)
                  Positioned(
                    top: -6,
                    right: -10,
                    child: Container(
                      padding: const EdgeInsets.symmetric(horizontal: 5, vertical: 1),
                      decoration: const BoxDecoration(
                        color: kSecondary,
                        shape: BoxShape.circle,
                      ),
                      constraints: const BoxConstraints(minWidth: 16, minHeight: 16),
                      child: Text(
                        badge!,
                        textAlign: TextAlign.center,
                        style: const TextStyle(
                          color: Colors.white,
                          fontSize: 9,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                    ),
                  ),
              ],
            ),
            const SizedBox(height: 8),
            Text(
              label,
              style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w600),
            ),
          ],
        ),
      ),
    );
  }
}

class _MenuTile extends StatelessWidget {
  const _MenuTile({
    required this.icon,
    required this.title,
    this.subtitle,
    this.onTap,
  });
  final IconData icon;
  final String title;
  final String? subtitle;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    return Container(
      margin: const EdgeInsets.only(bottom: 8),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(kRadiusMd),
        border: Border.all(color: kBorderSoft),
      ),
      child: ListTile(
        contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 4),
        leading: Container(
          width: 36,
          height: 36,
          decoration: BoxDecoration(
            color: kPrimarySoft,
            borderRadius: BorderRadius.circular(kRadiusSm),
          ),
          child: Icon(icon, color: kPrimary, size: 18),
        ),
        title: Text(title, style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 14)),
        subtitle: subtitle == null
            ? null
            : Text(subtitle!, style: const TextStyle(fontSize: 11, color: kTextSecondary)),
        trailing: onTap == null
            ? const Icon(Icons.lock_outline, color: kBorder, size: 14)
            : const Icon(Icons.chevron_right_rounded, color: kTextSecondary, size: 22),
        onTap: onTap,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(kRadiusMd)),
      ),
    );
  }
}
