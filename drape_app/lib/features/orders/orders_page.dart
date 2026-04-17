import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';

import '../../app/theme.dart';
import '../../data/models/order.dart';
import '../../data/providers.dart';

final _inr = NumberFormat.currency(locale: 'en_IN', symbol: '₹', decimalDigits: 0);

final _ordersProvider = FutureProvider.family<List<OrderDoc>, String>((ref, uid) async {
  final fs = ref.watch(firestoreProvider);
  return fs.getOrdersByUser(uid);
});

class OrdersPage extends ConsumerWidget {
  const OrdersPage({super.key});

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
                child: const Icon(Icons.lock_outline_rounded, size: 44, color: kPrimary),
              ),
              const SizedBox(height: 20),
              Text('Sign in for orders',
                  style: Theme.of(context).textTheme.headlineSmall),
              const SizedBox(height: 8),
              const Text(
                'View past orders and track shipments.',
                textAlign: TextAlign.center,
                style: TextStyle(color: kTextSecondary),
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

    final ordersAsync = ref.watch(_ordersProvider(auth.uid));
    return RefreshIndicator(
      color: kPrimary,
      onRefresh: () async => ref.refresh(_ordersProvider(auth.uid)),
      child: ordersAsync.when(
        data: (orders) {
          if (orders.isEmpty) {
            return ListView(
              padding: const EdgeInsets.all(24),
              children: [
                const SizedBox(height: 60),
                Center(
                  child: Container(
                    width: 96,
                    height: 96,
                    decoration: const BoxDecoration(
                      color: kPrimarySoft,
                      shape: BoxShape.circle,
                    ),
                    child: const Icon(Icons.inventory_2_outlined, size: 44, color: kPrimary),
                  ),
                ),
                const SizedBox(height: 20),
                Text(
                  'No orders yet',
                  textAlign: TextAlign.center,
                  style: Theme.of(context).textTheme.headlineSmall,
                ),
                const SizedBox(height: 8),
                const Text(
                  'When you place an order, it will appear here.',
                  textAlign: TextAlign.center,
                  style: TextStyle(color: kTextSecondary),
                ),
                const SizedBox(height: 20),
                Center(
                  child: SizedBox(
                    width: 220,
                    child: ElevatedButton.icon(
                      icon: const Icon(Icons.grid_view_rounded, size: 18),
                      label: const Text('Browse Collection'),
                      onPressed: () => context.go('/shop'),
                    ),
                  ),
                ),
              ],
            );
          }
          return ListView.separated(
            padding: const EdgeInsets.fromLTRB(16, 16, 16, 120),
            itemCount: orders.length,
            separatorBuilder: (_, __) => const SizedBox(height: 12),
            itemBuilder: (_, i) => _OrderCard(order: orders[i]),
          );
        },
        loading: () => const Center(child: CircularProgressIndicator(color: kPrimary)),
        error: (e, _) => Center(child: Text('Failed: $e')),
      ),
    );
  }
}

class _OrderCard extends StatelessWidget {
  const _OrderCard({required this.order});
  final OrderDoc order;

  @override
  Widget build(BuildContext context) {
    final statusMeta = _statusMeta(order.status);
    final statusColor = statusMeta.$1;
    final statusIcon = statusMeta.$2;

    return InkWell(
      onTap: () => context.push('/order/${order.id}'),
      borderRadius: BorderRadius.circular(kRadiusMd),
      child: Container(
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(kRadiusMd),
        boxShadow: kShadowSoft,
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // Header row
          Padding(
            padding: const EdgeInsets.fromLTRB(14, 14, 14, 12),
            child: Row(
              children: [
                Container(
                  width: 38,
                  height: 38,
                  decoration: BoxDecoration(
                    color: statusColor.withValues(alpha: 0.12),
                    borderRadius: BorderRadius.circular(kRadiusSm),
                  ),
                  child: Icon(statusIcon, color: statusColor, size: 18),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        order.items.map((i) => i.name).join(', '),
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 14),
                      ),
                      if (order.createdAt != null)
                        Text(
                          DateFormat('d MMM yyyy · hh:mm a').format(order.createdAt!),
                          style: const TextStyle(fontSize: 11, color: kTextSecondary),
                        ),
                    ],
                  ),
                ),
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                  decoration: BoxDecoration(
                    color: statusColor.withValues(alpha: 0.12),
                    borderRadius: BorderRadius.circular(kRadiusFull),
                  ),
                  child: Text(
                    order.status.toUpperCase(),
                    style: TextStyle(
                      color: statusColor,
                      fontSize: 10,
                      fontWeight: FontWeight.w800,
                      letterSpacing: 0.5,
                    ),
                  ),
                ),
              ],
            ),
          ),
          const Divider(height: 1, color: kBorderSoft),
          // Body
          Padding(
            padding: const EdgeInsets.all(14),
            child: Row(
              children: [
                const Icon(Icons.shopping_bag_outlined, size: 14, color: kTextSecondary),
                const SizedBox(width: 6),
                Text(
                  '${order.items.length} ${order.items.length > 1 ? "items" : "item"}',
                  style: const TextStyle(fontSize: 12, color: kTextSecondary),
                ),
                const Spacer(),
                Text(
                  _inr.format(order.total),
                  style: const TextStyle(
                    color: kPrimary,
                    fontWeight: FontWeight.w800,
                    fontSize: 16,
                  ),
                ),
              ],
            ),
          ),
          if (order.courier != null)
            Container(
              margin: const EdgeInsets.fromLTRB(14, 0, 14, 14),
              padding: const EdgeInsets.all(10),
              decoration: BoxDecoration(
                color: kSecondarySoft.withValues(alpha: 0.4),
                borderRadius: BorderRadius.circular(kRadiusSm),
              ),
              child: Row(
                children: [
                  const Icon(Icons.local_shipping_outlined, size: 14, color: kSecondary),
                  const SizedBox(width: 8),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          order.courier!,
                          style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w700),
                        ),
                        if (order.trackingNumber != null)
                          Text(
                            order.trackingNumber!,
                            style: const TextStyle(fontSize: 10, color: kTextSecondary),
                          ),
                      ],
                    ),
                  ),
                  const Icon(Icons.arrow_forward_rounded, size: 14, color: kSecondary),
                ],
              ),
            ),
        ],
      ),
      ),
    );
  }

  (Color, IconData) _statusMeta(String s) => switch (s) {
        'placed' => (Colors.blue.shade600, Icons.receipt_long_outlined),
        'confirmed' => (Colors.indigo.shade600, Icons.check_circle_outline),
        'shipped' => (kSecondary, Icons.local_shipping_outlined),
        'delivered' => (kSuccess, Icons.task_alt_rounded),
        'cancelled' => (kError, Icons.cancel_outlined),
        'refunded' => (kTextSecondary, Icons.replay_rounded),
        _ => (kTextSecondary, Icons.receipt_long_outlined),
      };
}
