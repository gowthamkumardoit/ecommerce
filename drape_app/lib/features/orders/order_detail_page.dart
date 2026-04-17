import 'package:cached_network_image/cached_network_image.dart';
import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';
import 'package:pdf/pdf.dart';
import 'package:pdf/widgets.dart' as pw;
import 'package:printing/printing.dart';

import '../../app/theme.dart';
import '../../data/models/order.dart';
import '../../data/providers.dart';

final _inr = NumberFormat.currency(locale: 'en_IN', symbol: '₹', decimalDigits: 0);
final _dateFmt = DateFormat('d MMM yyyy, hh:mm a');

final _orderDetailProvider = FutureProvider.family<OrderDoc?, String>((ref, orderId) async {
  final snap = await FirebaseFirestore.instance.collection('orders').doc(orderId).get();
  if (!snap.exists || snap.data() == null) return null;
  return OrderDoc.fromFirestore(snap.id, snap.data()!);
});

class OrderDetailPage extends ConsumerWidget {
  const OrderDetailPage({super.key, required this.orderId});
  final String orderId;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final orderAsync = ref.watch(_orderDetailProvider(orderId));
    final shortId = orderId.length > 8 ? orderId.substring(0, 8).toUpperCase() : orderId.toUpperCase();

    return Scaffold(
      backgroundColor: kBg,
      appBar: AppBar(
        title: Text('Order #$shortId'),
        centerTitle: true,
        backgroundColor: Colors.white,
        foregroundColor: kTextPrimary,
        elevation: 0,
        scrolledUnderElevation: 0,
        titleTextStyle: const TextStyle(color: kTextPrimary, fontSize: 16, fontWeight: FontWeight.w700),
      ),
      body: orderAsync.when(
        loading: () => const Center(child: CircularProgressIndicator(color: kPrimary)),
        error: (e, _) => Center(
          child: Padding(
            padding: const EdgeInsets.all(32),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                const Icon(Icons.error_outline_rounded, size: 48, color: kError),
                const SizedBox(height: 12),
                Text('Failed to load order\n$e',
                    textAlign: TextAlign.center,
                    style: const TextStyle(color: kTextSecondary, fontSize: 13)),
              ],
            ),
          ),
        ),
        data: (order) {
          if (order == null) {
            return const Center(child: Text('Order not found'));
          }
          return _Body(order: order, orderId: orderId);
        },
      ),
    );
  }
}

class _Body extends ConsumerWidget {
  const _Body({required this.order, required this.orderId});
  final OrderDoc order;
  final String orderId;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final canCancel = order.status == 'placed' || order.status == 'confirmed';
    final canReturn = order.status == 'delivered' && order.returnStatus == null;
    final isDelivered = order.status == 'delivered';

