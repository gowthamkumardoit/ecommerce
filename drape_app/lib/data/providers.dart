import 'dart:convert';

import 'package:firebase_auth/firebase_auth.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'models/order.dart';
import 'models/product.dart';
import 'services/auth_service.dart';
import 'services/firestore_service.dart';

// ── Theme mode ──

class ThemeModeNotifier extends StateNotifier<ThemeMode> {
  ThemeModeNotifier() : super(ThemeMode.system) {
    _load();
  }

  static const _key = 'drape_theme_mode';

  Future<void> _load() async {
    final prefs = await SharedPreferences.getInstance();
    final value = prefs.getString(_key) ?? 'system';
    state = _fromString(value);
  }

  Future<void> setMode(ThemeMode mode) async {
    state = mode;
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(_key, _toString(mode));
  }

  static ThemeMode _fromString(String v) => switch (v) {
        'light' => ThemeMode.light,
        'dark' => ThemeMode.dark,
        _ => ThemeMode.system,
      };

  static String _toString(ThemeMode m) => switch (m) {
        ThemeMode.light => 'light',
        ThemeMode.dark => 'dark',
        _ => 'system',
      };
}

final themeModeProvider =
    StateNotifierProvider<ThemeModeNotifier, ThemeMode>((ref) => ThemeModeNotifier());

final authServiceProvider = Provider<AuthService>((ref) => AuthService());
final firestoreProvider = Provider<FirestoreService>((ref) => FirestoreService());

final authStateProvider = StreamProvider<User?>(
  (ref) => ref.watch(authServiceProvider).authStateChanges(),
);

final userProfileStreamProvider = StreamProvider<UserProfile?>((ref) {
  final auth = ref.watch(authStateProvider).valueOrNull;
  if (auth == null) return const Stream.empty();
  return ref.watch(firestoreProvider).streamUserProfile(auth.uid);
});

/// All products, cached once per session.
final productsProvider = FutureProvider<List<Product>>((ref) async {
  return ref.watch(firestoreProvider).getProducts();
});

final categoriesProvider = FutureProvider<List<CategoryDoc>>((ref) async {
  return ref.watch(firestoreProvider).getCategories();
});

final bannersProvider = FutureProvider<List<BannerDoc>>((ref) async {
  return ref.watch(firestoreProvider).getActiveBanners();
});

final announcementsProvider = FutureProvider<List<String>>((ref) async {
  return ref.watch(firestoreProvider).getActiveAnnouncementTexts();
});

final settingsProvider = FutureProvider<Map<String, dynamic>>((ref) async {
  return ref.watch(firestoreProvider).getSettings();
});

/// ===== Cart =====

class CartState {
  final List<CartItem> items;
  final Map<String, dynamic>? coupon; // { code, type, value, discount }

  const CartState({this.items = const [], this.coupon});

  double get subtotal => items.fold(0, (s, i) => s + i.lineTotal);
  int get count => items.fold(0, (s, i) => s + i.quantity);

  double get discount {
    if (coupon == null) return 0;
    final type = coupon!['type'] as String;
    final value = (coupon!['value'] as num).toDouble();
    double d = type == 'percent' ? (subtotal * value / 100) : value;
    final max = coupon!['maxDiscount'];
    if (max is num) d = d < max.toDouble() ? d : max.toDouble();
    return d > subtotal ? subtotal : d;
  }

  CartState copyWith({List<CartItem>? items, Map<String, dynamic>? coupon, bool clearCoupon = false}) =>
      CartState(items: items ?? this.items, coupon: clearCoupon ? null : (coupon ?? this.coupon));
}

class CartNotifier extends StateNotifier<CartState> {
  CartNotifier(this.ref) : super(const CartState()) {
    _load();
  }
  final Ref ref;

  Future<void> _load() async {
    final prefs = await SharedPreferences.getInstance();
    final raw = prefs.getString('drape_cart_v1');
    if (raw != null) {
      try {
        final decoded = jsonDecode(raw) as Map<String, dynamic>;
        final items = ((decoded['items'] ?? const []) as List)
            .map((e) => CartItem.fromMap((e as Map).cast<String, dynamic>()))
            .toList();
        state = CartState(items: items, coupon: decoded['coupon'] as Map<String, dynamic>?);
      } catch (_) {}
    }
  }

  Future<void> _persist() async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString('drape_cart_v1', jsonEncode({
      'items': state.items.map((e) => e.toMap()).toList(),
      'coupon': state.coupon,
    }));
    final user = ref.read(authStateProvider).valueOrNull;
    if (user != null) {
      await ref.read(firestoreProvider).saveCart(
            user.uid,
            state.items,
            email: user.email,
            displayName: user.displayName,
          );
    }
  }

  void add(CartItem item) {
    final idx = state.items.indexWhere((i) =>
        i.productId == item.productId && i.size == item.size && i.color == item.color);
    final list = [...state.items];
    if (idx >= 0) {
      list[idx] = list[idx].copyWith(quantity: list[idx].quantity + item.quantity);
    } else {
      list.add(item);
    }
    state = state.copyWith(items: list);
    _persist();
  }

  void updateQuantity(CartItem item, int qty) {
    if (qty <= 0) {
      remove(item);
      return;
    }
    final list = state.items.map((i) {
      final match = i.productId == item.productId && i.size == item.size && i.color == item.color;
      return match ? i.copyWith(quantity: qty) : i;
    }).toList();
    state = state.copyWith(items: list);
    _persist();
  }

  void remove(CartItem item) {
    final list = state.items
        .where((i) => !(i.productId == item.productId && i.size == item.size && i.color == item.color))
        .toList();
    state = state.copyWith(items: list);
    _persist();
  }

  void clear() {
    state = const CartState();
    _persist();
  }

  void setCoupon(Map<String, dynamic>? c) {
    state = state.copyWith(coupon: c, clearCoupon: c == null);
    _persist();
  }
}

final cartProvider = StateNotifierProvider<CartNotifier, CartState>((ref) => CartNotifier(ref));

/// ===== Wishlist (backed by userProfile.wishlist) =====

final wishlistProvider = Provider<List<String>>((ref) {
  return ref.watch(userProfileStreamProvider).valueOrNull?.wishlist ?? [];
});

final wishlistToggleProvider = Provider.family<Future<void> Function(String), String>((ref, uid) {
  return (slug) async {
    final profile = ref.read(userProfileStreamProvider).valueOrNull;
    if (profile == null) return;
    final list = [...profile.wishlist];
    if (list.contains(slug)) {
      list.remove(slug);
    } else {
      list.add(slug);
    }
    await ref.read(firestoreProvider).setWishlist(uid, list);
  };
});

/// ===== Recently viewed (local) =====

class RecentlyViewedNotifier extends StateNotifier<List<String>> {
  RecentlyViewedNotifier() : super(const []) {
    _load();
  }

  Future<void> _load() async {
    final prefs = await SharedPreferences.getInstance();
    state = prefs.getStringList('drape_recent_v1') ?? [];
  }

  Future<void> add(String key) async {
    final next = [key, ...state.where((x) => x != key)].take(8).toList();
    state = next;
    final prefs = await SharedPreferences.getInstance();
    await prefs.setStringList('drape_recent_v1', next);
  }
}

final recentlyViewedProvider =
    StateNotifierProvider<RecentlyViewedNotifier, List<String>>((ref) => RecentlyViewedNotifier());
