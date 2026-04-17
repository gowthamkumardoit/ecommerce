import 'package:cached_network_image/cached_network_image.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../app/theme.dart';
import '../../data/models/product.dart';
import '../../data/providers.dart';
import '../../shared/widgets/product_card.dart';

class HomePage extends ConsumerWidget {
  const HomePage({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final bannersAsync = ref.watch(bannersProvider);
    final productsAsync = ref.watch(productsProvider);
    final categoriesAsync = ref.watch(categoriesProvider);

    return RefreshIndicator(
      onRefresh: () async {
        ref.invalidate(productsProvider);
        ref.invalidate(bannersProvider);
        ref.invalidate(categoriesProvider);
      },
      child: ListView(
        padding: const EdgeInsets.fromLTRB(0, 12, 0, 120),
        children: [
          // Hero carousel
          bannersAsync.when(
            data: (banners) => banners.isEmpty
                ? const _StaticHero()
                : _HeroCarousel(banners: banners),
            loading: () => const SizedBox(
              height: 380,
              child: Center(child: CircularProgressIndicator(color: kPrimary)),
            ),
            error: (_, __) => const _StaticHero(),
          ),

          const SizedBox(height: 28),

          // Story-circle categories
          categoriesAsync.when(
            data: (cats) => _CategoryStories(categories: cats),
            loading: () => const SizedBox(height: 120),
            error: (_, __) => const SizedBox.shrink(),
          ),

          const SizedBox(height: 32),

          // Featured — horizontal carousel
          productsAsync.when(
            data: (all) {
              final featured = all.where((p) => p.featured).take(8).toList();
              if (featured.isEmpty) return const SizedBox.shrink();
              return _HorizontalSection(
                eyebrow: 'Editor\'s Picks',
                title: 'Featured for You',
                products: featured,
              );
            },
            loading: () => const _HorizontalSkeleton(),
            error: (_, __) => const SizedBox.shrink(),
          ),

          const SizedBox(height: 32),

          // Value props strip (glass-style pills)
          const _ValuePropsStrip(),

          const SizedBox(height: 32),

          // Bestsellers grid
          productsAsync.when(
            data: (all) {
              final bs = all.where((p) => p.bestseller).take(4).toList();
              if (bs.isEmpty) return const SizedBox.shrink();
              return _GridSection(
                eyebrow: 'Most Loved',
                title: 'Bestsellers',
                products: bs,
              );
            },
            loading: () => const SizedBox.shrink(),
            error: (_, __) => const SizedBox.shrink(),
          ),

          const SizedBox(height: 24),

          // Promo card
          const _PromoCard(),

          const SizedBox(height: 32),

          // Recently viewed
          Consumer(
            builder: (context, ref, _) {
              final recentIds = ref.watch(recentlyViewedProvider);
              if (recentIds.isEmpty) return const SizedBox.shrink();
              return productsAsync.when(
                data: (all) {
                  final recent = recentIds
                      .map((id) {
                        try { return all.firstWhere((p) => p.id == id); }
                        catch (_) { return null; }
                      })
                      .whereType<Product>()
                      .take(8)
                      .toList();
                  if (recent.isEmpty) return const SizedBox.shrink();
                  return _HorizontalSection(
                    eyebrow: 'Continue Browsing',
                    title: 'Recently Viewed',
                    products: recent,
                  );
                },
                loading: () => const SizedBox.shrink(),
                error: (_, __) => const SizedBox.shrink(),
              );
            },
          ),
        ],
      ),
    );
  }
}

// ==================================================================
// HERO CAROUSEL — full-bleed editorial
// ==================================================================
class _HeroCarousel extends StatefulWidget {
  const _HeroCarousel({required this.banners});
  final List<BannerDoc> banners;

  @override
  State<_HeroCarousel> createState() => _HeroCarouselState();
}

class _HeroCarouselState extends State<_HeroCarousel> {
  final PageController _controller = PageController();
  int _index = 0;

