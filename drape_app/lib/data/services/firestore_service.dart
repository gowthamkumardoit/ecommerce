import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:firebase_auth/firebase_auth.dart';

import '../models/order.dart';
import '../models/product.dart';

class FirestoreService {
  final FirebaseFirestore _db = FirebaseFirestore.instance;

  // ============ Products ============

  Future<List<Product>> getProducts() async {
    final snap = await _db.collection('products').get();
    return snap.docs.map((d) => Product.fromFirestore(d.id, d.data())).toList();
  }

  Future<Product?> getProductById(String id) async {
    final snap = await _db.doc('products/$id').get();
    if (!snap.exists) return null;
    return Product.fromFirestore(snap.id, snap.data()!);
  }

  Future<Product?> getProductBySlug(String slug) async {
    final snap = await _db.collection('products').where('slug', isEqualTo: slug).limit(1).get();
    if (snap.docs.isEmpty) return null;
    final d = snap.docs.first;
    return Product.fromFirestore(d.id, d.data());
  }

  Future<void> incrementProductViews(String productId) async {
    await _db.doc('products/$productId').update({'views': FieldValue.increment(1)});
  }

  // ============ Categories ============

  Future<List<CategoryDoc>> getCategories() async {
    final snap = await _db.collection('categories').get();
    return snap.docs.map((d) => CategoryDoc.fromFirestore(d.id, d.data())).toList();
  }

  // ============ Banners ============

  Future<List<BannerDoc>> getActiveBanners() async {
    final snap = await _db.collection('banners').orderBy('order').get();
    return snap.docs
        .map((d) => BannerDoc.fromFirestore(d.id, d.data()))
        .where((b) => b.active)
        .toList();
  }

  // ============ Announcements ============

  Future<List<String>> getActiveAnnouncementTexts() async {
    final snap = await _db.collection('announcements').get();
    return snap.docs
        .where((d) => (d.data()['active'] ?? true) as bool)
        .map((d) => (d.data()['text'] ?? '') as String)
        .where((t) => t.isNotEmpty)
        .toList();
  }

  // ============ Settings ============

  Future<Map<String, dynamic>> getSettings() async {
    final snap = await _db.doc('settings/general').get();
    return snap.data() ?? {};
  }

  // ============ Reviews ============

  Future<List<Review>> getReviewsByProduct(String productIdOrSlug, {String? alsoMatch}) async {
    final keys = <String>{productIdOrSlug, if (alsoMatch != null) alsoMatch};
    final seen = <String>{};
    final all = <Review>[];
    for (final k in keys) {
      final snap = await _db.collection('reviews').where('productId', isEqualTo: k).get();
      for (final d in snap.docs) {
        if (seen.contains(d.id)) continue;
        seen.add(d.id);
        all.add(Review.fromFirestore(d.id, d.data()));
      }
    }
    // Hide rejected; sort newest first
    final visible = all.where((r) => r.status != 'rejected').toList()
      ..sort((a, b) {
        final ax = a.createdAt?.millisecondsSinceEpoch ?? 0;
        final bx = b.createdAt?.millisecondsSinceEpoch ?? 0;
        return bx - ax;
      });
    return visible;
  }

  Future<Set<String>> getVerifiedBuyerIds(String productIdOrSlug, {String? slug}) async {
    final ids = <String>{};
    try {
      final snap = await _db.collection('orders').get();
      for (final d in snap.docs) {
        final data = d.data();
        final uid = data['userId'] as String?;
        if (uid == null) continue;
        final items = (data['items'] ?? []) as List;
        final matches = items.any((it) {
          final pid = (it is Map) ? it['productId'] : null;
          return pid == productIdOrSlug || (slug != null && pid == slug);
        });
        if (matches) ids.add(uid);
      }
    } catch (_) {}
    return ids;
  }

  Future<void> addReview({
    required String userId,
    required String userName,
    required String productId,
    required int rating,
    required String comment,
  }) async {
    await _db.collection('reviews').add({
      'userId': userId,
      'userName': userName,
      'productId': productId,
      'rating': rating,
      'comment': comment,
      'createdAt': FieldValue.serverTimestamp(),
    });
  }

  // ============ Orders ============

  Future<List<OrderDoc>> getOrdersByUser(String userId) async {
    final snap = await _db.collection('orders').where('userId', isEqualTo: userId).get();
    final list = snap.docs.map((d) => OrderDoc.fromFirestore(d.id, d.data())).toList();
    list.sort((a, b) => (b.createdAt?.millisecondsSinceEpoch ?? 0) - (a.createdAt?.millisecondsSinceEpoch ?? 0));
    return list;
  }

  Future<String> createOrder(Map<String, dynamic> data) async {
    final ref = await _db.collection('orders').add({
      ...data,
      'createdAt': FieldValue.serverTimestamp(),
      'updatedAt': FieldValue.serverTimestamp(),
    });
    return ref.id;
  }

  Future<void> cancelOrder(String orderId, String reason) async {
    await _db.doc('orders/$orderId').update({
      'status': 'cancelled',
      'cancelReason': reason,
      'cancelledAt': FieldValue.serverTimestamp(),
      'updatedAt': FieldValue.serverTimestamp(),
    });
  }

  Future<void> requestReturn(String orderId, String reason) async {
    await _db.doc('orders/$orderId').update({
      'returnStatus': 'requested',
      'returnReason': reason,
      'returnRequestedAt': FieldValue.serverTimestamp(),
      'updatedAt': FieldValue.serverTimestamp(),
    });
  }

  // ============ User profile ============