    return SingleChildScrollView(
      padding: const EdgeInsets.fromLTRB(16, 16, 16, 40),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          _StatusHeader(order: order),
          const SizedBox(height: 20),

          // Timeline with timestamps
          _StatusTimeline(order: order),
          const SizedBox(height: 20),

          // Action buttons row
          _ActionButtons(
            canCancel: canCancel,
            canReturn: canReturn,
            onReorder: () => _reorder(context, ref),
            onCancel: () => _cancelOrder(context, ref),
            onReturn: () => _requestReturn(context, ref),
            onInvoice: () => _downloadInvoice(context),
          ),
          const SizedBox(height: 24),

          // Return status banner
          if (order.returnStatus != null) ...[
            _ReturnBanner(order: order),
            const SizedBox(height: 16),
          ],

          // Order items with per-item review
          const _SectionTitle(icon: Icons.shopping_bag_outlined, title: 'Order Items'),
          const SizedBox(height: 10),
          _OrderItemsList(items: order.items, isDelivered: isDelivered, productIdPrefix: order.id),
          const SizedBox(height: 24),

          const _SectionTitle(icon: Icons.location_on_outlined, title: 'Shipping Address'),
          const SizedBox(height: 10),
          _AddressCard(address: order.shippingAddress),
          const SizedBox(height: 24),

          if (order.courier != null || order.trackingNumber != null) ...[
            const _SectionTitle(icon: Icons.local_shipping_outlined, title: 'Tracking'),
            const SizedBox(height: 10),
            _TrackingCard(order: order),
            const SizedBox(height: 24),
          ],

          const _SectionTitle(icon: Icons.receipt_outlined, title: 'Order Summary'),
          const SizedBox(height: 10),
          _OrderSummaryCard(order: order),
        ],
      ),
    );
  }

  void _reorder(BuildContext context, WidgetRef ref) {
    for (final item in order.items) {
      ref.read(cartProvider.notifier).add(item);
    }
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        backgroundColor: kSuccess,
        behavior: SnackBarBehavior.floating,
        margin: const EdgeInsets.all(16),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(kRadiusMd)),
        content: Row(
          children: [
            const Icon(Icons.check_circle_outline, color: Colors.white, size: 18),
            const SizedBox(width: 10),
            Text('${order.items.length} items added to cart'),
          ],
        ),
      ),
    );
    context.go('/cart');
  }

  Future<void> _cancelOrder(BuildContext context, WidgetRef ref) async {
    final reason = await showDialog<String>(
      context: context,
      builder: (_) => _ReasonDialog(
        title: 'Cancel Order',
        hint: 'Why are you cancelling?',
        confirmLabel: 'Cancel Order',
        confirmColor: kError,
      ),
    );
    if (reason == null || !context.mounted) return;
    try {
      await ref.read(firestoreProvider).cancelOrder(orderId, reason);
      ref.invalidate(_orderDetailProvider(orderId));
      if (context.mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Order cancelled'), backgroundColor: kPrimary),
        );
      }
    } catch (e) {
      if (context.mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Failed: $e'), backgroundColor: kError),
        );
      }
    }
  }

  Future<void> _requestReturn(BuildContext context, WidgetRef ref) async {
    final reason = await showDialog<String>(
      context: context,
      builder: (_) => _ReasonDialog(
        title: 'Request Return',
        hint: 'Why do you want to return this order?',
        confirmLabel: 'Submit Request',
        confirmColor: kPrimary,
      ),
    );
    if (reason == null || !context.mounted) return;
    try {
      await ref.read(firestoreProvider).requestReturn(orderId, reason);
      ref.invalidate(_orderDetailProvider(orderId));
      if (context.mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Return request submitted'), backgroundColor: kSuccess),
        );
      }
    } catch (e) {
      if (context.mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Failed: $e'), backgroundColor: kError),
        );
      }
    }
  }

  Future<void> _downloadInvoice(BuildContext context) async {
    final pdf = pw.Document();
    final o = order;

    pdf.addPage(
      pw.Page(
        pageFormat: PdfPageFormat.a4,
        margin: const pw.EdgeInsets.all(40),
        build: (pw.Context ctx) => pw.Column(
          crossAxisAlignment: pw.CrossAxisAlignment.start,
          children: [
            // Header
            pw.Row(
              mainAxisAlignment: pw.MainAxisAlignment.spaceBetween,
              children: [
                pw.Column(
                  crossAxisAlignment: pw.CrossAxisAlignment.start,
                  children: [
                    pw.Text('DRAPE', style: pw.TextStyle(fontSize: 28, fontWeight: pw.FontWeight.bold)),
                    pw.SizedBox(height: 4),
                    pw.Text('Tax Invoice', style: const pw.TextStyle(fontSize: 12, color: PdfColors.grey700)),
                  ],
                ),
                pw.Column(
                  crossAxisAlignment: pw.CrossAxisAlignment.end,
                  children: [
                    pw.Text('Order #${o.id.substring(0, o.id.length.clamp(0, 8)).toUpperCase()}',
                        style: pw.TextStyle(fontWeight: pw.FontWeight.bold)),
                    if (o.createdAt != null)
                      pw.Text(_dateFmt.format(o.createdAt!),
                          style: const pw.TextStyle(fontSize: 10, color: PdfColors.grey700)),
                    pw.SizedBox(height: 4),
                    pw.Container(
                      padding: const pw.EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                      decoration: pw.BoxDecoration(
                        color: PdfColors.green50,
                        borderRadius: pw.BorderRadius.circular(4),
                      ),
                      child: pw.Text(o.status.toUpperCase(),
                          style: pw.TextStyle(fontSize: 9, fontWeight: pw.FontWeight.bold, color: PdfColors.green800)),
                    ),
                  ],
                ),
              ],
            ),
            pw.SizedBox(height: 20),
            pw.Divider(color: PdfColors.grey300),
            pw.SizedBox(height: 16),

            // Ship to
            pw.Text('SHIP TO', style: pw.TextStyle(fontSize: 10, fontWeight: pw.FontWeight.bold, color: PdfColors.grey600)),
            pw.SizedBox(height: 6),
            pw.Text(o.shippingAddress.name, style: pw.TextStyle(fontWeight: pw.FontWeight.bold)),
            pw.Text(o.shippingAddress.formatted, style: const pw.TextStyle(fontSize: 10)),
            pw.Text('Phone: ${o.shippingAddress.phone}', style: const pw.TextStyle(fontSize: 10)),
            pw.SizedBox(height: 20),

            // Items table
            pw.Table(
              border: pw.TableBorder.all(color: PdfColors.grey300, width: 0.5),
              columnWidths: {
                0: const pw.FlexColumnWidth(4),
                1: const pw.FlexColumnWidth(1.5),
                2: const pw.FlexColumnWidth(1),
                3: const pw.FlexColumnWidth(1),
                4: const pw.FlexColumnWidth(1.5),
              },
              children: [
                // Header row
                pw.TableRow(
                  decoration: const pw.BoxDecoration(color: PdfColors.grey100),
                  children: [
                    _cell('Item', bold: true),
                    _cell('Details', bold: true),
                    _cell('Price', bold: true, align: pw.TextAlign.right),
                    _cell('Qty', bold: true, align: pw.TextAlign.center),
                    _cell('Total', bold: true, align: pw.TextAlign.right),
                  ],
                ),
                for (final item in o.items)
                  pw.TableRow(children: [
                    _cell(item.name),
                    _cell('${item.size}${item.color.isNotEmpty ? " / ${item.color}" : ""}'),
                    _cell(_inr.format(item.price), align: pw.TextAlign.right),
                    _cell('${item.quantity}', align: pw.TextAlign.center),
                    _cell(_inr.format(item.lineTotal), align: pw.TextAlign.right),
                  ]),
              ],
            ),
            pw.SizedBox(height: 16),

            // Summary aligned right
            pw.Align(
              alignment: pw.Alignment.centerRight,
              child: pw.SizedBox(
                width: 200,
                child: pw.Column(
                  children: [
                    _summaryRow('Subtotal', _inr.format(o.subtotal)),
                    if (o.discount > 0) _summaryRow('Discount', '- ${_inr.format(o.discount)}'),
                    _summaryRow('Shipping', o.shipping > 0 ? _inr.format(o.shipping) : 'FREE'),
                    pw.Divider(color: PdfColors.grey300),
                    _summaryRow('Total', _inr.format(o.total), bold: true),
                  ],
                ),
              ),
            ),
            pw.SizedBox(height: 24),

            // Payment info
            if (o.paymentId != null)
              pw.Text('Payment ID: ${o.paymentId}',
                  style: const pw.TextStyle(fontSize: 9, color: PdfColors.grey600)),
            pw.Spacer(),
            pw.Divider(color: PdfColors.grey300),
            pw.SizedBox(height: 8),
            pw.Center(
              child: pw.Text('Thank you for shopping with Drape!',
                  style: pw.TextStyle(fontSize: 10, fontWeight: pw.FontWeight.bold, color: PdfColors.grey600)),
            ),
          ],
        ),
      ),
    );

    await Printing.layoutPdf(
      onLayout: (_) => pdf.save(),
      name: 'Drape_Order_${o.id.substring(0, o.id.length.clamp(0, 8))}.pdf',
    );
  }

  static pw.Widget _cell(String text, {bool bold = false, pw.TextAlign align = pw.TextAlign.left}) {
    return pw.Padding(
      padding: const pw.EdgeInsets.all(6),
      child: pw.Text(text,
          textAlign: align,
          style: pw.TextStyle(fontSize: 10, fontWeight: bold ? pw.FontWeight.bold : pw.FontWeight.normal)),
    );
  }

  static pw.Widget _summaryRow(String label, String value, {bool bold = false}) {
    return pw.Padding(
      padding: const pw.EdgeInsets.symmetric(vertical: 2),
      child: pw.Row(
        mainAxisAlignment: pw.MainAxisAlignment.spaceBetween,
        children: [
          pw.Text(label, style: pw.TextStyle(fontSize: 10, fontWeight: bold ? pw.FontWeight.bold : null)),
          pw.Text(value, style: pw.TextStyle(fontSize: 10, fontWeight: bold ? pw.FontWeight.bold : null)),
        ],
      ),
    );
  }
}

