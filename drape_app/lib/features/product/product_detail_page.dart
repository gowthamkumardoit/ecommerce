import 'package:cached_network_image/cached_network_image.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';
import 'package:share_plus/share_plus.dart';

import '../../app/theme.dart';
import '../../data/models/order.dart';
import '../../data/models/product.dart';
import '../../data/providers.dart';
import '../../shared/widgets/image_zoom_viewer.dart';
import '../../shared/widgets/product_card.dart';

final _inr = NumberFormat.currency(locale: 'en_IN', symbol: '₹', decimalDigits: 0);

Color? _swatchFor(String name) {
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

class ProductDetailPage extends ConsumerStatefulWidget {
  const ProductDetailPage({super.key, required this.slug});
  final String slug;

  @override
  ConsumerState<ProductDetailPage> createState() => _ProductDetailPageState();
}

class _ProductDetailPageState extends ConsumerState<ProductDetailPage> {
  Product? _product;
  bool _loading = true;
  int _imgIndex = 0;
  String? _selectedSize;
  String? _selectedColor;
  int _qty = 1;
  bool _descExpanded = false;
  List<Review> _reviews = const [];
  Set<String> _verifiedIds = {};
  final _pageController = PageController();

  @override
  void initState() {
    super.initState();
    _load();
  }

  @override
  void dispose() {
    _pageController.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    final fs = ref.read(firestoreProvider);
    final p = await fs.getProductBySlug(widget.slug);
    if (!mounted) return;
    setState(() {
      _product = p;
      _loading = false;
      _selectedSize = p?.sizes.isNotEmpty == true ? p!.sizes.first : null;
      _selectedColor = p?.color.isNotEmpty == true ? p!.color.first : null;
    });
    if (p != null) {
      ref.read(recentlyViewedProvider.notifier).add(p.id);
      fs.incrementProductViews(p.id).catchError((_) {});
      final reviews = await fs.getReviewsByProduct(p.id, alsoMatch: p.slug);
      final verified = await fs.getVerifiedBuyerIds(p.id, slug: p.slug);
      if (mounted) setState(() { _reviews = reviews; _verifiedIds = verified; });
    }
  }

  @override
  Widget build(BuildContext context) {
    if (_loading) {
      return const Scaffold(
        backgroundColor: kBg,
        body: Center(child: CircularProgressIndicator(color: kPrimary)),
      );
    }
    final p = _product;
    if (p == null) {
      return Scaffold(
        appBar: AppBar(),
        body: const Center(child: Text('Product not found')),
      );
    }

    final wishlist = ref.watch(wishlistProvider);
    final auth = ref.watch(authStateProvider).valueOrNull;
    final inWishlist = wishlist.contains(p.slug);
    final outOfStock = p.stock == 0;
    final lowStock = p.stock > 0 && p.stock <= (p.lowStockThreshold ?? 5);
    final avgRating = _reviews.isEmpty
        ? 0.0
        : _reviews.fold<int>(0, (s, r) => s + r.rating) / _reviews.length;

    return Scaffold(
      backgroundColor: kBg,
      body: CustomScrollView(
        slivers: [
          SliverAppBar(
            backgroundColor: Colors.transparent,
            elevation: 0,
            scrolledUnderElevation: 0,
            pinned: false,
            floating: true,
            leadingWidth: 56,
            leading: Padding(
              padding: const EdgeInsets.only(left: 12, top: 8),
              child: _RoundIconBtn(
                icon: Icons.arrow_back,
                onTap: () => context.canPop() ? context.pop() : context.go('/'),
              ),
            ),
            actions: [
              if (auth != null)
                Padding(
                  padding: const EdgeInsets.only(top: 8),
                  child: _RoundIconBtn(
                    icon: inWishlist ? Icons.favorite : Icons.favorite_outline,
                    color: inWishlist ? kPrimary : kTextPrimary,
                    onTap: () => ref.read(wishlistToggleProvider(auth.uid))(p.slug),
                  ),
                ),
              const SizedBox(width: 8),
              Padding(
                padding: const EdgeInsets.only(top: 8),
                child: _RoundIconBtn(
                  icon: Icons.share_outlined,
                  onTap: () => Share.share(
                    '${p.name} — ${_inr.format(p.price)}\nCheck it out on Drape!',
                    subject: p.name,
                  ),
                ),
              ),
              const SizedBox(width: 8),
              Padding(
                padding: const EdgeInsets.only(top: 8),
                child: _RoundIconBtn(
                  icon: Icons.shopping_bag_outlined,
                  onTap: () => context.push('/cart'),
                ),
              ),
              const SizedBox(width: 12),
            ],
          ),
          SliverToBoxAdapter(
            child: SizedBox(
              height: MediaQuery.of(context).size.width * 1.15,
              child: Stack(
                children: [
                  PageView.builder(
                    controller: _pageController,
                    itemCount: p.images.length,
                    onPageChanged: (i) => setState(() => _imgIndex = i),
                    itemBuilder: (_, i) => GestureDetector(
                      onTap: () => ImageZoomViewer.open(
                        context,
                        images: p.images,
                        initialIndex: i,
                      ),
                      child: Container(
                        color: kSurface,
                        child: p.images.isEmpty
                            ? const Center(child: Icon(Icons.image_outlined, color: kBorder, size: 40))
                            : CachedNetworkImage(
                                imageUrl: p.images[i],
                                fit: BoxFit.cover,
                                width: double.infinity,
                                placeholder: (_, __) => Container(color: kSurface),
                              ),
                      ),
                    ),
                  ),
                  // Badges
                  Positioned(
                    top: 80,
                    left: 16,
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        if (p.discountPercent > 0) _badge('-${p.discountPercent}%', kError),
                        if (p.bestseller) _badge('Bestseller', kSecondary, fg: kTextPrimary),
                        if (p.tags.contains('new')) _badge('New', kAccent),
                      ],
                    ),
                  ),
                  // Image counter pill
                  if (p.images.length > 1)
                    Positioned(
                      bottom: 16,
                      right: 16,
                      child: Container(
                        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
                        decoration: BoxDecoration(
                          color: Colors.black.withValues(alpha: 0.55),
                          borderRadius: BorderRadius.circular(kRadiusFull),
                        ),
                        child: Text(
                          '${_imgIndex + 1} / ${p.images.length}',
                          style: const TextStyle(color: Colors.white, fontSize: 11, fontWeight: FontWeight.w600),
                        ),
                      ),
                    ),
                  // Page dots
                  if (p.images.length > 1)
                    Positioned(
                      bottom: 16,
                      left: 0,
                      right: 0,
                      child: Row(
                        mainAxisAlignment: MainAxisAlignment.center,
                        children: List.generate(p.images.length, (i) {
                          final active = i == _imgIndex;
                          return AnimatedContainer(
                            duration: const Duration(milliseconds: 250),
                            margin: const EdgeInsets.symmetric(horizontal: 3),
                            width: active ? 18 : 6,
                            height: 6,
                            decoration: BoxDecoration(
                              color: active ? Colors.white : Colors.white.withValues(alpha: 0.5),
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
          // Body card - sits on top with rounded top corners
          SliverToBoxAdapter(
            child: Transform.translate(
              offset: const Offset(0, -24),
              child: Container(
                decoration: const BoxDecoration(
                  color: kBg,
                  borderRadius: BorderRadius.vertical(top: Radius.circular(28)),
                ),
                padding: const EdgeInsets.fromLTRB(20, 24, 20, 24),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    // Eyebrow
                    Text(
                      (p.fabric ?? p.category.replaceAll('-', ' ')).toUpperCase(),
                      style: const TextStyle(
                        color: kSecondary,
                        fontSize: 10,
                        letterSpacing: 2.5,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                    const SizedBox(height: 8),
                    Text(
                      p.name,
                      style: Theme.of(context).textTheme.headlineSmall?.copyWith(height: 1.2),
                    ),
                    if (_reviews.isNotEmpty) ...[
                      const SizedBox(height: 8),
                      Row(
                        children: [
                          ...List.generate(5, (i) => Icon(
                                i < avgRating.round() ? Icons.star_rounded : Icons.star_outline_rounded,
                                size: 16,
                                color: kSecondary,
                              )),
                          const SizedBox(width: 6),
                          Text(
                            '${avgRating.toStringAsFixed(1)} · ${_reviews.length} reviews',
                            style: const TextStyle(color: kTextSecondary, fontSize: 12),
                          ),
                        ],
                      ),
                    ],
                    const SizedBox(height: 14),
                    // Price row
                    Row(
                      crossAxisAlignment: CrossAxisAlignment.end,
                      children: [
                        Text(
                          _inr.format(p.price),
                          style: const TextStyle(
                            color: kPrimary,
                            fontSize: 26,
                            fontWeight: FontWeight.w800,
                          ),
                        ),
                        if (p.compareAtPrice != null && p.compareAtPrice! > p.price) ...[
                          const SizedBox(width: 10),
                          Padding(
                            padding: const EdgeInsets.only(bottom: 4),
                            child: Text(
                              _inr.format(p.compareAtPrice),
                              style: const TextStyle(
                                color: kTextSecondary,
                                fontSize: 14,
                                decoration: TextDecoration.lineThrough,
                              ),
                            ),
                          ),
                          const SizedBox(width: 8),
                          Padding(
                            padding: const EdgeInsets.only(bottom: 4),
                            child: Container(
                              padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
                              decoration: BoxDecoration(
                                color: kSuccess.withValues(alpha: 0.12),
                                borderRadius: BorderRadius.circular(kRadiusFull),
                              ),
                              child: Text(
                                'Save ${p.discountPercent}%',
                                style: const TextStyle(
                                  color: kSuccess,
                                  fontSize: 11,
                                  fontWeight: FontWeight.w700,
                                ),
                              ),
                            ),
                          ),
                        ],
                      ],
                    ),
                    const SizedBox(height: 10),
                    // Stock pill
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                      decoration: BoxDecoration(
                        color: outOfStock
                            ? kError.withValues(alpha: 0.1)
                            : lowStock
                                ? kWarning.withValues(alpha: 0.1)
                                : kSuccess.withValues(alpha: 0.1),
                        borderRadius: BorderRadius.circular(kRadiusFull),
                      ),
                      child: Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Icon(
                            outOfStock
                                ? Icons.remove_circle_outline
                                : lowStock
                                    ? Icons.timelapse
                                    : Icons.check_circle_outline,
                            size: 13,
                            color: outOfStock ? kError : (lowStock ? kWarning : kSuccess),
                          ),
                          const SizedBox(width: 6),
                          Text(
                            outOfStock
                                ? 'Out of stock'
                                : lowStock
                                    ? 'Only ${p.stock} left'
                                    : 'In stock',
                            style: TextStyle(
                              color: outOfStock ? kError : (lowStock ? kWarning : kSuccess),
                              fontSize: 11,
                              fontWeight: FontWeight.w700,
                            ),
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(height: 24),

                    // Color picker
                    if (p.color.length > 1) ...[
                      _sectionLabel('Color', _selectedColor ?? ''),
                      const SizedBox(height: 12),
                      Wrap(
                        spacing: 12,
                        runSpacing: 12,
                        children: p.color.map((c) {
                          final active = _selectedColor == c;
                          final swatch = _swatchFor(c) ?? kBorder;
                          return GestureDetector(
                            onTap: () => setState(() => _selectedColor = c),
                            child: AnimatedContainer(
                              duration: const Duration(milliseconds: 200),
                              padding: const EdgeInsets.all(3),
                              decoration: BoxDecoration(
                                shape: BoxShape.circle,
                                border: Border.all(
                                  color: active ? kPrimary : Colors.transparent,
                                  width: 2,
                                ),
                              ),
                              child: Container(
                                width: 28,
                                height: 28,
                                decoration: BoxDecoration(
                                  color: swatch,
                                  shape: BoxShape.circle,
                                  border: Border.all(color: kBorder, width: 0.5),
                                ),
                                child: active
                                    ? Icon(
                                        Icons.check,
                                        size: 16,
                                        color: swatch.computeLuminance() > 0.6 ? Colors.black : Colors.white,
                                      )
                                    : null,
                              ),
                            ),
                          );
                        }).toList(),
                      ),
                      const SizedBox(height: 24),
                    ],

                    // Size picker
                    if (p.sizes.length > 1) ...[
                      Row(
                        children: [
                          _sectionLabel('Size', _selectedSize ?? ''),
                          const Spacer(),
                          TextButton(
                            onPressed: () {},
                            style: TextButton.styleFrom(
                              padding: EdgeInsets.zero,
                              minimumSize: const Size(0, 0),
                              tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                              foregroundColor: kPrimary,
                            ),
                            child: const Text('Size guide', style: TextStyle(fontSize: 12, fontWeight: FontWeight.w600)),
                          ),
                        ],
                      ),
                      const SizedBox(height: 12),
                      Wrap(
                        spacing: 8,
                        runSpacing: 8,
                        children: p.sizes.map((s) {
                          final active = _selectedSize == s;
                          return GestureDetector(
                            onTap: () => setState(() => _selectedSize = s),
                            child: AnimatedContainer(
                              duration: const Duration(milliseconds: 180),
                              padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 10),
                              decoration: BoxDecoration(
                                color: active ? kPrimary : Colors.white,
                                borderRadius: BorderRadius.circular(kRadiusFull),
                                border: Border.all(
                                  color: active ? kPrimary : kBorder,
                                  width: 1.2,
                                ),
                              ),
                              child: Text(
                                s,
                                style: TextStyle(
                                  color: active ? Colors.white : kTextPrimary,
                                  fontSize: 12,
                                  fontWeight: FontWeight.w600,
                                  letterSpacing: 0.3,
                                ),
                              ),
                            ),
                          );
                        }).toList(),
                      ),
                      const SizedBox(height: 24),
                    ],

                    // Quantity
                    Row(
                      children: [
                        const Text('Quantity', style: TextStyle(fontWeight: FontWeight.w700, fontSize: 14)),
                        const Spacer(),
                        _QtyStepper(
                          quantity: _qty,
                          maxQuantity: p.stock,
                          onChanged: (q) => setState(() => _qty = q),
                        ),
                      ],
                    ),
                    const SizedBox(height: 28),

                    // Description
                    if (p.description.isNotEmpty) ...[
                      const Text('About this piece', style: TextStyle(fontWeight: FontWeight.w700, fontSize: 15)),
                      const SizedBox(height: 10),
                      AnimatedCrossFade(
                        duration: const Duration(milliseconds: 200),
                        crossFadeState: _descExpanded ? CrossFadeState.showSecond : CrossFadeState.showFirst,
                        firstChild: Text(
                          p.description,
                          maxLines: 4,
                          overflow: TextOverflow.ellipsis,
                          style: const TextStyle(color: kTextSecondary, height: 1.6, fontSize: 13),
                        ),
                        secondChild: Text(
                          p.description,
                          style: const TextStyle(color: kTextSecondary, height: 1.6, fontSize: 13),
                        ),
                      ),
                      if (p.description.length > 200)
                        TextButton(
                          onPressed: () => setState(() => _descExpanded = !_descExpanded),
                          style: TextButton.styleFrom(
                            padding: EdgeInsets.zero,
                            alignment: Alignment.centerLeft,
                            minimumSize: const Size(0, 32),
                            tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                            foregroundColor: kPrimary,
                          ),
                          child: Text(
                            _descExpanded ? 'Show less' : 'Read more',
                            style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w600),
                          ),
                        ),
                      const SizedBox(height: 24),
                    ],

                    // Trust strip
                    _TrustStrip(),
                    const SizedBox(height: 28),

                    _ReviewsSection(reviews: _reviews, verifiedBuyerIds: _verifiedIds, avgRating: avgRating),
                    if (auth != null) ...[
                      const SizedBox(height: 16),
                      OutlinedButton.icon(
                        icon: const Icon(Icons.rate_review_outlined, size: 18),
                        label: const Text('Write a Review'),
                        onPressed: () => context.push('/write-review/${p.id}?name=${Uri.encodeComponent(p.name)}'),
                      ),
                    ],
                    const SizedBox(height: 32),
                  ],
                ),
              ),
            ),
          ),
          // Related products
          SliverToBoxAdapter(
            child: Consumer(
              builder: (context, ref, _) {
                final productsAsync = ref.watch(productsProvider);
                return productsAsync.when(
                  data: (all) {
                    final related = all
                        .where((x) => x.category == p.category && x.id != p.id)
                        .take(8)
                        .toList();
                    if (related.isEmpty) return const SizedBox(height: 80);
                    return Padding(
                      padding: const EdgeInsets.only(bottom: 100),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Padding(
                            padding: const EdgeInsets.symmetric(horizontal: 20),
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  'YOU MAY ALSO LIKE',
                                  style: TextStyle(
                                    color: kSecondary,
                                    fontSize: 10,
                                    letterSpacing: 3,
                                    fontWeight: FontWeight.w700,
                                  ),
                                ),
                                const SizedBox(height: 4),
                                const Text(
                                  'Similar Pieces',
                                  style: TextStyle(
                                    fontSize: 20,
                                    fontWeight: FontWeight.w700,
                                    color: kTextPrimary,
                                  ),
                                ),
                              ],
                            ),
                          ),
                          const SizedBox(height: 14),
                          SizedBox(
                            height: 330,
                            child: ListView.separated(
                              padding: const EdgeInsets.symmetric(horizontal: 20),
                              scrollDirection: Axis.horizontal,
                              itemCount: related.length,
                              separatorBuilder: (_, __) => const SizedBox(width: 12),
                              itemBuilder: (_, i) => SizedBox(
                                width: 180,
                                child: ProductCard(product: related[i]),
                              ),
                            ),
                          ),
                        ],
                      ),
                    );
                  },
                  loading: () => const SizedBox(height: 80),
                  error: (_, __) => const SizedBox(height: 80),
                );
              },
            ),
          ),
        ],
      ),
      bottomNavigationBar: SafeArea(
        child: Container(
          padding: const EdgeInsets.fromLTRB(16, 12, 16, 12),
          decoration: BoxDecoration(
            color: Colors.white,
            border: const Border(top: BorderSide(color: kBorderSoft)),
            boxShadow: [
              BoxShadow(
                color: Colors.black.withValues(alpha: 0.05),
                blurRadius: 12,
                offset: const Offset(0, -4),
              ),
            ],
          ),
          child: Row(
            children: [
              Expanded(
                child: OutlinedButton.icon(
                  icon: const Icon(Icons.shopping_bag_outlined, size: 18),
                  label: const Text('Add to Cart'),
                  onPressed: outOfStock ? null : () => _addToCart(p),
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: ElevatedButton(
                  style: ElevatedButton.styleFrom(
                    backgroundColor: outOfStock ? kBorder : kPrimary,
                  ),
                  onPressed: outOfStock
                      ? null
                      : () { _addToCart(p); context.push('/checkout'); },
                  child: Text(outOfStock ? 'Sold Out' : 'Buy Now'),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _sectionLabel(String title, String value) {
    return Row(
      children: [
        Text(title, style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 14)),
        if (value.isNotEmpty) ...[
          const SizedBox(width: 6),
          Text(': $value', style: const TextStyle(color: kTextSecondary, fontSize: 13)),
        ],
      ],
    );
  }

  Widget _badge(String text, Color bg, {Color fg = Colors.white}) => Container(
        margin: const EdgeInsets.only(bottom: 6),
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
        decoration: BoxDecoration(
          color: bg,
          borderRadius: BorderRadius.circular(kRadiusFull),
        ),
        child: Text(
          text,
          style: TextStyle(color: fg, fontSize: 10, fontWeight: FontWeight.w700, letterSpacing: 0.3),
        ),
      );

  void _addToCart(Product p) {
    ref.read(cartProvider.notifier).add(CartItem(
      productId: p.id,
      name: p.name,
      price: p.price,
      image: p.firstImage ?? '',
      size: _selectedSize ?? 'Free Size',
      color: _selectedColor ?? '',
      quantity: _qty,
    ));
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        behavior: SnackBarBehavior.floating,
        backgroundColor: kPrimary,
        margin: const EdgeInsets.all(16),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(kRadiusMd)),
        content: const Row(
          children: [
            Icon(Icons.check_circle_outline, color: Colors.white, size: 18),
            SizedBox(width: 10),
            Text('Added to cart'),
          ],
        ),
        duration: const Duration(seconds: 2),
      ),
    );
  }
}

class _RoundIconBtn extends StatelessWidget {
  const _RoundIconBtn({required this.icon, required this.onTap, this.color});
  final IconData icon;
  final VoidCallback onTap;
  final Color? color;

  @override
  Widget build(BuildContext context) {
    return Material(
      color: Colors.white.withValues(alpha: 0.95),
      shape: const CircleBorder(),
      elevation: 0,
      child: InkWell(
        onTap: onTap,
        customBorder: const CircleBorder(),
        child: Padding(
          padding: const EdgeInsets.all(10),
          child: Icon(icon, size: 18, color: color ?? kTextPrimary),
        ),
      ),
    );
  }
}

class _QtyStepper extends StatelessWidget {
  const _QtyStepper({required this.quantity, required this.maxQuantity, required this.onChanged});
  final int quantity;
  final int maxQuantity;
  final ValueChanged<int> onChanged;

  @override
  Widget build(BuildContext context) {
    return Container(
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(kRadiusFull),
        border: Border.all(color: kBorder),
      ),
      padding: const EdgeInsets.symmetric(horizontal: 4, vertical: 4),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          _btn(Icons.remove, quantity > 1 ? () => onChanged(quantity - 1) : null),
          SizedBox(
            width: 36,
            child: Text(
              '$quantity',
              textAlign: TextAlign.center,
              style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 14),
            ),
          ),
          _btn(Icons.add, quantity < maxQuantity ? () => onChanged(quantity + 1) : null),
        ],
      ),
    );
  }

  Widget _btn(IconData icon, VoidCallback? onTap) => Material(
        color: onTap == null ? Colors.transparent : kPrimarySoft,
        shape: const CircleBorder(),
        child: InkWell(
          onTap: onTap,
          customBorder: const CircleBorder(),
          child: Padding(
            padding: const EdgeInsets.all(6),
            child: Icon(icon, size: 14, color: onTap == null ? kBorder : kPrimary),
          ),
        ),
      );
}

class _TrustStrip extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(vertical: 14, horizontal: 12),
      decoration: BoxDecoration(
        color: kSecondarySoft,
        borderRadius: BorderRadius.circular(kRadiusMd),
      ),
      child: const Row(
        children: [
          Expanded(child: _TrustItem(icon: Icons.local_shipping_outlined, label: 'Free shipping\nover ₹999')),
          _TrustDivider(),
          Expanded(child: _TrustItem(icon: Icons.refresh_rounded, label: '7-day easy\nreturns')),
          _TrustDivider(),
          Expanded(child: _TrustItem(icon: Icons.verified_outlined, label: 'Authentic\nsourcing')),
        ],
      ),
    );
  }
}

class _TrustItem extends StatelessWidget {
  const _TrustItem({required this.icon, required this.label});
  final IconData icon;
  final String label;
  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        Icon(icon, color: kPrimary, size: 22),
        const SizedBox(height: 6),
        Text(
          label,
          textAlign: TextAlign.center,
          style: const TextStyle(fontSize: 10, color: kTextPrimary, fontWeight: FontWeight.w600, height: 1.3),
        ),
      ],
    );
  }
}