  @override
  void initState() {
    super.initState();
    _tick();
  }

  void _tick() {
    if (widget.banners.length <= 1) return;
    Future.delayed(const Duration(seconds: 5), () {
      if (!mounted) return;
      final next = (_index + 1) % widget.banners.length;
      _controller.animateToPage(next,
          duration: const Duration(milliseconds: 500),
          curve: Curves.easeInOutCubic);
      _tick();
    });
  }

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 16),
      child: ClipRRect(
        borderRadius: BorderRadius.circular(kRadiusLg),
        child: SizedBox(
          height: 420,
          child: Stack(
            children: [
              PageView.builder(
                controller: _controller,
                onPageChanged: (i) => setState(() => _index = i),
                itemCount: widget.banners.length,
                itemBuilder: (_, i) {
                  final b = widget.banners[i];
                  return Stack(
                    fit: StackFit.expand,
                    children: [
                      CachedNetworkImage(
                        imageUrl: b.image,
                        fit: BoxFit.cover,
                        placeholder: (_, __) => Container(color: kSurface),
                        errorWidget: (_, __, ___) => Container(color: kSurface),
                      ),
                      // Editorial dark-to-transparent gradient (bottom up)
                      Container(
                        decoration: BoxDecoration(
                          gradient: LinearGradient(
                            begin: Alignment.bottomCenter,
                            end: Alignment.topCenter,
                            colors: [
                              kPrimaryDark.withValues(alpha: 0.92),
                              kPrimaryDark.withValues(alpha: 0.3),
                              Colors.transparent,
                            ],
                            stops: const [0.0, 0.5, 1.0],
                          ),
                        ),
                      ),
                      // Top eyebrow chip
                      Positioned(
                        top: 20,
                        left: 20,
                        child: Container(
                          padding: const EdgeInsets.symmetric(
                              horizontal: 12, vertical: 5),
                          decoration: BoxDecoration(
                            color: kSecondary,
                            borderRadius: BorderRadius.circular(kRadiusFull),
                          ),
                          child: const Text(
                            'NEW COLLECTION',
                            style: TextStyle(
                              color: kTextPrimary,
                              fontSize: 10,
                              letterSpacing: 2,
                              fontWeight: FontWeight.w700,
                            ),
                          ),
                        ),
                      ),
                      Positioned(
                        left: 24,
                        right: 24,
                        bottom: 80,
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            Text(
                              b.title,
                              maxLines: 2,
                              overflow: TextOverflow.ellipsis,
                              style: Theme.of(context)
                                  .textTheme
                                  .displaySmall
                                  ?.copyWith(
                                    color: Colors.white,
                                    fontWeight: FontWeight.w800,
                                    height: 1.1,
                                  ),
                            ),
                            if (b.subtitle != null) ...[
                              const SizedBox(height: 10),
                              Text(
                                b.subtitle!,
                                maxLines: 2,
                                overflow: TextOverflow.ellipsis,
                                style: const TextStyle(
                                  color: Colors.white,
                                  fontSize: 13,
                                  height: 1.4,
                                ),
                              ),
                            ],
                            if (b.ctaLabel != null && b.ctaHref != null) ...[
                              const SizedBox(height: 18),
                              ElevatedButton(
                                style: ElevatedButton.styleFrom(
                                  backgroundColor: Colors.white,
                                  foregroundColor: kPrimary,
                                ),
                                onPressed: () {
                                  final href = b.ctaHref!;
                                  if (href.startsWith('/')) context.push(href);
                                },
                                child: Row(
                                  mainAxisSize: MainAxisSize.min,
                                  children: [
                                    Text(b.ctaLabel!),
                                    const SizedBox(width: 6),
                                    const Icon(Icons.arrow_forward_rounded,
                                        size: 16),
                                  ],
                                ),
                              ),
                            ],
                          ],
                        ),
                      ),
                    ],
                  );
                },
              ),
              // Page indicator
              if (widget.banners.length > 1)
                Positioned(
                  left: 0,
                  right: 0,
                  bottom: 20,
                  child: Row(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: List.generate(widget.banners.length, (i) {
                      final active = i == _index;
                      return AnimatedContainer(
                        duration: const Duration(milliseconds: 250),
                        margin: const EdgeInsets.symmetric(horizontal: 3),
                        width: active ? 24 : 6,
                        height: 6,
                        decoration: BoxDecoration(
                          color: active
                              ? Colors.white
                              : Colors.white.withValues(alpha: 0.5),
                          borderRadius: BorderRadius.circular(3),
                        ),
                      );
                    }),
                  ),
                ),
            ],
          ),
        ),
      ),
    );
  }
}

