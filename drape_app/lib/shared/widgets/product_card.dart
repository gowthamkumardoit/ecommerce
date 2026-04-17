import 'package:cached_network_image/cached_network_image.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';

import '../../app/theme.dart';
import '../../data/models/product.dart';
import '../../data/providers.dart';

final _inr = NumberFormat.currency(locale: 'en_IN', symbol: '₹', decimalDigits: 0);

/// Map common color name → swatch color for the color dots.
Color? _colorFor(String name) {
  final key = name.toLowerCase().trim();
  const map = <String, Color>{
    'red': Color(0xFFB91C1C),
    'maroon': Color(0xFF6B0F20),
    'pink': Color(0xFFEC4899),
    'green': Color(0xFF16A34A),
    'emerald': Color(0xFF059669),
    'blue': Color(0xFF2563EB),
    'purple': Color(0xFF7E22CE),
    'gold': Color(0xFFD4A843),
    'yellow': Color(0xFFF59E0B),
    'beige': Color(0xFFD6C4A4),
    'white': Colors.white,
    'black': Colors.black,
    'silver': Color(0xFFC0C0C0),
    'orange': Color(0xFFEA580C),
    'brown': Color(0xFF7C2D12),
    'grey': Color(0xFF6B7280),
    'gray': Color(0xFF6B7280),
    'multi': kSecondary,
  };
  for (final entry in map.entries) {
    if (key.contains(entry.key)) return entry.value;
  }
  return null;
}

class ProductCard extends ConsumerWidget {
  const ProductCard({super.key, required this.product});
  final Product product;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final wishlist = ref.watch(wishlistProvider);
    final auth = ref.watch(authStateProvider).valueOrNull;
    final inWishlist = wishlist.contains(product.slug);
    final lowStock = product.stock > 0 &&
        product.stock <= (product.lowStockThreshold ?? 5);

