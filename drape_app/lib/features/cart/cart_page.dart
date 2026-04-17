import 'package:cached_network_image/cached_network_image.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';

import '../../app/theme.dart';
import '../../data/models/order.dart';
import '../../data/providers.dart';

final _inr = NumberFormat.currency(locale: 'en_IN', symbol: '₹', decimalDigits: 0);

class CartPage extends ConsumerStatefulWidget {
  const CartPage({super.key});

  @override
  ConsumerState<CartPage> createState() => _CartPageState();
}

class _CartPageState extends ConsumerState<CartPage> {
  final _couponCtrl = TextEditingController();
  bool _couponLoading = false;

  @override
  void dispose() {
    _couponCtrl.dispose();
    super.dispose();
  }

  Future<void> _applyCoupon(double subtotal) async {
    final code = _couponCtrl.text.trim();
    if (code.isEmpty) return;

    setState(() => _couponLoading = true);
    try {
      final result = await ref.read(firestoreProvider).validateCoupon(code, subtotal);
      ref.read(cartProvider.notifier).setCoupon(result);
      _couponCtrl.clear();
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text('Coupon "${result['code']}" applied! You save ${_inr.format(result['discount'])}'),
            backgroundColor: kSuccess,
            behavior: SnackBarBehavior.floating,
            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(kRadiusSm)),
          ),
        );
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(e.toString()),
            backgroundColor: kError,
            behavior: SnackBarBehavior.floating,
            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(kRadiusSm)),
          ),
        );
      }
    } finally {
      if (mounted) setState(() => _couponLoading = false);
    }
  }

  void _removeCoupon() {
    ref.read(cartProvider.notifier).setCoupon(null);
  }

  @override
  Widget build(BuildContext context) {
    final ref = this.ref;
    final cart = ref.watch(cartProvider);
    final items = cart.items;
    final subtotal = cart.subtotal;
    final discount = cart.discount;
    const threshold = 999;
    final remaining = (threshold - subtotal).clamp(0, threshold).toDouble();
    final shipping = subtotal >= threshold ? 0.0 : 99.0;
    final total = (subtotal - discount + shipping).clamp(0, double.infinity).toDouble();
    final progress = (subtotal / threshold).clamp(0.0, 1.0);

    if (items.isEmpty) {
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
                child: const Icon(Icons.shopping_bag_outlined, size: 44, color: kPrimary),
              ),
              const SizedBox(height: 20),
              Text('Your bag is empty',
                  style: Theme.of(context).textTheme.headlineSmall),
              const SizedBox(height: 8),
              const Text(
                'Discover handpicked sarees crafted by master weavers.',
                textAlign: TextAlign.center,
                style: TextStyle(color: kTextSecondary, height: 1.5),
              ),
              const SizedBox(height: 24),
              SizedBox(
                width: 220,
                child: ElevatedButton.icon(
                  icon: const Icon(Icons.grid_view_rounded, size: 18),
                  label: const Text('Browse Collection'),
                  onPressed: () => context.go('/shop'),
                ),
              ),
            ],
          ),
        ),
      );
    }

    return Column(
      children: [
        Expanded(
          child: ListView(
            padding: const EdgeInsets.fromLTRB(16, 16, 16, 16),
            children: [
              // Free shipping progress card
              Container(
                padding: const EdgeInsets.all(14),
                decoration: BoxDecoration(
                  gradient: LinearGradient(
                    colors: remaining > 0
                        ? [kSecondarySoft, kPrimarySoft.withValues(alpha: 0.4)]
                        : [kSuccess.withValues(alpha: 0.15), kAccent.withValues(alpha: 0.1)],
                    begin: Alignment.topLeft,
                    end: Alignment.bottomRight,
                  ),
                  borderRadius: BorderRadius.circular(kRadiusMd),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Row(
                      children: [
                        Icon(
                          remaining > 0 ? Icons.local_shipping_outlined : Icons.celebration_rounded,
                          size: 18,
                          color: remaining > 0 ? kPrimary : kSuccess,
                        ),
                        const SizedBox(width: 8),
                        Expanded(
                          child: Text(
                            remaining > 0
                                ? 'Add ${_inr.format(remaining)} more for FREE shipping'
                                : 'You\'ve unlocked free shipping!',
                            style: TextStyle(
                              fontSize: 12,
                              fontWeight: FontWeight.w600,
                              color: remaining > 0 ? kTextPrimary : kSuccess,
                            ),
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 10),
                    ClipRRect(
                      borderRadius: BorderRadius.circular(kRadiusFull),
                      child: LinearProgressIndicator(
                        value: progress,
                        minHeight: 6,
                        backgroundColor: Colors.white.withValues(alpha: 0.6),
                        color: remaining > 0 ? kPrimary : kSuccess,
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 16),
              // Items header
              Row(
                children: [
                  Text(
                    '${items.length} ${items.length == 1 ? "item" : "items"}',
                    style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 14),
                  ),
                  const Spacer(),
                  TextButton.icon(
                    icon: const Icon(Icons.add, size: 14),
                    label: const Text('Add more'),
                    onPressed: () => context.go('/shop'),
                    style: TextButton.styleFrom(
                      foregroundColor: kPrimary,
                      padding: const EdgeInsets.symmetric(horizontal: 8),
                      tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                      minimumSize: const Size(0, 32),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 8),
              for (final item in items)
                Padding(
                  padding: const EdgeInsets.only(bottom: 12),
                  child: _CartRow(item: item),
                ),
            ],
          ),
        ),
        // Summary card
        Container(
          padding: const EdgeInsets.fromLTRB(16, 16, 16, 16),
          decoration: BoxDecoration(
            color: Colors.white,
            border: const Border(top: BorderSide(color: kBorderSoft)),
            boxShadow: [
              BoxShadow(
                color: Colors.black.withValues(alpha: 0.05),
                blurRadius: 16,
                offset: const Offset(0, -4),
              ),
            ],
          ),
          child: SafeArea(
            top: false,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              mainAxisSize: MainAxisSize.min,
              children: [
                // Coupon / promo code section
                if (cart.coupon == null)
                  Row(
                    children: [
                      Expanded(
                        child: SizedBox(
                          height: 42,
                          child: TextField(
                            controller: _couponCtrl,
                            textCapitalization: TextCapitalization.characters,
                            style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w600, letterSpacing: 0.5),
                            decoration: InputDecoration(
                              hintText: 'Enter promo code',
                              hintStyle: const TextStyle(color: kTextSecondary, fontWeight: FontWeight.w400, fontSize: 13),
                              prefixIcon: const Padding(
                                padding: EdgeInsets.only(left: 12, right: 8),
                                child: Icon(Icons.local_offer_outlined, size: 18, color: kSecondary),
                              ),
                              prefixIconConstraints: const BoxConstraints(),
                              contentPadding: const EdgeInsets.symmetric(horizontal: 12),
                              filled: true,
                              fillColor: kSurface,
                              border: OutlineInputBorder(
                                borderRadius: BorderRadius.circular(kRadiusSm),
                                borderSide: const BorderSide(color: kBorderSoft),
                              ),
                              enabledBorder: OutlineInputBorder(
                                borderRadius: BorderRadius.circular(kRadiusSm),
                                borderSide: const BorderSide(color: kBorderSoft),
                              ),
                              focusedBorder: OutlineInputBorder(
                                borderRadius: BorderRadius.circular(kRadiusSm),
                                borderSide: const BorderSide(color: kSecondary, width: 1.5),
                              ),
                            ),
                            onSubmitted: (_) => _applyCoupon(subtotal),
                          ),
                        ),
                      ),
                      const SizedBox(width: 10),
                      SizedBox(
                        height: 42,
                        child: ElevatedButton(
                          onPressed: _couponLoading ? null : () => _applyCoupon(subtotal),
                          style: ElevatedButton.styleFrom(
                            backgroundColor: kSecondary,
                            foregroundColor: Colors.white,
                            padding: const EdgeInsets.symmetric(horizontal: 18),
                            shape: RoundedRectangleBorder(
                              borderRadius: BorderRadius.circular(kRadiusSm),
                            ),
                            elevation: 0,
                          ),
                          child: _couponLoading
                              ? const SizedBox(
                                  width: 16,
                                  height: 16,
                                  child: CircularProgressIndicator(
                                    strokeWidth: 2,
                                    color: Colors.white,
                                  ),
                                )
                              : const Text('Apply', style: TextStyle(fontWeight: FontWeight.w700, fontSize: 13)),
                        ),
                      ),
                    ],
                  )
                else
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
                    decoration: BoxDecoration(
                      gradient: LinearGradient(
                        colors: [kSuccess.withValues(alpha: 0.1), kSecondarySoft.withValues(alpha: 0.5)],
                        begin: Alignment.centerLeft,
                        end: Alignment.centerRight,
                      ),
                      borderRadius: BorderRadius.circular(kRadiusSm),
                      border: Border.all(color: kSuccess.withValues(alpha: 0.3)),
                    ),
                    child: Row(
                      children: [
                        const Icon(Icons.check_circle_rounded, size: 18, color: kSuccess),
                        const SizedBox(width: 8),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                cart.coupon!['code'] as String,
                                style: const TextStyle(
                                  fontWeight: FontWeight.w700,
                                  fontSize: 13,
                                  color: kSuccess,
                                  letterSpacing: 0.5,
                                ),
                              ),
                              Text(
                                'You save ${_inr.format(discount)}',
                                style: TextStyle(fontSize: 11, color: kSuccess.withValues(alpha: 0.8)),
                              ),
                            ],
                          ),
                        ),
                        InkWell(
                          onTap: _removeCoupon,
                          borderRadius: BorderRadius.circular(kRadiusFull),
                          child: Container(
                            padding: const EdgeInsets.all(4),
                            decoration: BoxDecoration(
                              color: kError.withValues(alpha: 0.1),
                              shape: BoxShape.circle,
                            ),
                            child: const Icon(Icons.close, size: 14, color: kError),
                          ),
                        ),
                      ],
                    ),
                  ),
                const SizedBox(height: 12),
                _summaryRow('Subtotal', _inr.format(subtotal)),
                if (discount > 0)
                  _summaryRow(
                    'Discount${cart.coupon != null ? " (${cart.coupon!['code']})" : ''}',
                    '− ${_inr.format(discount)}',
                    valueColor: kSuccess,
                  ),
                _summaryRow(
                  'Shipping',
                  shipping == 0 ? 'FREE' : _inr.format(shipping),
                  valueColor: shipping == 0 ? kSuccess : null,
                ),
                const Padding(
                  padding: EdgeInsets.symmetric(vertical: 8),
                  child: DottedDivider(),
                ),
                Row(
                  children: [
                    const Text('Total', style: TextStyle(fontSize: 17, fontWeight: FontWeight.w700)),
                    const Spacer(),
                    Text(
                      _inr.format(total),
                      style: const TextStyle(
                        fontSize: 22,
                        fontWeight: FontWeight.w800,
                        color: kPrimary,
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 12),
                ElevatedButton.icon(
                  icon: const Icon(Icons.lock_outline, size: 16),
                  label: Text('Secure Checkout · ${_inr.format(total)}'),
                  onPressed: () => context.push('/checkout'),
                ),
              ],
            ),
          ),
        ),
      ],
    );
  }

  Widget _summaryRow(String label, String value, {Color? valueColor}) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 3),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Text(label, style: const TextStyle(color: kTextSecondary, fontSize: 13)),
          Text(
            value,
            style: TextStyle(
              color: valueColor ?? kTextPrimary,
              fontWeight: FontWeight.w600,
              fontSize: 13,
            ),
          ),
        ],
      ),
    );
  }
}