class _StaticHero extends StatelessWidget {
  const _StaticHero();

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 16),
      child: Container(
        height: 380,
        decoration: BoxDecoration(
          gradient: const LinearGradient(
            begin: Alignment.topLeft,
            end: Alignment.bottomRight,
            colors: [kPrimary, kPrimaryDark],
          ),
          borderRadius: BorderRadius.circular(kRadiusLg),
        ),
        padding: const EdgeInsets.all(28),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
              decoration: BoxDecoration(
                color: kSecondary,
                borderRadius: BorderRadius.circular(kRadiusFull),
              ),
              child: const Text(
                'HANDCRAFTED',
                style: TextStyle(
                    color: kTextPrimary,
                    fontSize: 10,
                    letterSpacing: 2,
                    fontWeight: FontWeight.w700),
              ),
            ),
            const SizedBox(height: 16),
            Text(
              'Timeless\nElegance',
              style: Theme.of(context)
                  .textTheme
                  .displayMedium
                  ?.copyWith(color: Colors.white, height: 1.05),
            ),
            const SizedBox(height: 12),
            const Text(
              'Handwoven sarees from master artisans across India.',
              style: TextStyle(color: Colors.white70, fontSize: 13),
            ),
            const SizedBox(height: 24),
            ElevatedButton(
              style: ElevatedButton.styleFrom(
                backgroundColor: Colors.white,
                foregroundColor: kPrimary,
              ),
              onPressed: () => context.push('/shop'),
              child: const Text('Explore Collection'),
            ),
          ],
        ),
      ),
    );
  }
}

// ==================================================================
// STORY-CIRCLE CATEGORIES
// ==================================================================
class _CategoryStories extends StatelessWidget {
  const _CategoryStories({required this.categories});
  final List<CategoryDoc> categories;