// ═══════════════════════════════════════════════════════════════════════
// ACTION BUTTONS
// ═══════════════════════════════════════════════════════════════════════

class _ActionButtons extends StatelessWidget {
  const _ActionButtons({
    required this.canCancel,
    required this.canReturn,
    required this.onReorder,
    required this.onCancel,
    required this.onReturn,
    required this.onInvoice,
  });
  final bool canCancel;
  final bool canReturn;
  final VoidCallback onReorder;
  final VoidCallback onCancel;
  final VoidCallback onReturn;
  final VoidCallback onInvoice;

  @override
  Widget build(BuildContext context) {
    return Wrap(
      spacing: 8,
      runSpacing: 8,
      children: [
        _ActionChip(icon: Icons.replay_rounded, label: 'Reorder', onTap: onReorder),
        _ActionChip(icon: Icons.picture_as_pdf_outlined, label: 'Invoice', onTap: onInvoice),
        if (canCancel)
          _ActionChip(icon: Icons.cancel_outlined, label: 'Cancel', onTap: onCancel, destructive: true),
        if (canReturn)
          _ActionChip(icon: Icons.assignment_return_outlined, label: 'Return', onTap: onReturn),
      ],
    );
  }
}

class _ActionChip extends StatelessWidget {
  const _ActionChip({
    required this.icon,
    required this.label,
    required this.onTap,
    this.destructive = false,
  });
  final IconData icon;
  final String label;
  final VoidCallback onTap;
  final bool destructive;

