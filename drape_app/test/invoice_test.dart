import 'package:flutter_test/flutter_test.dart';
import 'package:intl/intl.dart';
import 'package:pdf/widgets.dart' as pw;
import 'package:drape_app/data/models/order.dart';

void main() {
  // Replicate the formatters from order_detail_page.dart
  final inr =
      NumberFormat.currency(locale: 'en_IN', symbol: '₹', decimalDigits: 0);
  final dateFmt = DateFormat('d MMM yyyy, hh:mm a');

  // ───────────────────────────────────────────────────────────────────
  // Helpers to build test data
  // ───────────────────────────────────────────────────────────────────

  CartItem makeItem({
    String productId = 'prod1',
    String name = 'Silk Saree',
    double price = 2500,
    String image = 'https://example.com/img.jpg',
    String size = 'Free Size',
    String color = 'Red',
    int quantity = 1,
  }) =>
      CartItem(
        productId: productId,
        name: name,
        price: price,
        image: image,
        size: size,
        color: color,
        quantity: quantity,
      );

  Address makeAddress({
    String id = 'addr1',
    String name = 'John Doe',
    String phone = '9876543210',
    String line1 = '42 MG Road',
    String? line2 = 'Apt 7',
    String city = 'Bangalore',
    String state = 'Karnataka',
    String pincode = '560001',
    bool isDefault = true,
  }) =>
      Address(
        id: id,
        name: name,
        phone: phone,
        line1: line1,
        line2: line2,
        city: city,
        state: state,
        pincode: pincode,
        isDefault: isDefault,
      );

  OrderDoc makeOrder({
    String id = 'abcdef1234567890',
    String userId = 'user1',
    List<CartItem>? items,
    double subtotal = 5000,
    double shipping = 100,
    double discount = 500,
    double total = 4600,
    String? couponCode = 'SAVE10',
    String status = 'delivered',
    String paymentStatus = 'paid',
    String? paymentId = 'pay_xyz123',
    Address? shippingAddress,
    String? courier = 'Delhivery',
    String? trackingNumber = 'DL1234567890',
    String? trackingUrl = 'https://track.example.com/DL1234567890',
    DateTime? createdAt,
    DateTime? confirmedAt,
    DateTime? shippedAt,
    DateTime? deliveredAt,
    DateTime? cancelledAt,
    String? cancelReason,
    String? returnStatus,
    String? returnReason,
  }) =>
      OrderDoc(
        id: id,
        userId: userId,
        items: items ?? [makeItem(), makeItem(name: 'Cotton Kurta', price: 1500, color: 'Blue', quantity: 2)],
        subtotal: subtotal,
        shipping: shipping,
        discount: discount,
        total: total,
        couponCode: couponCode,
        status: status,
        paymentStatus: paymentStatus,
        paymentId: paymentId,
        shippingAddress: shippingAddress ?? makeAddress(),
        courier: courier,
        trackingNumber: trackingNumber,
        trackingUrl: trackingUrl,
        createdAt: createdAt,
        confirmedAt: confirmedAt,
        shippedAt: shippedAt,
        deliveredAt: deliveredAt,
        cancelledAt: cancelledAt,
        cancelReason: cancelReason,
        returnStatus: returnStatus,
        returnReason: returnReason,
      );

  // ───────────────────────────────────────────────────────────────────
  // 1. OrderDoc with all fields populated
  // ───────────────────────────────────────────────────────────────────

  group('OrderDoc with all fields populated', () {
    late OrderDoc order;

    setUp(() {
      order = makeOrder(
        createdAt: DateTime(2026, 1, 15, 14, 30),
        confirmedAt: DateTime(2026, 1, 15, 16, 0),
        shippedAt: DateTime(2026, 1, 16, 10, 0),
        deliveredAt: DateTime(2026, 1, 18, 12, 0),
        returnStatus: 'requested',
        returnReason: 'Wrong size',
      );
    });

    test('has correct number of items', () {
      expect(order.items.length, 2);
    });

    test('first item fields are accessible', () {
      final item = order.items.first;
      expect(item.name, 'Silk Saree');
      expect(item.price, 2500);
      expect(item.quantity, 1);
      expect(item.lineTotal, 2500);
      expect(item.size, 'Free Size');
      expect(item.color, 'Red');
    });

    test('second item lineTotal respects quantity', () {
      final item = order.items[1];
      expect(item.name, 'Cotton Kurta');
      expect(item.quantity, 2);
      expect(item.lineTotal, 3000); // 1500 * 2
    });

    test('totals are correct', () {
      expect(order.subtotal, 5000);
      expect(order.shipping, 100);
      expect(order.discount, 500);
      expect(order.total, 4600);
    });

    test('coupon code is present', () {
      expect(order.couponCode, 'SAVE10');
    });

    test('address fields are accessible', () {
      expect(order.shippingAddress.name, 'John Doe');
      expect(order.shippingAddress.phone, '9876543210');
      expect(order.shippingAddress.city, 'Bangalore');
      expect(order.shippingAddress.pincode, '560001');
    });

    test('address formatted includes all parts', () {
      final f = order.shippingAddress.formatted;
      expect(f, contains('42 MG Road'));
      expect(f, contains('Apt 7'));
      expect(f, contains('Bangalore'));
      expect(f, contains('Karnataka'));
      expect(f, contains('560001'));
    });

    test('status and payment status', () {
      expect(order.status, 'delivered');
      expect(order.paymentStatus, 'paid');
      expect(order.paymentId, 'pay_xyz123');
    });

    test('tracking fields are populated', () {
      expect(order.courier, 'Delhivery');
      expect(order.trackingNumber, 'DL1234567890');
      expect(order.trackingUrl, isNotNull);
    });

    test('timestamps are set', () {
      expect(order.createdAt, isNotNull);
      expect(order.confirmedAt, isNotNull);
      expect(order.shippedAt, isNotNull);
      expect(order.deliveredAt, isNotNull);
    });

    test('return status and reason', () {
      expect(order.returnStatus, 'requested');
      expect(order.returnReason, 'Wrong size');
    });
  });

  // ───────────────────────────────────────────────────────────────────
  // 2. OrderDoc with minimal fields (defaults)
  // ───────────────────────────────────────────────────────────────────

  group('OrderDoc with minimal fields', () {
    late OrderDoc order;

    setUp(() {
      order = makeOrder(
        couponCode: null,
        courier: null,
        trackingNumber: null,
        trackingUrl: null,
        paymentId: null,
        createdAt: null,
        confirmedAt: null,
        shippedAt: null,
        deliveredAt: null,
        cancelledAt: null,
        cancelReason: null,
        returnStatus: null,
        returnReason: null,
        discount: 0,
        shipping: 0,
      );
    });

    test('coupon code is null', () {
      expect(order.couponCode, isNull);
    });

    test('courier and tracking are null', () {
      expect(order.courier, isNull);
      expect(order.trackingNumber, isNull);
      expect(order.trackingUrl, isNull);
    });

    test('payment ID is null', () {
      expect(order.paymentId, isNull);
    });

    test('all timestamps are null', () {
      expect(order.createdAt, isNull);
      expect(order.confirmedAt, isNull);
      expect(order.shippedAt, isNull);
      expect(order.deliveredAt, isNull);
      expect(order.cancelledAt, isNull);
    });

    test('cancel reason is null', () {
      expect(order.cancelReason, isNull);
    });

    test('return status and reason are null', () {
      expect(order.returnStatus, isNull);
      expect(order.returnReason, isNull);
    });

    test('discount is zero', () {
      expect(order.discount, 0);
    });

    test('shipping is zero', () {
      expect(order.shipping, 0);
    });

    test('items are still present', () {
      expect(order.items, isNotEmpty);
    });
  });

  // ───────────────────────────────────────────────────────────────────
  // 3. INR currency formatting
  // ───────────────────────────────────────────────────────────────────

  group('INR formatting', () {
    test('formats 999 without comma', () {
      expect(inr.format(999), '₹999');
    });

    test('formats 12500 with comma', () {
      expect(inr.format(12500), '₹12,500');
    });

    test('formats 0', () {
      expect(inr.format(0), '₹0');
    });

    test('formats large number with Indian grouping', () {
      // Indian grouping: 1,00,000
      expect(inr.format(100000), '₹1,00,000');
    });

    test('formats item price correctly', () {
      final item = makeItem(price: 2500);
      expect(inr.format(item.price), '₹2,500');
    });

    test('formats item lineTotal correctly', () {
      final item = makeItem(price: 1500, quantity: 3);
      expect(inr.format(item.lineTotal), '₹4,500');
    });
  });

  // ───────────────────────────────────────────────────────────────────
  // 4. DateFormat
  // ───────────────────────────────────────────────────────────────────

  group('DateFormat', () {
    test('formats a morning date correctly', () {
      final dt = DateTime(2026, 1, 15, 9, 5); // 9:05 AM
      final formatted = dateFmt.format(dt);
      expect(formatted, '15 Jan 2026, 09:05 AM');
    });

    test('formats an afternoon date correctly', () {
      final dt = DateTime(2026, 7, 3, 14, 30); // 2:30 PM
      final formatted = dateFmt.format(dt);
      expect(formatted, '3 Jul 2026, 02:30 PM');
    });

    test('formats midnight correctly (12:00 AM)', () {
      final dt = DateTime(2026, 12, 25, 0, 0);
      final formatted = dateFmt.format(dt);
      expect(formatted, '25 Dec 2026, 12:00 AM');
    });

    test('formats noon correctly (12:00 PM)', () {
      final dt = DateTime(2026, 6, 1, 12, 0);
      final formatted = dateFmt.format(dt);
      expect(formatted, '1 Jun 2026, 12:00 PM');
    });
  });

  // ───────────────────────────────────────────────────────────────────
  // 5. Order ID substring logic
  // ───────────────────────────────────────────────────────────────────

  group('Order ID substring', () {
    String shortId(String orderId) {
      return orderId
          .substring(0, orderId.length.clamp(0, 8))
          .toUpperCase();
    }

    test('long ID is truncated to 8 uppercase chars', () {
      expect(shortId('abcdef1234567890'), 'ABCDEF12');
    });

    test('exactly 8 char ID stays the same length', () {
      expect(shortId('abcdefgh'), 'ABCDEFGH');
    });

    test('short ID (3 chars) is not truncated', () {
      expect(shortId('abc'), 'ABC');
    });

    test('single char ID works', () {
      expect(shortId('x'), 'X');
    });

    test('empty ID returns empty string', () {
      expect(shortId(''), '');
    });

    test('mixed case ID is uppercased', () {
      expect(shortId('aBcDeFgHiJkL'), 'ABCDEFGH');
    });
  });

  // ───────────────────────────────────────────────────────────────────
  // 6. PDF document creation smoke test
  // ───────────────────────────────────────────────────────────────────

  group('PDF document creation', () {
    test('can create a pw.Document without error', () {
      final pdf = pw.Document();
      expect(pdf, isNotNull);
    });

    test('can add a page with text content', () {
      final pdf = pw.Document();
      pdf.addPage(
        pw.Page(
          build: (pw.Context context) => pw.Column(
            children: [
              pw.Text('DRAPE'),
              pw.Text('Tax Invoice'),
            ],
          ),
        ),
      );
      // If we get here without throwing, the page was added successfully.
      expect(pdf.document.pdfPageList.pages.length, 1);
    });

    test('can add a page with a table (mimics invoice items)', () {
      final order = makeOrder();
      final pdf = pw.Document();
      pdf.addPage(
        pw.Page(
          build: (pw.Context context) => pw.Table(
            children: [
              pw.TableRow(children: [
                pw.Text('Item'),
                pw.Text('Price'),
                pw.Text('Qty'),
                pw.Text('Total'),
              ]),
              for (final item in order.items)
                pw.TableRow(children: [
                  pw.Text(item.name),
                  pw.Text(inr.format(item.price)),
                  pw.Text('${item.quantity}'),
                  pw.Text(inr.format(item.lineTotal)),
                ]),
            ],
          ),
        ),
      );
      expect(pdf.document.pdfPageList.pages.length, 1);
    });

    test('can save PDF to bytes', () async {
      final pdf = pw.Document();
      pdf.addPage(
        pw.Page(
          build: (pw.Context context) => pw.Text('Hello'),
        ),
      );
      final bytes = await pdf.save();
      expect(bytes, isNotEmpty);
      // PDF files start with %PDF
      expect(String.fromCharCodes(bytes.sublist(0, 5)), '%PDF-');
    });
  });

  // ───────────────────────────────────────────────────────────────────
  // Extra: Address.formatted edge cases
  // ───────────────────────────────────────────────────────────────────

  group('Address.formatted', () {
    test('includes line2 when present', () {
      final addr = makeAddress(line2: 'Floor 3');
      expect(addr.formatted, '42 MG Road, Floor 3, Bangalore, Karnataka - 560001');
    });

    test('omits line2 when null', () {
      final addr = makeAddress(line2: null);
      expect(addr.formatted, '42 MG Road, Bangalore, Karnataka - 560001');
    });

    test('omits line2 when empty', () {
      final addr = makeAddress(line2: '');
      expect(addr.formatted, '42 MG Road, Bangalore, Karnataka - 560001');
    });
  });

  // ───────────────────────────────────────────────────────────────────
  // Extra: CartItem.lineTotal
  // ───────────────────────────────────────────────────────────────────

  group('CartItem.lineTotal', () {
    test('single quantity', () {
      final item = makeItem(price: 999, quantity: 1);
      expect(item.lineTotal, 999);
    });

    test('multiple quantity', () {
      final item = makeItem(price: 750, quantity: 4);
      expect(item.lineTotal, 3000);
    });

    test('zero price', () {
      final item = makeItem(price: 0, quantity: 5);
      expect(item.lineTotal, 0);
    });
  });
}