  @override
  Widget build(BuildContext context) {
    if (categories.isEmpty) return const SizedBox.shrink();
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const Padding(
          padding: EdgeInsets.symmetric(horizontal: 20),
          child: Text(
            'Shop by Collection',
            style: TextStyle(
                fontSize: 18, fontWeight: FontWeight.w700, color: kTextPrimary),
          ),
        ),
        const SizedBox(height: 14),
        SizedBox(
          height: 110,
          child: ListView.separated(
            padding: const EdgeInsets.symmetric(horizontal: 16),
            scrollDirection: Axis.horizontal,
            itemCount: categories.length,
            separatorBuilder: (_, __) => const SizedBox(width: 14),
            itemBuilder: (_, i) {
              final c = categories[i];
              return SizedBox(
                width: 82,
                child: InkWell(
                  onTap: () => context.push('/shop?category=${c.slug}'),
                  borderRadius: BorderRadius.circular(kRadiusFull),
                  child: Column(
                    children: [
                      // Story-style gradient ring
                      Container(
                        width: 72,
                        height: 72,
                        padding: const EdgeInsets.all(2.5),
                        decoration: const BoxDecoration(
                          shape: BoxShape.circle,
                          gradient: SweepGradient(
                            colors: [kPrimary, kSecondary, kPrimary],
                          ),
                        ),
                        child: Container(
                          padding: const EdgeInsets.all(2),
                          decoration: const BoxDecoration(
                            shape: BoxShape.circle,
                            color: Colors.white,
                          ),
                          child: ClipOval(
                            child: c.image.startsWith('http')
                                ? CachedNetworkImage(
                                    imageUrl: c.image,
                                    fit: BoxFit.cover,
                                    errorWidget: (_, __, ___) => Container(
                                      color: kSurface,
                                      child: const Center(
                                          child: Text('🪷',
                                              style: TextStyle(fontSize: 22))),
                                    ),
                                  )
                                : Container(
                                    color: kSurface,
                                    child: const Center(
                                        child: Text('🪷',
                                            style: TextStyle(fontSize: 22))),
                                  ),
                          ),
                        ),
                      ),
                      const SizedBox(height: 8),
                      Text(
                        c.name,
                        textAlign: TextAlign.center,
                        maxLines: 2,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(
                          fontSize: 11,
                          color: kTextPrimary,
                          fontWeight: FontWeight.w500,
                          height: 1.2,
                        ),
                      ),
                    ],
                  ),
                ),
              );
            },
          ),
        ),
      ],
    );
  }
}

// ==================================================================
// HORIZONTAL PRODUCT CAROUSEL
// ==================================================================
class _HorizontalSection extends StatelessWidget {
  const _HorizontalSection(
      {required this.eyebrow, required this.title, required this.products});
  final String eyebrow;
  final String title;
  final List<Product> products;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 20),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                eyebrow.toUpperCase(),
                style: const TextStyle(
                    color: kSecondary,
                    fontSize: 10,
                    letterSpacing: 3,
                    fontWeight: FontWeight.w700),
              ),
              const SizedBox(height: 4),
              Row(
                children: [
                  Expanded(
                    child: Text(
                      title,
                      style: const TextStyle(
                          fontSize: 22,
                          fontWeight: FontWeight.w700,
                          color: kTextPrimary),
                    ),
                  ),
                  TextButton(
                    onPressed: () => context.push('/shop'),
                    child: const Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Text('See all'),
                        SizedBox(width: 2),
                        Icon(Icons.arrow_forward_rounded, size: 14),
                      ],
                    ),
                  ),
                ],
              ),
            ],
          ),
        ),
        const SizedBox(height: 12),
        SizedBox(
          height: 330,
          child: ListView.separated(
            padding: const EdgeInsets.symmetric(horizontal: 16),
            scrollDirection: Axis.horizontal,
            itemCount: products.length,
            separatorBuilder: (_, __) => const SizedBox(width: 12),
            itemBuilder: (_, i) {
              return SizedBox(
                width: 180,
                child: ProductCard(product: products[i]),
              );
            },
          ),
        ),
      ],
    );
  }
}

// ==================================================================
// GRID SECTION (2 columns)
// ==================================================================
class _GridSection extends StatelessWidget {
  const _GridSection(
      {required this.eyebrow, required this.title, required this.products});
  final String eyebrow;
  final String title;
  final List<Product> products;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 4),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  eyebrow.toUpperCase(),
                  style: const TextStyle(
                      color: kSecondary,
                      fontSize: 10,
                      letterSpacing: 3,
                      fontWeight: FontWeight.w700),
                ),
                const SizedBox(height: 4),
                Text(
                  title,
                  style: const TextStyle(
                      fontSize: 22,
                      fontWeight: FontWeight.w700,
                      color: kTextPrimary),
                ),
              ],
            ),
          ),
          const SizedBox(height: 14),
          GridView.count(
            crossAxisCount: 2,
            shrinkWrap: true,
            physics: const NeverScrollableScrollPhysics(),
            childAspectRatio: 0.53,
            crossAxisSpacing: 12,
            mainAxisSpacing: 18,
            children: products.map((p) => ProductCard(product: p)).toList(),
          ),
        ],
      ),
    );
  }
}