  @override
  Widget build(BuildContext context) {
    final fg = destructive ? kError : kPrimary;
    final bg = destructive ? kError.withValues(alpha: 0.08) : kPrimarySoft;
    return Material(
      color: bg,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(kRadiusFull),
        side: BorderSide(color: fg.withValues(alpha: 0.2)),
      ),
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(kRadiusFull),
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 9),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              Icon(icon, size: 15, color: fg),
              const SizedBox(width: 6),
              Text(label, style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700, color: fg)),
            ],
          ),
        ),
      ),
    );
  }
}

// ═══════════════════════════════════════════════════════════════════════
// REASON DIALOG (for cancel / return)
// ═══════════════════════════════════════════════════════════════════════

class _ReasonDialog extends StatefulWidget {
  const _ReasonDialog({
    required this.title,
    required this.hint,
    required this.confirmLabel,
    required this.confirmColor,
  });
  final String title;
  final String hint;
  final String confirmLabel;
  final Color confirmColor;

  @override
  State<_ReasonDialog> createState() => _ReasonDialogState();
}

class _ReasonDialogState extends State<_ReasonDialog> {
  final _ctl = TextEditingController();

  @override
  void dispose() {
    _ctl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return AlertDialog(
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(kRadiusMd)),
      title: Text(widget.title),
      content: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          TextField(
            controller: _ctl,
            maxLines: 3,
            decoration: InputDecoration(
              hintText: widget.hint,
              hintStyle: const TextStyle(fontSize: 13),
            ),
          ),
        ],
      ),
      actions: [
        TextButton(
          onPressed: () => Navigator.pop(context),
          child: const Text('Back'),
        ),
        ElevatedButton(
          style: ElevatedButton.styleFrom(backgroundColor: widget.confirmColor),
          onPressed: () {
            final text = _ctl.text.trim();
            if (text.isEmpty) {
              ScaffoldMessenger.of(context).showSnackBar(
                const SnackBar(content: Text('Please enter a reason')),
              );
              return;
            }
            Navigator.pop(context, text);
          },
          child: Text(widget.confirmLabel),
        ),
      ],
    );
  }
}