    return InkWell(
      onTap: () => context.push('/product/${product.slug}'),
      borderRadius: BorderRadius.circular(kRadiusMd),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisSize: MainAxisSize.min,
        children: [
          // Image card with floating chips
          AspectRatio(
            aspectRatio: 4 / 5,
            child: Stack(
              children: [
                Positioned.fill(
                  child: Container(
                    decoration: BoxDecoration(
                      color: kSurface,
                      borderRadius: BorderRadius.circular(kRadiusMd),
                      boxShadow: kShadowSoft,
                    ),
                    clipBehavior: Clip.antiAlias,
                    child: product.firstImage != null
                        ? CachedNetworkImage(
                            imageUrl: product.firstImage!,
                            fit: BoxFit.cover,
                            placeholder: (_, __) => Container(color: kSurface),
                            errorWidget: (_, __, ___) => const Center(
                              child: Icon(Icons.image_outlined, color: kBorder, size: 32),
                            ),
                          )
                        : Container(color: kSurface),
                  ),
                ),
                // Badges
                Positioned(
                  top: 10,
                  left: 10,
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      if (product.discountPercent > 0) _pill('-${product.discountPercent}%', kError),
                      if (product.bestseller) _pill('Bestseller', kSecondary, fg: kTextPrimary),
                      if (product.tags.contains('new')) _pill('New', kAccent),
                      if (product.stock == 0)
                        _pill('Sold Out', Colors.black.withValues(alpha: 0.7))
                      else if (lowStock)
                        _pill('Only ${product.stock} left', kWarning),
                    ],
                  ),
                ),
                // Heart
                if (auth != null)
                  Positioned(
                    top: 6,
                    right: 6,
                    child: Material(
                      color: Colors.white.withValues(alpha: 0.9),
                      shape: const CircleBorder(),
                      child: InkWell(
                        customBorder: const CircleBorder(),
                        onTap: () => ref.read(wishlistToggleProvider(auth.uid))(product.slug),
                        child: Padding(
                          padding: const EdgeInsets.all(8),
                          child: Icon(
                            inWishlist ? Icons.favorite : Icons.favorite_outline,
                            color: inWishlist ? kPrimary : kTextSecondary,
                            size: 18,
                          ),
                        ),
                      ),
                    ),
                  ),
              ],
            ),
          ),
          const SizedBox(height: 10),
          // Details
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 4),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              mainAxisSize: MainAxisSize.min,
              children: [
                Text(
                  (product.fabric ?? product.category.replaceAll('-', ' ')).toUpperCase(),
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(
                    color: kSecondary,
                    fontSize: 9,
                    letterSpacing: 2,
                    fontWeight: FontWeight.w700,
                  ),
                ),
                const SizedBox(height: 4),
                Text(
                  product.name,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(
                    fontSize: 13,
                    fontWeight: FontWeight.w600,
                    color: kTextPrimary,
                    height: 1.2,
                  ),
                ),
                const SizedBox(height: 6),
                // Price row
                Row(
                  crossAxisAlignment: CrossAxisAlignment.end,
                  children: [
                    Flexible(
                      child: FittedBox(
                        fit: BoxFit.scaleDown,
                        alignment: Alignment.centerLeft,
                        child: Text(
                          _inr.format(product.price),
                          style: const TextStyle(
                            color: kTextPrimary,
                            fontWeight: FontWeight.w800,
                            fontSize: 15,
                          ),
                        ),
                      ),
                    ),
                    if (product.compareAtPrice != null && product.compareAtPrice! > product.price) ...[
                      const SizedBox(width: 4),
                      Flexible(
                        child: Text(
                          _inr.format(product.compareAtPrice),
                          overflow: TextOverflow.ellipsis,
                          style: const TextStyle(
                            color: kTextSecondary,
                            decoration: TextDecoration.lineThrough,
                            fontSize: 11,
                          ),
                        ),
                      ),
                    ],
                  ],
                ),
                if (product.color.isNotEmpty) ...[
                  const SizedBox(height: 6),
                  Row(
                    children: [
                      ..._colorSwatches(product.color.take(4)),
                      if (product.color.length > 4) ...[
                        const SizedBox(width: 4),
                        Text(
                          '+${product.color.length - 4}',
                          style: const TextStyle(color: kTextSecondary, fontSize: 10),
                        ),
                      ],
                    ],
                  ),
                ],
              ],
            ),
          ),
        ],
      ),
    );
  }

  Iterable<Widget> _colorSwatches(Iterable<String> colors) sync* {
    var first = true;
    for (final c in colors) {
      if (!first) yield const SizedBox(width: 4);
      first = false;
      final swatch = _colorFor(c) ?? kBorder;
      yield Container(
        width: 12,
        height: 12,
        decoration: BoxDecoration(
          color: swatch,
          shape: BoxShape.circle,
          border: Border.all(color: kBorder, width: 0.5),
        ),
      );
    }
  }

  Widget _pill(String text, Color bg, {Color fg = Colors.white}) {
    return Container(
      margin: const EdgeInsets.only(bottom: 4),
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
      decoration: BoxDecoration(
        color: bg,
        borderRadius: BorderRadius.circular(kRadiusFull),
      ),
      child: Text(
        text,
        style: TextStyle(color: fg, fontSize: 9, fontWeight: FontWeight.w700, letterSpacing: 0.3),
      ),
    );
  }
}

class ProductCardSkeleton extends StatelessWidget {
  const ProductCardSkeleton({super.key});

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        AspectRatio(
          aspectRatio: 4 / 5,
          child: Container(
            decoration: BoxDecoration(
              color: kSurface,
              borderRadius: BorderRadius.circular(kRadiusMd),
            ),
          ),
        ),
        const SizedBox(height: 10),
        Container(height: 10, width: 60, color: kBorderSoft),
        const SizedBox(height: 6),
        Container(height: 12, color: kBorderSoft),
        const SizedBox(height: 4),
        Container(height: 12, width: 80, color: kBorderSoft),
      ],
    );
  }
}
