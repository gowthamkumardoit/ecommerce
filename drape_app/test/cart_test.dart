import 'package:flutter_test/flutter_test.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'package:drape_app/data/models/order.dart';
import 'package:drape_app/data/providers.dart';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

CartItem _item({
  String productId = 'p1',
  String name = 'Silk Saree',
  double price = 2999,
  String size = 'Free Size',
  String color = 'Red',
  int quantity = 1,
}) =>
    CartItem(
      productId: productId,
      name: name,
      price: price,
      image: '',
      size: size,
      color: color,
      quantity: quantity,
    );

// ---------------------------------------------------------------------------
// CartState (pure‑logic) tests
// ---------------------------------------------------------------------------

void main() {
  group('CartState.subtotal', () {
    test('returns 0 for empty cart', () {
      const state = CartState();
      expect(state.subtotal, 0);
    });

    test('sums lineTotal for multiple items', () {
      final state = CartState(items: [
        _item(productId: 'p1', price: 2999, quantity: 2), // 5998
        _item(productId: 'p2', price: 1500, quantity: 3), // 4500
      ]);
      expect(state.subtotal, 5998 + 4500);
    });
  });

  group('CartState.count', () {
    test('returns 0 for empty cart', () {
      const state = CartState();
      expect(state.count, 0);
    });

    test('sums quantities across items', () {
      final state = CartState(items: [
        _item(quantity: 2),
        _item(productId: 'p2', quantity: 5),
      ]);
      expect(state.count, 7);
    });
  });

  group('CartState.discount', () {
    test('returns 0 when no coupon is set', () {
      final state = CartState(items: [_item(price: 1000, quantity: 1)]);
      expect(state.discount, 0);
    });

    test('calculates percent‑type discount', () {
      final state = CartState(
        items: [_item(price: 1000, quantity: 1)],
        coupon: {'code': 'SAVE10', 'type': 'percent', 'value': 10},
      );
      expect(state.discount, 100); // 10 % of 1000
    });

    test('calculates flat‑type discount', () {
      final state = CartState(
        items: [_item(price: 1000, quantity: 1)],
        coupon: {'code': 'FLAT200', 'type': 'flat', 'value': 200},
      );
      expect(state.discount, 200);
    });

    test('caps discount at maxDiscount when present', () {
      final state = CartState(
        items: [_item(price: 5000, quantity: 1)],
        coupon: {
          'code': 'BIG50',
          'type': 'percent',
          'value': 50,
          'maxDiscount': 1000,
        },
      );
      // 50 % of 5000 = 2500, capped at 1000
      expect(state.discount, 1000);
    });

    test('discount never exceeds subtotal', () {
      final state = CartState(
        items: [_item(price: 100, quantity: 1)],
        coupon: {'code': 'FLAT500', 'type': 'flat', 'value': 500},
      );
      expect(state.discount, 100); // capped to subtotal
    });
  });

  // -------------------------------------------------------------------------
  // CartNotifier tests
  //
  // CartNotifier calls SharedPreferences in _load / _persist, so we seed
  // SharedPreferences with empty values and use a ProviderContainer so
  // Riverpod wires up the Ref automatically.
  // -------------------------------------------------------------------------

  group('CartNotifier', () {
    late ProviderContainer container;
    late CartNotifier notifier;

    setUp(() async {
      // Provide a fake SharedPreferences with no stored cart.
      SharedPreferences.setMockInitialValues({});
      container = ProviderContainer();
      // Reading the provider triggers CartNotifier construction.
      notifier = container.read(cartProvider.notifier);
      // Give _load() a tick to finish (it's async but constructor is sync).
      await Future<void>.delayed(Duration.zero);
    });

    tearDown(() {
      container.dispose();
    });

    test('add — adds a new item', () {
      notifier.add(_item(productId: 'p1', quantity: 1));
      final state = container.read(cartProvider);
      expect(state.items.length, 1);
      expect(state.items.first.productId, 'p1');
      expect(state.items.first.quantity, 1);
    });

    test('add — increments quantity for duplicate (same productId+size+color)',
        () {
      notifier.add(_item(productId: 'p1', size: 'M', color: 'Red', quantity: 1));
      notifier.add(_item(productId: 'p1', size: 'M', color: 'Red', quantity: 3));
      final state = container.read(cartProvider);
      expect(state.items.length, 1);
      expect(state.items.first.quantity, 4);
    });

    test('add — treats different size/color as separate items', () {
      notifier.add(_item(productId: 'p1', size: 'M', color: 'Red'));
      notifier.add(_item(productId: 'p1', size: 'L', color: 'Red'));
      notifier.add(_item(productId: 'p1', size: 'M', color: 'Blue'));
      final state = container.read(cartProvider);
      expect(state.items.length, 3);
    });

    test('updateQuantity — updates quantity of matching item', () {
      notifier.add(_item(productId: 'p1', quantity: 1));
      notifier.updateQuantity(_item(productId: 'p1'), 5);
      final state = container.read(cartProvider);
      expect(state.items.first.quantity, 5);
    });

    test('updateQuantity — removes item when qty <= 0', () {
      notifier.add(_item(productId: 'p1'));
      notifier.updateQuantity(_item(productId: 'p1'), 0);
      final state = container.read(cartProvider);
      expect(state.items, isEmpty);
    });

    test('remove — removes matching item', () {
      notifier.add(_item(productId: 'p1'));
      notifier.add(_item(productId: 'p2'));
      notifier.remove(_item(productId: 'p1'));
      final state = container.read(cartProvider);
      expect(state.items.length, 1);
      expect(state.items.first.productId, 'p2');
    });

    test('clear — resets to empty state', () {
      notifier.add(_item(productId: 'p1'));
      notifier.add(_item(productId: 'p2'));
      notifier.clear();
      final state = container.read(cartProvider);
      expect(state.items, isEmpty);
      expect(state.coupon, isNull);
    });

    test('setCoupon — sets coupon', () {
      final coupon = {'code': 'SAVE10', 'type': 'percent', 'value': 10};
      notifier.setCoupon(coupon);
      final state = container.read(cartProvider);
      expect(state.coupon, isNotNull);
      expect(state.coupon!['code'], 'SAVE10');
    });

    test('setCoupon — clears coupon when passed null', () {
      notifier.setCoupon({'code': 'X', 'type': 'flat', 'value': 100});
      notifier.setCoupon(null);
      final state = container.read(cartProvider);
      expect(state.coupon, isNull);
    });
  });
}