// ==================================================================
// VALUE PROPS STRIP
// ==================================================================
class _ValuePropsStrip extends StatelessWidget {
  const _ValuePropsStrip();

  static const _items = <({IconData icon, String title, String subtitle})>[
    (
      icon: Icons.local_shipping_outlined,
      title: 'Free Shipping',
      subtitle: 'Over ₹999'
    ),
    (
      icon: Icons.verified_outlined,
      title: '100% Authentic',
      subtitle: 'Handloom certified'
    ),
    (
      icon: Icons.restart_alt_rounded,
      title: 'Easy Returns',
      subtitle: '7-day policy'
    ),
  ];

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 16),
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 16),
        decoration: BoxDecoration(
          color: kSecondarySoft,
          borderRadius: BorderRadius.circular(kRadiusLg),
          border: Border.all(color: kSecondary.withValues(alpha: 0.3)),
        ),
        child: Row(
          children: [
            for (int i = 0; i < _items.length; i++) ...[
              if (i > 0)
                Container(
                    width: 1,
                    height: 28,
                    color: kSecondary.withValues(alpha: 0.3)),
              Expanded(
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Icon(_items[i].icon, size: 18, color: kPrimary),
                    const SizedBox(height: 4),
                    Text(
                      _items[i].title,
                      style: const TextStyle(
                        fontSize: 11,
                        fontWeight: FontWeight.w700,
                        color: kTextPrimary,
                      ),
                    ),
                    Text(
                      _items[i].subtitle,
                      style: const TextStyle(
                        fontSize: 9,
                        color: kTextSecondary,
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ],
        ),
      ),
    );
  }
}

// ==================================================================
// PROMO CARD
// ==================================================================
class _PromoCard extends StatelessWidget {
  const _PromoCard();

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 16),
      child: Container(
        decoration: BoxDecoration(
          gradient: const LinearGradient(
            begin: Alignment.topLeft,
            end: Alignment.bottomRight,
            colors: [kPrimary, kPrimaryDark],
          ),
          borderRadius: BorderRadius.circular(kRadiusLg),
          boxShadow: kShadowSoft,
        ),
        padding: const EdgeInsets.all(24),
        child: Row(
          children: [
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Text(
                    'WEDDING SEASON',
                    style: TextStyle(
                        color: kSecondary,
                        fontSize: 10,
                        letterSpacing: 2,
                        fontWeight: FontWeight.w700),
                  ),
                  const SizedBox(height: 6),
                  Text(
                    'Up to 30%\noff',
                    style: Theme.of(context).textTheme.headlineMedium?.copyWith(
                          color: Colors.white,
                          height: 1.1,
                        ),
                  ),
                  const SizedBox(height: 14),
                  ElevatedButton(
                    style: ElevatedButton.styleFrom(
                      backgroundColor: kSecondary,
                      foregroundColor: kTextPrimary,
                      padding: const EdgeInsets.symmetric(
                          horizontal: 18, vertical: 10),
                    ),
                    onPressed: () => context.push('/shop?tag=wedding'),
                    child: const Text('Shop Bridal'),
                  ),
                ],
              ),
            ),
            const Text('🌸', style: TextStyle(fontSize: 60)),
          ],
        ),
      ),
    );
  }
}

class _HorizontalSkeleton extends StatelessWidget {
  const _HorizontalSkeleton();

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      height: 330,
      child: ListView.separated(
        padding: const EdgeInsets.symmetric(horizontal: 16),
        scrollDirection: Axis.horizontal,
        itemCount: 3,
        separatorBuilder: (_, __) => const SizedBox(width: 12),
        itemBuilder: (_, __) =>
            const SizedBox(width: 180, child: ProductCardSkeleton()),
      ),
    );
  }
}
