import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../app/theme.dart';
import '../../data/providers.dart';

class MainScaffold extends ConsumerWidget {
  const MainScaffold({super.key, required this.child});
  final Widget child;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final cart = ref.watch(cartProvider);
    final announcements = ref.watch(announcementsProvider).valueOrNull ?? const [];
    final settings = ref.watch(settingsProvider).valueOrNull ?? const {};
    final storeName = (settings['storeName'] ?? 'Drape').toString().toUpperCase();
    final location = GoRouterState.of(context).uri.toString();

    int currentIndex = 0;
    if (location.startsWith('/shop')) currentIndex = 1;
    if (location.startsWith('/search')) currentIndex = 2;
    if (location.startsWith('/cart')) currentIndex = 3;
    if (location.startsWith('/profile') || location.startsWith('/orders')) currentIndex = 4;

    final topInset = MediaQuery.of(context).padding.top;

    return Scaffold(
      extendBody: true,
      backgroundColor: kBg,
      appBar: _DrapeAppBar(
        storeName: storeName,
        announcements: announcements,
        cartCount: cart.count,
        topInset: topInset,
      ),
      body: child,
      bottomNavigationBar: _FloatingNav(currentIndex: currentIndex),
    );
  }
}

class _DrapeAppBar extends StatelessWidget implements PreferredSizeWidget {
  const _DrapeAppBar({
    required this.storeName,
    required this.announcements,
    required this.cartCount,
    required this.topInset,
  });
  final String storeName;
  final List<String> announcements;
  final int cartCount;
  final double topInset;

  @override
  Size get preferredSize =>
      Size.fromHeight(topInset + 56 + (announcements.isNotEmpty ? 30 : 0));

  @override
  Widget build(BuildContext context) {
    return Container(
      decoration: const BoxDecoration(
        color: Colors.white,
        border: Border(bottom: BorderSide(color: kBorderSoft)),
      ),
      child: Padding(
        padding: EdgeInsets.only(top: topInset),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            SizedBox(
              height: 56,
              child: Padding(
                padding: const EdgeInsets.symmetric(horizontal: 16),
                child: Row(
                  children: [
                    // Logo with gold accent
                    Column(
                      mainAxisAlignment: MainAxisAlignment.center,
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          storeName,
                          style: TextStyle(
                            fontFamily: Theme.of(context).textTheme.titleLarge?.fontFamily,
                            color: kPrimary,
                            fontWeight: FontWeight.w800,
                            fontSize: 22,
                            letterSpacing: 3,
                          ),
                        ),
                        Container(
                          margin: const EdgeInsets.only(top: 2),
                          width: 22,
                          height: 2,
                          decoration: BoxDecoration(
                            color: kSecondary,
                            borderRadius: BorderRadius.circular(1),
                          ),
                        ),
                      ],
                    ),
                    const Spacer(),
                    _IconBtn(
                      icon: Icons.search_rounded,
                      onTap: () => context.go('/search'),
                    ),
                    const SizedBox(width: 6),
                    Stack(
                      children: [
                        _IconBtn(
                          icon: Icons.shopping_bag_outlined,
                          onTap: () => context.go('/cart'),
                        ),
                        if (cartCount > 0)
                          Positioned(
                            right: 4,
                            top: 4,
                            child: Container(
                              padding: const EdgeInsets.symmetric(horizontal: 5, vertical: 1),
                              decoration: const BoxDecoration(
                                color: kPrimary,
                                shape: BoxShape.circle,
                              ),
                              constraints: const BoxConstraints(minWidth: 18, minHeight: 18),
                              child: Text(
                                '$cartCount',
                                textAlign: TextAlign.center,
                                style: const TextStyle(
                                  color: Colors.white,
                                  fontSize: 10,
                                  fontWeight: FontWeight.w700,
                                ),
                              ),
                            ),
                          ),
                      ],
                    ),
                  ],
                ),
              ),
            ),
            if (announcements.isNotEmpty)
              Container(
                width: double.infinity,
                padding: const EdgeInsets.symmetric(vertical: 7, horizontal: 16),
                decoration: const BoxDecoration(
                  gradient: LinearGradient(
                    colors: [kPrimary, kPrimaryDark],
                  ),
                ),
                child: Text(
                  announcements.first,
                  textAlign: TextAlign.center,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(
                    color: Colors.white,
                    fontSize: 11,
                    letterSpacing: 0.5,
                    fontWeight: FontWeight.w500,
                  ),
                ),
              ),
          ],
        ),
      ),
    );
  }
}