class _TrustDivider extends StatelessWidget {
  const _TrustDivider();
  @override
  Widget build(BuildContext context) => Container(width: 1, height: 32, color: kBorder.withValues(alpha: 0.6));
}

class _ReviewsSection extends StatelessWidget {
  const _ReviewsSection({
    required this.reviews,
    required this.verifiedBuyerIds,
    required this.avgRating,
  });
  final List<Review> reviews;
  final Set<String> verifiedBuyerIds;
  final double avgRating;

  @override
  Widget build(BuildContext context) {
    if (reviews.isEmpty) {
      return Container(
        padding: const EdgeInsets.all(20),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(kRadiusMd),
          border: Border.all(color: kBorderSoft),
        ),
        child: const Column(
          children: [
            Icon(Icons.rate_review_outlined, color: kBorder, size: 32),
            SizedBox(height: 8),
            Text('No reviews yet',
                style: TextStyle(fontWeight: FontWeight.w600, color: kTextPrimary)),
            SizedBox(height: 4),
            Text('Be the first to share your thoughts',
                style: TextStyle(color: kTextSecondary, fontSize: 12)),
          ],
        ),
      );
    }

    final histogram = List<int>.filled(5, 0);
    for (final r in reviews) {
      final idx = (r.rating - 1).clamp(0, 4);
      histogram[idx]++;
    }

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          children: [
            const Text('Reviews',
                style: TextStyle(fontWeight: FontWeight.w700, fontSize: 16)),
            const SizedBox(width: 8),
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
              decoration: BoxDecoration(
                color: kPrimarySoft,
                borderRadius: BorderRadius.circular(kRadiusFull),
              ),
              child: Text(
                '${reviews.length}',
                style: const TextStyle(color: kPrimary, fontSize: 11, fontWeight: FontWeight.w700),
              ),
            ),
          ],
        ),
        const SizedBox(height: 14),
        // Rating summary
        Container(
          padding: const EdgeInsets.all(16),
          decoration: BoxDecoration(
            color: Colors.white,
            borderRadius: BorderRadius.circular(kRadiusMd),
            border: Border.all(color: kBorderSoft),
          ),
          child: Row(
            children: [
              Column(
                children: [
                  Text(avgRating.toStringAsFixed(1),
                      style: const TextStyle(fontSize: 32, fontWeight: FontWeight.w800, color: kTextPrimary)),
                  Row(
                    mainAxisSize: MainAxisSize.min,
                    children: List.generate(5, (i) => Icon(
                          i < avgRating.round() ? Icons.star_rounded : Icons.star_outline_rounded,
                          size: 14,
                          color: kSecondary,
                        )),
                  ),
                  const SizedBox(height: 4),
                  Text('${reviews.length} ratings',
                      style: const TextStyle(color: kTextSecondary, fontSize: 11)),
                ],
              ),
              const SizedBox(width: 20),
              Expanded(
                child: Column(
                  children: List.generate(5, (i) {
                    final stars = 5 - i;
                    final count = histogram[stars - 1];
                    final fraction = reviews.isEmpty ? 0.0 : count / reviews.length;
                    return Padding(
                      padding: const EdgeInsets.symmetric(vertical: 2),
                      child: Row(
                        children: [
                          Text('$stars', style: const TextStyle(fontSize: 11, color: kTextSecondary)),
                          const SizedBox(width: 4),
                          const Icon(Icons.star_rounded, size: 11, color: kSecondary),
                          const SizedBox(width: 8),
                          Expanded(
                            child: ClipRRect(
                              borderRadius: BorderRadius.circular(3),
                              child: LinearProgressIndicator(
                                value: fraction,
                                minHeight: 6,
                                backgroundColor: kBorderSoft,
                                color: kSecondary,
                              ),
                            ),
                          ),
                          const SizedBox(width: 8),
                          SizedBox(
                            width: 24,
                            child: Text('$count',
                                textAlign: TextAlign.right,
                                style: const TextStyle(fontSize: 11, color: kTextSecondary)),
                          ),
                        ],
                      ),
                    );
                  }),
                ),
              ),
            ],
          ),
        ),
        const SizedBox(height: 16),
        ...reviews.take(5).map((r) {
          final isVerified = verifiedBuyerIds.contains(r.userId);
          return Container(
            margin: const EdgeInsets.only(bottom: 12),
            padding: const EdgeInsets.all(14),
            decoration: BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.circular(kRadiusMd),
              border: Border.all(color: kBorderSoft),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    CircleAvatar(
                      radius: 16,
                      backgroundColor: kPrimarySoft,
                      child: Text(
                        r.userName.isNotEmpty ? r.userName[0].toUpperCase() : '?',
                        style: const TextStyle(color: kPrimary, fontWeight: FontWeight.w700, fontSize: 13),
                      ),
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(r.userName,
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 13)),
                          Row(
                            children: List.generate(5, (i) => Icon(
                                  i < r.rating ? Icons.star_rounded : Icons.star_outline_rounded,
                                  size: 12,
                                  color: kSecondary,
                                )),
                          ),
                        ],
                      ),
                    ),
                    if (isVerified)
                      Container(
                        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                        decoration: BoxDecoration(
                          color: kSuccess.withValues(alpha: 0.1),
                          borderRadius: BorderRadius.circular(kRadiusFull),
                        ),
                        child: const Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            Icon(Icons.verified, size: 11, color: kSuccess),
                            SizedBox(width: 3),
                            Text('Verified',
                                style: TextStyle(color: kSuccess, fontSize: 10, fontWeight: FontWeight.w700)),
                          ],
                        ),
                      ),
                  ],
                ),
                const SizedBox(height: 10),
                Text(r.comment, style: const TextStyle(color: kTextPrimary, fontSize: 13, height: 1.5)),
                if (r.adminReply != null) ...[
                  const SizedBox(height: 10),
                  Container(
                    padding: const EdgeInsets.all(10),
                    decoration: BoxDecoration(
                      color: kPrimarySoft.withValues(alpha: 0.5),
                      borderRadius: BorderRadius.circular(kRadiusSm),
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        const Row(
                          children: [
                            Icon(Icons.storefront_outlined, size: 12, color: kPrimary),
                            SizedBox(width: 4),
                            Text('RESPONSE FROM DRAPE',
                                style: TextStyle(color: kPrimary, fontSize: 9, fontWeight: FontWeight.w800, letterSpacing: 1.2)),
                          ],
                        ),
                        const SizedBox(height: 6),
                        Text(r.adminReply!, style: const TextStyle(fontSize: 12, color: kTextPrimary, height: 1.4)),
                      ],
                    ),
                  ),
                ],
              ],
            ),
          );
        }),
      ],
    );
  }
}