// ═══════════════════════════════════════════════════════════════════════
// RETURN BANNER
// ═══════════════════════════════════════════════════════════════════════

class _ReturnBanner extends StatelessWidget {
  const _ReturnBanner({required this.order});
  final OrderDoc order;

  @override
  Widget build(BuildContext context) {
    final color = switch (order.returnStatus) {
      'approved' => kSuccess,
      'rejected' => kError,
      _ => kWarning,
    };
    final label = switch (order.returnStatus) {
      'approved' => 'Return Approved',
      'rejected' => 'Return Rejected',
      _ => 'Return Requested',
    };
    final icon = switch (order.returnStatus) {
      'approved' => Icons.check_circle_outline,
      'rejected' => Icons.cancel_outlined,
      _ => Icons.hourglass_top_rounded,
    };

    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: color.withValues(alpha: 0.1),
        borderRadius: BorderRadius.circular(kRadiusMd),
        border: Border.all(color: color.withValues(alpha: 0.3)),
      ),
      child: Row(
        children: [
          Icon(icon, color: color, size: 20),
          const SizedBox(width: 10),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(label, style: TextStyle(fontWeight: FontWeight.w700, color: color, fontSize: 13)),
                if (order.returnReason != null)
                  Text(order.returnReason!,
                      style: const TextStyle(fontSize: 12, color: kTextSecondary), maxLines: 2),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

// ═══════════════════════════════════════════════════════════════════════
// STATUS HEADER
// ═══════════════════════════════════════════════════════════════════════

class _StatusHeader extends StatelessWidget {
  const _StatusHeader({required this.order});
  final OrderDoc order;

  @override
  Widget build(BuildContext context) {
    final meta = _statusMeta(order.status);
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(kRadiusMd),
        boxShadow: kShadowSoft,
      ),
      child: Row(
        children: [
          Container(
            width: 44,
            height: 44,
            decoration: BoxDecoration(
              color: meta.$1.withValues(alpha: 0.12),
              borderRadius: BorderRadius.circular(kRadiusSm),
            ),
            child: Icon(meta.$2, color: meta.$1, size: 22),
          ),
          const SizedBox(width: 14),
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
                  Text(_dateFmt.format(order.createdAt!),
                      style: const TextStyle(fontSize: 11, color: kTextSecondary)),
              ],
            ),
          ),
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
            decoration: BoxDecoration(
              color: meta.$1.withValues(alpha: 0.12),
              borderRadius: BorderRadius.circular(kRadiusFull),
            ),
            child: Text(
              meta.$3,
              style: TextStyle(color: meta.$1, fontSize: 10, fontWeight: FontWeight.w800, letterSpacing: 0.4),
            ),
          ),
        ],
      ),
    );
  }
}

// ═══════════════════════════════════════════════════════════════════════
// STATUS TIMELINE WITH TIMESTAMPS
// ═══════════════════════════════════════════════════════════════════════

class _StatusTimeline extends StatelessWidget {
  const _StatusTimeline({required this.order});
  final OrderDoc order;

  static const _stages = ['placed', 'confirmed', 'shipped', 'delivered'];
  static const _labels = ['Placed', 'Confirmed', 'Shipped', 'Delivered'];
  static const _icons = [
    Icons.receipt_long_rounded,
    Icons.check_circle_rounded,
    Icons.local_shipping_rounded,
    Icons.task_alt_rounded,
  ];