class _IconBtn extends StatelessWidget {
  const _IconBtn({required this.icon, required this.onTap});
  final IconData icon;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return InkResponse(
      onTap: onTap,
      radius: 22,
      child: Container(
        width: 40,
        height: 40,
        alignment: Alignment.center,
        child: Icon(icon, size: 22, color: kTextPrimary),
      ),
    );
  }
}

class _FloatingNav extends StatelessWidget {
  const _FloatingNav({required this.currentIndex});
  final int currentIndex;

  static const _items = <({IconData icon, IconData active, String label, String path})>[
    (icon: Icons.home_outlined, active: Icons.home_rounded, label: 'Home', path: '/'),
    (icon: Icons.grid_view_outlined, active: Icons.grid_view_rounded, label: 'Shop', path: '/shop'),
    (icon: Icons.search_rounded, active: Icons.search_rounded, label: 'Search', path: '/search'),
    (icon: Icons.shopping_bag_outlined, active: Icons.shopping_bag_rounded, label: 'Cart', path: '/cart'),
    (icon: Icons.person_outline_rounded, active: Icons.person_rounded, label: 'Account', path: '/profile'),
  ];

  @override
  Widget build(BuildContext context) {
    return SafeArea(
      top: false,
      child: Padding(
        padding: const EdgeInsets.fromLTRB(16, 0, 16, 12),
        child: Container(
          decoration: BoxDecoration(
            color: Colors.white,
            borderRadius: BorderRadius.circular(kRadiusFull),
            boxShadow: const [
              BoxShadow(color: Color(0x1A2D1B14), blurRadius: 24, offset: Offset(0, 8)),
            ],
            border: Border.all(color: kBorderSoft),
          ),
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 6),
            child: Row(
              mainAxisAlignment: MainAxisAlignment.spaceEvenly,
              children: List.generate(_items.length, (i) {
                final item = _items[i];
                final active = i == currentIndex;
                return Expanded(
                  child: InkWell(
                    onTap: () => context.go(item.path),
                    borderRadius: BorderRadius.circular(kRadiusFull),
                    child: AnimatedContainer(
                      duration: const Duration(milliseconds: 220),
                      curve: Curves.easeOut,
                      padding: EdgeInsets.symmetric(
                        horizontal: active ? 14 : 10,
                        vertical: 10,
                      ),
                      decoration: BoxDecoration(
                        color: active ? kPrimary : Colors.transparent,
                        borderRadius: BorderRadius.circular(kRadiusFull),
                      ),
                      child: Row(
                        mainAxisAlignment: MainAxisAlignment.center,
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Icon(
                            active ? item.active : item.icon,
                            color: active ? Colors.white : kTextSecondary,
                            size: 20,
                          ),
                          if (active) ...[
                            const SizedBox(width: 6),
                            Flexible(
                              child: Text(
                                item.label,
                                overflow: TextOverflow.ellipsis,
                                style: const TextStyle(
                                  color: Colors.white,
                                  fontSize: 12,
                                  fontWeight: FontWeight.w600,
                                ),
                              ),
                            ),
                          ],
                        ],
                      ),
                    ),
                  ),
                );
              }),
            ),
          ),
        ),
      ),
    );
  }
}
