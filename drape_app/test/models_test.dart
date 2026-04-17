import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:drape_app/data/models/order.dart';
import 'package:drape_app/data/models/product.dart';

void main() {
  // ---------------------------------------------------------------------------
  // CartItem
  // ---------------------------------------------------------------------------
  group('CartItem', () {
    final map = {
      'productId': 'p1',
      'name': 'Test',
      'price': 100,
      'image': 'url',
      'size': 'M',
      'color': 'Red',
      'quantity': 3,
    };

    test('fromMap / toMap roundtrip preserves all fields', () {
      final item = CartItem.fromMap(map);

      expect(item.productId, 'p1');
      expect(item.name, 'Test');
      expect(item.price, 100.0);
      expect(item.image, 'url');
      expect(item.size, 'M');
      expect(item.color, 'Red');
      expect(item.quantity, 3);

      final output = item.toMap();
      expect(output['productId'], map['productId']);
      expect(output['name'], map['name']);
      expect(output['price'], map['price']);
      expect(output['image'], map['image']);
      expect(output['size'], map['size']);
      expect(output['color'], map['color']);
      expect(output['quantity'], map['quantity']);
    });

    test('lineTotal equals price * quantity', () {
      final item = CartItem.fromMap(map);
      expect(item.lineTotal, 300.0);
    });

    test('lineTotal with quantity 1', () {
      final item = CartItem.fromMap({...map, 'quantity': 1});
      expect(item.lineTotal, 100.0);
    });

    test('copyWith changes only specified fields', () {
      final item = CartItem.fromMap(map);
      final updated = item.copyWith(quantity: 7);

      expect(updated.quantity, 7);
      // Everything else stays the same.
      expect(updated.productId, item.productId);
      expect(updated.name, item.name);
      expect(updated.price, item.price);
      expect(updated.image, item.image);
      expect(updated.size, item.size);
      expect(updated.color, item.color);
    });

    test('copyWith with no arguments returns identical values', () {
      final item = CartItem.fromMap(map);
      final copy = item.copyWith();

      expect(copy.productId, item.productId);
      expect(copy.name, item.name);
      expect(copy.price, item.price);
      expect(copy.image, item.image);
      expect(copy.size, item.size);
      expect(copy.color, item.color);
      expect(copy.quantity, item.quantity);
    });

    test('fromMap uses defaults for missing fields', () {
      final item = CartItem.fromMap(<String, dynamic>{});
      expect(item.productId, '');
      expect(item.name, '');
      expect(item.price, 0.0);
      expect(item.image, '');
      expect(item.size, 'Free Size');
      expect(item.color, '');
      expect(item.quantity, 1);
    });
  });

  // ---------------------------------------------------------------------------
  // Address
  // ---------------------------------------------------------------------------
  group('Address', () {
    final map = {
      'id': 'a1',
      'name': 'John',
      'phone': '9876543210',
      'line1': '123 Street',
      'line2': 'Apt 4',
      'city': 'Chennai',
      'state': 'Tamil Nadu',
      'pincode': '600001',
      'isDefault': true,
    };

    test('fromMap / toMap roundtrip preserves all fields', () {
      final addr = Address.fromMap(map);

      expect(addr.id, 'a1');
      expect(addr.name, 'John');
      expect(addr.phone, '9876543210');
      expect(addr.line1, '123 Street');
      expect(addr.line2, 'Apt 4');
      expect(addr.city, 'Chennai');
      expect(addr.state, 'Tamil Nadu');
      expect(addr.pincode, '600001');
      expect(addr.isDefault, true);

      final output = addr.toMap();
      expect(output, map);
    });

    test('formatted getter returns comma-separated string with line2', () {
      final addr = Address.fromMap(map);
      expect(addr.formatted, '123 Street, Apt 4, Chennai, Tamil Nadu - 600001');
    });

    test('formatted getter omits line2 when null', () {
      final addr = Address.fromMap({...map, 'line2': null});
      expect(addr.formatted, '123 Street, Chennai, Tamil Nadu - 600001');
    });

    test('formatted getter omits line2 when empty string', () {
      final addr = Address.fromMap({...map, 'line2': ''});
      expect(addr.formatted, '123 Street, Chennai, Tamil Nadu - 600001');
    });

    test('fromMap defaults isDefault to false', () {
      final addr = Address.fromMap({
        'id': 'a2',
        'name': 'Jane',
        'phone': '1234567890',
        'line1': '456 Lane',
        'city': 'Mumbai',
        'state': 'Maharashtra',
        'pincode': '400001',
      });
      expect(addr.isDefault, false);
    });
  });

  // ---------------------------------------------------------------------------
  // OrderDoc
  // ---------------------------------------------------------------------------
  group('OrderDoc', () {
    test('fromFirestore parses all fields including nullable ones', () {
      final now = Timestamp.now();
      final data = {
        'userId': 'u1',
        'items': [
          {
            'productId': 'p1',
            'name': 'Saree',
            'price': 500,
            'image': 'img.jpg',
            'size': 'Free Size',
            'color': 'Blue',
            'quantity': 2,
          }
        ],
        'subtotal': 1000,
        'shipping': 50,
        'discount': 100,
        'total': 950,
        'couponCode': 'SAVE10',
        'status': 'shipped',
        'paymentStatus': 'paid',
        'paymentId': 'pay_abc',
        'shippingAddress': {
          'id': 'a1',
          'name': 'John',
          'phone': '9876543210',
          'line1': '123 Street',
          'city': 'Chennai',
          'state': 'Tamil Nadu',
          'pincode': '600001',
        },
        'courier': 'Delhivery',
        'trackingNumber': 'TRK123',
        'trackingUrl': 'https://track.example.com',
        'createdAt': now,
        'confirmedAt': now,
        'shippedAt': now,
        'deliveredAt': null,
        'cancelledAt': null,
        'cancelReason': null,
        'returnStatus': 'requested',
        'returnReason': 'Defective',
      };

      final order = OrderDoc.fromFirestore('ord1', data);

      expect(order.id, 'ord1');
      expect(order.userId, 'u1');
      expect(order.items, hasLength(1));
      expect(order.items.first.productId, 'p1');
      expect(order.items.first.lineTotal, 1000.0);
      expect(order.subtotal, 1000.0);
      expect(order.shipping, 50.0);
      expect(order.discount, 100.0);
      expect(order.total, 950.0);
      expect(order.couponCode, 'SAVE10');
      expect(order.status, 'shipped');
      expect(order.paymentStatus, 'paid');
      expect(order.paymentId, 'pay_abc');
      expect(order.shippingAddress.city, 'Chennai');
      expect(order.courier, 'Delhivery');
      expect(order.trackingNumber, 'TRK123');
      expect(order.trackingUrl, 'https://track.example.com');
      expect(order.createdAt, isNotNull);
      expect(order.confirmedAt, isNotNull);
      expect(order.shippedAt, isNotNull);
      expect(order.deliveredAt, isNull);
      expect(order.cancelledAt, isNull);
      expect(order.cancelReason, isNull);
      expect(order.returnStatus, 'requested');
      expect(order.returnReason, 'Defective');
    });

    test('handles missing fields gracefully with defaults', () {
      final order = OrderDoc.fromFirestore('ord2', <String, dynamic>{});

      expect(order.id, 'ord2');
      expect(order.userId, '');
      expect(order.items, isEmpty);
      expect(order.subtotal, 0.0);
      expect(order.shipping, 0.0);
      expect(order.discount, 0.0);
      expect(order.total, 0.0);
      expect(order.couponCode, isNull);
      expect(order.status, 'placed');
      expect(order.paymentStatus, 'pending');
      expect(order.paymentId, isNull);
      expect(order.createdAt, isNull);
      expect(order.courier, isNull);
      expect(order.trackingNumber, isNull);
      expect(order.trackingUrl, isNull);
    });

    test('Timestamps are parsed correctly into DateTime', () {
      final dt = DateTime(2025, 6, 15, 10, 30);
      final ts = Timestamp.fromDate(dt);

      final order = OrderDoc.fromFirestore('ord3', {
        'createdAt': ts,
        'shippingAddress': <String, dynamic>{},
      });

      expect(order.createdAt, dt);
    });
  });

  // ---------------------------------------------------------------------------
  // Product
  // ---------------------------------------------------------------------------
  group('Product', () {
    test('fromFirestore parses all fields', () {
      final data = {
        'name': 'Silk Saree',
        'slug': 'silk-saree',
        'description': 'A beautiful silk saree',
        'price': 2000,
        'compareAtPrice': 2500,
        'category': 'sarees',
        'fabric': 'Silk',
        'color': ['Red', 'Blue'],
        'sizes': ['Free Size'],
        'images': ['img1.jpg', 'img2.jpg'],
        'stock': 10,
        'featured': true,
        'bestseller': false,
        'tags': ['wedding', 'festive'],
        'occasion': ['wedding'],
        'views': 150,
        'lowStockThreshold': 5,
      };

      final product = Product.fromFirestore('prod1', data);

      expect(product.id, 'prod1');
      expect(product.name, 'Silk Saree');
      expect(product.slug, 'silk-saree');
      expect(product.description, 'A beautiful silk saree');
      expect(product.price, 2000.0);
      expect(product.compareAtPrice, 2500.0);
      expect(product.category, 'sarees');
      expect(product.fabric, 'Silk');
      expect(product.color, ['Red', 'Blue']);
      expect(product.sizes, ['Free Size']);
      expect(product.images, ['img1.jpg', 'img2.jpg']);
      expect(product.stock, 10);
      expect(product.featured, true);
      expect(product.bestseller, false);
      expect(product.tags, ['wedding', 'festive']);
      expect(product.occasion, ['wedding']);
      expect(product.views, 150);
      expect(product.lowStockThreshold, 5);
    });

    test('fromFirestore handles missing fields with defaults', () {
      final product = Product.fromFirestore('prod2', <String, dynamic>{});

      expect(product.id, 'prod2');
      expect(product.name, '');
      expect(product.slug, 'prod2'); // defaults to id
      expect(product.description, '');
      expect(product.price, 0.0);
      expect(product.compareAtPrice, isNull);
      expect(product.category, '');
      expect(product.fabric, isNull);
      expect(product.color, isEmpty);
      expect(product.sizes, isEmpty);
      expect(product.images, isEmpty);
      expect(product.stock, 0);
      expect(product.featured, false);
      expect(product.bestseller, false);
      expect(product.tags, isEmpty);
      expect(product.occasion, isEmpty);
      expect(product.views, isNull);
      expect(product.lowStockThreshold, isNull);
    });

    test('firstImage returns first image when images is non-empty', () {
      final product = Product.fromFirestore('p1', {
        'images': ['a.jpg', 'b.jpg'],
      });
      expect(product.firstImage, 'a.jpg');
    });

    test('firstImage returns null when images is empty', () {
      final product = Product.fromFirestore('p1', <String, dynamic>{});
      expect(product.firstImage, isNull);
    });

    test('discountPercent calculates correctly', () {
      final product = Product.fromFirestore('p1', {
        'price': 750,
        'compareAtPrice': 1000,
      });
      // (1000 - 750) / 1000 * 100 = 25
      expect(product.discountPercent, 25);
    });

    test('discountPercent returns 0 when compareAtPrice is null', () {
      final product = Product.fromFirestore('p1', {
        'price': 750,
      });
      expect(product.discountPercent, 0);
    });

    test('discountPercent returns 0 when compareAtPrice <= price', () {
      final product = Product.fromFirestore('p1', {
        'price': 1000,
        'compareAtPrice': 1000,
      });
      expect(product.discountPercent, 0);

      final product2 = Product.fromFirestore('p2', {
        'price': 1000,
        'compareAtPrice': 500,
      });
      expect(product2.discountPercent, 0);
    });

    test('discountPercent rounds correctly', () {
      // (1000 - 666) / 1000 * 100 = 33.4 -> rounds to 33
      final product = Product.fromFirestore('p1', {
        'price': 666,
        'compareAtPrice': 1000,
      });
      expect(product.discountPercent, 33);

      // (1000 - 333) / 1000 * 100 = 66.7 -> rounds to 67
      final product2 = Product.fromFirestore('p2', {
        'price': 333,
        'compareAtPrice': 1000,
      });
      expect(product2.discountPercent, 67);
    });
  });
}