  @override
  Widget build(BuildContext context) {
    final isCancelled = order.status == 'cancelled' || order.status == 'refunded';
    final currentIdx = _stages.indexOf(order.status);

    if (isCancelled) {
      final color = order.status == 'cancelled' ? kError : kTextSecondary;
      return Container(
        padding: const EdgeInsets.all(16),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(kRadiusMd),
          boxShadow: kShadowSoft,
        ),
        child: Column(
          children: [
            Row(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                Icon(Icons.cancel_rounded, color: color, size: 20),
                const SizedBox(width: 8),
                Text(
                  order.status == 'cancelled' ? 'Order Cancelled' : 'Order Refunded',
                  style: TextStyle(color: color, fontWeight: FontWeight.w700),
                ),
              ],
            ),
            if (order.cancelReason != null) ...[
              const SizedBox(height: 8),
              Text('Reason: ${order.cancelReason}',
                  style: const TextStyle(fontSize: 12, color: kTextSecondary)),
            ],
            if (order.cancelledAt != null) ...[
              const SizedBox(height: 4),
              Text(_dateFmt.format(order.cancelledAt!),
                  style: const TextStyle(fontSize: 11, color: kTextSecondary)),
            ],
          ],
        ),
      );
    }

    final timestamps = [
      order.createdAt,
      order.confirmedAt,
      order.shippedAt,
      order.deliveredAt,
    ];

    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(kRadiusMd),
        boxShadow: kShadowSoft,
      ),
      child: Column(
        children: List.generate(_stages.length, (i) {
          final isActive = i <= currentIdx;
          final isCurrent = i == currentIdx;
          final ts = timestamps[i];
          final isLast = i == _stages.length - 1;

          return Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              // Node + line
              SizedBox(
                width: 32,
                child: Column(
                  children: [
                    Container(
                      width: isCurrent ? 28 : 22,
                      height: isCurrent ? 28 : 22,
                      decoration: BoxDecoration(
                        color: isActive ? kPrimary : kBorderSoft,
                        shape: BoxShape.circle,
                        boxShadow: isCurrent
                            ? [BoxShadow(color: kPrimary.withValues(alpha: 0.3), blurRadius: 8)]
                            : null,
                      ),
                      child: Icon(
                        _icons[i],
                        size: isCurrent ? 14 : 11,
                        color: isActive ? Colors.white : kTextSecondary.withValues(alpha: 0.4),
                      ),
                    ),
                    if (!isLast)
                      Container(
                        width: 2,
                        height: 32,
                        margin: const EdgeInsets.symmetric(vertical: 4),
                        color: i < currentIdx ? kPrimary : kBorderSoft,
                      ),
                  ],
                ),
              ),
              const SizedBox(width: 12),
              // Label + timestamp
              Expanded(
                child: Padding(
                  padding: EdgeInsets.only(top: isCurrent ? 4 : 1, bottom: isLast ? 0 : 8),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        _labels[i],
                        style: TextStyle(
                          fontWeight: isCurrent ? FontWeight.w700 : FontWeight.w500,
                          fontSize: isCurrent ? 14 : 13,
                          color: isActive ? kTextPrimary : kTextSecondary,
                        ),
                      ),
                      if (ts != null)
                        Text(
                          _dateFmt.format(ts),
                          style: const TextStyle(fontSize: 11, color: kTextSecondary),
                        )
                      else if (isActive && i == 0 && order.createdAt != null)
                        Text(
                          _dateFmt.format(order.createdAt!),
                          style: const TextStyle(fontSize: 11, color: kTextSecondary),
                        ),
                    ],
                  ),
                ),
              ),
            ],
          );
        }),
      ),
    );
  }
}

// ═══════════════════════════════════════════════════════════════════════
// ORDER ITEMS with per-item review button
// ═══════════════════════════════════════════════════════════════════════

class _OrderItemsList extends StatelessWidget {
  const _OrderItemsList({required this.items, required this.isDelivered, required this.productIdPrefix});
  final List<CartItem> items;
  final bool isDelivered;
  final String productIdPrefix;

  @override
  Widget build(BuildContext context) {
    return Container(
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(kRadiusMd),
        boxShadow: kShadowSoft,
      ),
      child: Column(
        children: [
          for (int i = 0; i < items.length; i++) ...[
            if (i > 0) const Divider(height: 1, color: kBorderSoft),
            _OrderItemTile(item: items[i], isDelivered: isDelivered),
          ],
        ],
      ),
    );
  }
}