  Future<UserProfile?> getUserProfile(String uid) async {
    final snap = await _db.doc('users/$uid').get();
    if (!snap.exists) return null;
    return UserProfile.fromFirestore(snap.id, snap.data()!);
  }

  Stream<UserProfile?> streamUserProfile(String uid) {
    return _db.doc('users/$uid').snapshots().map((snap) =>
        snap.exists ? UserProfile.fromFirestore(snap.id, snap.data()!) : null);
  }

  Future<void> updateUserProfile(String uid, Map<String, dynamic> data) async {
    await _db.doc('users/$uid').update(data);
  }

  Future<void> setWishlist(String uid, List<String> wishlist) async {
    await _db.doc('users/$uid').update({'wishlist': wishlist});
  }

  // ============ Coupons ============

  Future<Map<String, dynamic>?> findCouponByCode(String code) async {
    final snap = await _db
        .collection('coupons')
        .where('code', isEqualTo: code.toUpperCase().trim())
        .limit(1)
        .get();
    if (snap.docs.isEmpty) return null;
    return {'id': snap.docs.first.id, ...snap.docs.first.data()};
  }

  /// Validates a coupon code against Firestore rules and the given subtotal.
  /// Returns a map with coupon details on success, or throws a [String] error.
  Future<Map<String, dynamic>> validateCoupon(String code, double subtotal) async {
    final coupon = await findCouponByCode(code);
    if (coupon == null) throw 'Invalid coupon code';

    final active = coupon['active'] as bool? ?? false;
    if (!active) throw 'This coupon is no longer active';

    final expiresAt = coupon['expiresAt'] as Timestamp?;
    if (expiresAt != null && expiresAt.toDate().isBefore(DateTime.now())) {
      throw 'This coupon has expired';
    }

    final minOrder = (coupon['minOrder'] as num?)?.toDouble() ?? 0;
    if (subtotal < minOrder) {
      throw 'Minimum order of \u20B9${minOrder.toInt()} required';
    }

    final type = coupon['type'] as String;
    final value = (coupon['value'] as num).toDouble();
    final maxDiscount = coupon['maxDiscount'] as num?;

    double discount = type == 'percent' ? (subtotal * value / 100) : value;
    if (maxDiscount != null && discount > maxDiscount.toDouble()) {
      discount = maxDiscount.toDouble();
    }
    if (discount > subtotal) discount = subtotal;

    return {
      'code': (coupon['code'] as String).toUpperCase().trim(),
      'type': type,
      'value': value,
      'maxDiscount': maxDiscount,
      'discount': discount,
    };
  }

  // ============ Newsletter ============

  Future<void> subscribeNewsletter(String email) async {
    final clean = email.trim().toLowerCase();
    await _db.collection('newsletter_subscribers').add({
      'email': clean,
      'source': 'mobile_app',
      'createdAt': FieldValue.serverTimestamp(),
    });
  }

  // ============ Cart persistence ============

  Future<void> saveCart(String userId, List<CartItem> items, {String? email, String? displayName}) async {
    final total = items.fold<double>(0, (s, i) => s + i.lineTotal);
    await _db.doc('carts/$userId').set({
      'userId': userId,
      'email': email,
      'displayName': displayName,
      'items': items.map((i) => i.toMap()).toList(),
      'total': total,
      'updatedAt': FieldValue.serverTimestamp(),
    });
  }

  Future<List<CartItem>?> loadCart(String userId) async {
    final snap = await _db.doc('carts/$userId').get();
    if (!snap.exists) return null;
    final items = (snap.data()?['items'] ?? const []) as List;
    return items.map((e) => CartItem.fromMap((e as Map).cast<String, dynamic>())).toList();
  }

  Future<void> deleteCart(String userId) async {
    try {
      await _db.doc('carts/$userId').delete();
    } catch (_) {}
  }
}

/// Stock decrement for client-side checkout (mirrors the web flow).
Future<void> decrementStockForOrder({
  required List<CartItem> items,
  required String orderId,
  required String userId,
}) async {
  final db = FirebaseFirestore.instance;
  // Aggregate quantities per productKey
  final totals = <String, ({int qty, String name})>{};
  for (final it in items) {
    final prev = totals[it.productId];
    totals[it.productId] = (qty: (prev?.qty ?? 0) + it.quantity, name: it.name);
  }

  for (final entry in totals.entries) {
    final key = entry.key;
    final qty = entry.value.qty;
    final name = entry.value.name;

    // Resolve by id then by slug
    DocumentReference<Map<String, dynamic>>? ref;
    Map<String, dynamic>? data;
    final direct = await db.doc('products/$key').get();
    if (direct.exists) {
      ref = direct.reference;
      data = direct.data();
    } else {
      final q = await db.collection('products').where('slug', isEqualTo: key).limit(1).get();
      if (q.docs.isNotEmpty) {
        ref = q.docs.first.reference;
        data = q.docs.first.data();
      }
    }
    if (ref == null || data == null) continue;

    final before = ((data['stock'] ?? 0) as num).toInt();
    final after = (before - qty).clamp(0, 1 << 30);
    if (after == before) continue;
    await ref.update({'stock': after, 'updatedAt': FieldValue.serverTimestamp()});

    try {
      final uid = FirebaseAuth.instance.currentUser?.uid ?? 'system';
      await db.collection('inventory_logs').add({
        'productId': ref.id,
        'productName': name,
        'change': -(before - after),
        'reason': 'order:$orderId',
        'beforeStock': before,
        'afterStock': after,
        'actorId': uid,
        'createdAt': FieldValue.serverTimestamp(),
      });
    } catch (_) {}
  }
}