class DottedDivider extends StatelessWidget {
  const DottedDivider({super.key});
  @override
  Widget build(BuildContext context) {
    return LayoutBuilder(
      builder: (_, c) {
        const dashWidth = 4.0;
        const dashGap = 4.0;
        final count = (c.maxWidth / (dashWidth + dashGap)).floor();
        return Row(
          children: List.generate(
            count,
            (_) => Padding(
              padding: const EdgeInsets.symmetric(horizontal: dashGap / 2),
              child: Container(width: dashWidth, height: 1, color: kBorder),
            ),
          ),
        );
      },
    );
  }
}

class _CartRow extends ConsumerWidget {
  const _CartRow({required this.item});
  final CartItem item;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    return Container(
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(kRadiusMd),
        boxShadow: kShadowSoft,
      ),
      child: IntrinsicHeight(
        child: Row(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          ClipRRect(
            borderRadius: BorderRadius.circular(kRadiusSm),
            child: SizedBox(
              width: 84,
              height: 104,
              child: item.image.isNotEmpty
                  ? CachedNetworkImage(
                      imageUrl: item.image,
                      fit: BoxFit.cover,
                      placeholder: (_, __) => Container(color: kSurface),
                    )
                  : Container(color: kSurface),
            ),
          ),
          const SizedBox(width: 14),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Expanded(
                      child: Text(
                        item.name,
                        maxLines: 2,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(
                          fontWeight: FontWeight.w600,
                          fontSize: 13,
                          height: 1.3,
                        ),
                      ),
                    ),
                    InkWell(
                      onTap: () => ref.read(cartProvider.notifier).remove(item),
                      borderRadius: BorderRadius.circular(kRadiusFull),
                      child: const Padding(
                        padding: EdgeInsets.all(4),
                        child: Icon(Icons.close, size: 16, color: kTextSecondary),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 4),
                if (item.color.isNotEmpty || item.size != 'Free Size')
                  Text(
                    [
                      if (item.color.isNotEmpty) item.color,
                      if (item.size != 'Free Size') item.size,
                    ].join(' · '),
                    style: const TextStyle(color: kTextSecondary, fontSize: 11),
                  ),
                const Spacer(),
                Row(
                  children: [
                    Text(
                      _inr.format(item.price * item.quantity),
                      style: const TextStyle(
                        color: kTextPrimary,
                        fontWeight: FontWeight.w800,
                        fontSize: 15,
                      ),
                    ),
                    const Spacer(),
                    Container(
                      padding: const EdgeInsets.all(2),
                      decoration: BoxDecoration(
                        color: kSurface,
                        borderRadius: BorderRadius.circular(kRadiusFull),
                      ),
                      child: Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          _qtyBtn(
                            Icons.remove,
                            item.quantity > 1
                                ? () => ref
                                    .read(cartProvider.notifier)
                                    .updateQuantity(item, item.quantity - 1)
                                : null,
                          ),
                          SizedBox(
                            width: 28,
                            child: Text(
                              '${item.quantity}',
                              textAlign: TextAlign.center,
                              style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 12),
                            ),
                          ),
                          _qtyBtn(
                            Icons.add,
                            () => ref
                                .read(cartProvider.notifier)
                                .updateQuantity(item, item.quantity + 1),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),
        ],
      ),
      ),
    );
  }

  Widget _qtyBtn(IconData icon, VoidCallback? onTap) => Material(
        color: onTap == null ? Colors.transparent : Colors.white,
        shape: const CircleBorder(),
        child: InkWell(
          onTap: onTap,
          customBorder: const CircleBorder(),
          child: Padding(
            padding: const EdgeInsets.all(5),
            child: Icon(icon, size: 12, color: onTap == null ? kBorder : kPrimary),
          ),
        ),
      );
}