class _OrderItemTile extends StatelessWidget {
  const _OrderItemTile({required this.item, required this.isDelivered});
  final CartItem item;
  final bool isDelivered;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.all(12),
      child: Column(
        children: [
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              ClipRRect(
                borderRadius: BorderRadius.circular(kRadiusSm),
                child: item.image.isNotEmpty
                    ? CachedNetworkImage(
                        imageUrl: item.image,
                        width: 64,
                        height: 78,
                        fit: BoxFit.cover,
                        placeholder: (_, __) => Container(width: 64, height: 78, color: kSurface),
                      )
                    : Container(width: 64, height: 78, color: kSurface),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(item.name,
                        maxLines: 2,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 13)),
                    const SizedBox(height: 4),
                    if (item.size.isNotEmpty || item.color.isNotEmpty)
                      Text(
                        [if (item.color.isNotEmpty) item.color, if (item.size.isNotEmpty) item.size].join(' · '),
                        style: const TextStyle(fontSize: 11, color: kTextSecondary),
                      ),
                    const SizedBox(height: 6),
                    Row(
                      children: [
                        Text(_inr.format(item.price),
                            style: const TextStyle(color: kPrimary, fontWeight: FontWeight.w700, fontSize: 13)),
                        Text(' × ${item.quantity}',
                            style: const TextStyle(color: kTextSecondary, fontSize: 12)),
                        const Spacer(),
                        Text(_inr.format(item.lineTotal),
                            style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 14)),
                      ],
                    ),
                  ],
                ),
              ),
            ],
          ),
          if (isDelivered) ...[
            const SizedBox(height: 8),
            SizedBox(
              width: double.infinity,
              child: OutlinedButton.icon(
                icon: const Icon(Icons.rate_review_outlined, size: 14),
                label: const Text('Write Review'),
                style: OutlinedButton.styleFrom(
                  padding: const EdgeInsets.symmetric(vertical: 6),
                  minimumSize: const Size(0, 32),
                  textStyle: const TextStyle(fontSize: 12, fontWeight: FontWeight.w600),
                ),
                onPressed: () => context.push(
                  '/write-review/${item.productId}?name=${Uri.encodeComponent(item.name)}',
                ),
              ),
            ),
          ],
        ],
      ),
    );
  }
}

// ═══════════════════════════════════════════════════════════════════════
// ADDRESS, TRACKING, SUMMARY CARDS
// ═══════════════════════════════════════════════════════════════════════

class _AddressCard extends StatelessWidget {
  const _AddressCard({required this.address});
  final Address address;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(kRadiusMd),
        boxShadow: kShadowSoft,
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(children: [
            const Icon(Icons.person_outline_rounded, size: 16, color: kPrimary),
            const SizedBox(width: 8),
            Text(address.name, style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 14)),
          ]),
          const SizedBox(height: 4),
          Row(children: [
            const Icon(Icons.phone_outlined, size: 16, color: kTextSecondary),
            const SizedBox(width: 8),
            Text(address.phone, style: const TextStyle(fontSize: 13, color: kTextSecondary)),
          ]),
          const SizedBox(height: 8),
          Text(address.formatted, style: const TextStyle(fontSize: 13, color: kTextPrimary, height: 1.5)),
        ],
      ),
    );
  }
}

class _TrackingCard extends StatelessWidget {
  const _TrackingCard({required this.order});
  final OrderDoc order;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(kRadiusMd),
        boxShadow: kShadowSoft,
        border: Border.all(color: kSecondarySoft),
      ),
      child: Column(
        children: [
          if (order.courier != null)
            Row(children: [
              const Icon(Icons.local_shipping_outlined, size: 16, color: kSecondary),
              const SizedBox(width: 8),
              Text(order.courier!, style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 13)),
            ]),
          if (order.trackingNumber != null) ...[
            if (order.courier != null) const Divider(height: 16, color: kBorderSoft),
            Row(children: [
              const Icon(Icons.tag_rounded, size: 16, color: kPrimary),
              const SizedBox(width: 8),
              Expanded(
                child: Text(order.trackingNumber!,
                    style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 13)),
              ),
              InkWell(
                onTap: () {
                  Clipboard.setData(ClipboardData(text: order.trackingNumber!));
                  ScaffoldMessenger.of(context).showSnackBar(
                    const SnackBar(content: Text('Copied'), backgroundColor: kPrimary, duration: Duration(seconds: 1)),
                  );
                },
                borderRadius: BorderRadius.circular(kRadiusSm),
                child: Container(
                  padding: const EdgeInsets.all(6),
                  decoration: BoxDecoration(color: kSurface, borderRadius: BorderRadius.circular(kRadiusSm)),
                  child: const Icon(Icons.copy_rounded, size: 14, color: kPrimary),
                ),
              ),
            ]),
          ],
        ],
      ),
    );
  }
}

class _OrderSummaryCard extends StatelessWidget {
  const _OrderSummaryCard({required this.order});
  final OrderDoc order;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(kRadiusMd),
        boxShadow: kShadowSoft,
      ),
      child: Column(
        children: [
          _row('Subtotal', _inr.format(order.subtotal)),
          if (order.discount > 0)
            _row('Discount${order.couponCode != null ? " (${order.couponCode})" : ""}',
                '- ${_inr.format(order.discount)}',
                color: kSuccess),
          _row('Shipping', order.shipping > 0 ? _inr.format(order.shipping) : 'FREE',
              color: order.shipping == 0 ? kSuccess : null),
          const Padding(
            padding: EdgeInsets.symmetric(vertical: 10),
            child: Divider(height: 1, color: kBorderSoft),
          ),
          Row(
            children: [
              const Text('Total', style: TextStyle(fontWeight: FontWeight.w700, fontSize: 16)),
              const Spacer(),
              Text(_inr.format(order.total),
                  style: const TextStyle(color: kPrimary, fontWeight: FontWeight.w800, fontSize: 20)),
            ],
          ),
          if (order.paymentId != null) ...[
            const SizedBox(height: 10),
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
              decoration: BoxDecoration(color: kSurface, borderRadius: BorderRadius.circular(kRadiusSm)),
              child: Row(children: [
                const Icon(Icons.payment_rounded, size: 14, color: kTextSecondary),
                const SizedBox(width: 6),
                Expanded(
                  child: Text('Payment: ${order.paymentId}',
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(fontSize: 11, color: kTextSecondary)),
                ),
              ]),
            ),
          ],
        ],
      ),
    );
  }

  Widget _row(String label, String value, {Color? color}) => Padding(
        padding: const EdgeInsets.symmetric(vertical: 3),
        child: Row(
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            Text(label, style: const TextStyle(fontSize: 13, color: kTextSecondary)),
            Text(value, style: TextStyle(fontSize: 13, fontWeight: FontWeight.w600, color: color ?? kTextPrimary)),
          ],
        ),
      );
}

// ═══════════════════════════════════════════════════════════════════════
// HELPERS
// ═══════════════════════════════════════════════════════════════════════

class _SectionTitle extends StatelessWidget {
  const _SectionTitle({required this.icon, required this.title});
  final IconData icon;
  final String title;

  @override
  Widget build(BuildContext context) {
    return Row(
      children: [
        Icon(icon, size: 18, color: kPrimary),
        const SizedBox(width: 8),
        Text(title, style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 15, color: kTextPrimary)),
      ],
    );
  }
}

(Color, IconData, String) _statusMeta(String s) => switch (s) {
      'placed' => (Colors.blue.shade600, Icons.receipt_long_outlined, 'PLACED'),
      'confirmed' => (Colors.indigo.shade600, Icons.check_circle_outline, 'CONFIRMED'),
      'shipped' => (kSecondary, Icons.local_shipping_outlined, 'SHIPPED'),
      'delivered' => (kSuccess, Icons.task_alt_rounded, 'DELIVERED'),
      'cancelled' => (kError, Icons.cancel_outlined, 'CANCELLED'),
      'refunded' => (kTextSecondary, Icons.replay_rounded, 'REFUNDED'),
      _ => (kTextSecondary, Icons.receipt_long_outlined, s.toUpperCase()),
    };
