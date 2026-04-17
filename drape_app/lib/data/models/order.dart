import 'package:cloud_firestore/cloud_firestore.dart';

class CartItem {
  final String productId;
  final String name;
  final double price;
  final String image;
  final String size;
  final String color;
  final int quantity;

  const CartItem({
    required this.productId,
    required this.name,
    required this.price,
    required this.image,
    required this.size,
    required this.color,
    this.quantity = 1,
  });

  double get lineTotal => price * quantity;

  Map<String, dynamic> toMap() => {
        'productId': productId,
        'name': name,
        'price': price,
        'image': image,
        'size': size,
        'color': color,
        'quantity': quantity,
      };

  factory CartItem.fromMap(Map<String, dynamic> d) => CartItem(
        productId: (d['productId'] ?? '') as String,
        name: (d['name'] ?? '') as String,
        price: ((d['price'] ?? 0) as num).toDouble(),
        image: (d['image'] ?? '') as String,
        size: (d['size'] ?? 'Free Size') as String,
        color: (d['color'] ?? '') as String,
        quantity: ((d['quantity'] ?? 1) as num).toInt(),
      );

  CartItem copyWith({int? quantity}) => CartItem(
        productId: productId,
        name: name,
        price: price,
        image: image,
        size: size,
        color: color,
        quantity: quantity ?? this.quantity,
      );
}

class Address {
  final String id;
  final String name;
  final String phone;
  final String line1;
  final String? line2;
  final String city;
  final String state;
  final String pincode;
  final bool isDefault;

  const Address({
    required this.id,
    required this.name,
    required this.phone,
    required this.line1,
    this.line2,
    required this.city,
    required this.state,
    required this.pincode,
    this.isDefault = false,
  });

  Map<String, dynamic> toMap() => {
        'id': id,
        'name': name,
        'phone': phone,
        'line1': line1,
        'line2': line2,
        'city': city,
        'state': state,
        'pincode': pincode,
        'isDefault': isDefault,
      };

  factory Address.fromMap(Map<String, dynamic> d) => Address(
        id: (d['id'] ?? '') as String,
        name: (d['name'] ?? '') as String,
        phone: (d['phone'] ?? '') as String,
        line1: (d['line1'] ?? '') as String,
        line2: d['line2'] as String?,
        city: (d['city'] ?? '') as String,
        state: (d['state'] ?? '') as String,
        pincode: (d['pincode'] ?? '') as String,
        isDefault: (d['isDefault'] ?? false) as bool,
      );

  String get formatted {
    final buf = StringBuffer(line1);
    if (line2 != null && line2!.isNotEmpty) buf.write(', $line2');
    buf.write(', $city, $state - $pincode');
    return buf.toString();
  }
}

class OrderDoc {
  final String id;
  final String userId;
  final List<CartItem> items;
  final double subtotal;
  final double shipping;
  final double discount;
  final double total;
  final String? couponCode;
  final String status;
  final String paymentStatus;
  final String? paymentId;
  final Address shippingAddress;
  final String? courier;
  final String? trackingNumber;
  final String? trackingUrl;
  final DateTime? createdAt;
  final DateTime? confirmedAt;
  final DateTime? shippedAt;
  final DateTime? deliveredAt;
  final DateTime? cancelledAt;
  final String? cancelReason;
  final String? returnStatus; // 'requested', 'approved', 'rejected'
  final String? returnReason;

  const OrderDoc({
    required this.id,
    required this.userId,
    required this.items,
    required this.subtotal,
    required this.shipping,
    required this.discount,
    required this.total,
    this.couponCode,
    required this.status,
    required this.paymentStatus,
    this.paymentId,
    required this.shippingAddress,
    this.courier,
    this.trackingNumber,
    this.trackingUrl,
    this.createdAt,
    this.confirmedAt,
    this.shippedAt,
    this.deliveredAt,
    this.cancelledAt,
    this.cancelReason,
    this.returnStatus,
    this.returnReason,
  });

  DateTime? _ts(dynamic v) => v is Timestamp ? v.toDate() : null;

  factory OrderDoc.fromFirestore(String id, Map<String, dynamic> d) {
    DateTime? ts(dynamic v) => v is Timestamp ? v.toDate() : null;

    return OrderDoc(
      id: id,
      userId: (d['userId'] ?? '') as String,
      items: ((d['items'] ?? const []) as List)
          .map((e) => CartItem.fromMap((e as Map).cast<String, dynamic>()))
          .toList(),
      subtotal: ((d['subtotal'] ?? 0) as num).toDouble(),
      shipping: ((d['shipping'] ?? 0) as num).toDouble(),
      discount: ((d['discount'] ?? 0) as num).toDouble(),
      total: ((d['total'] ?? 0) as num).toDouble(),
      couponCode: d['couponCode'] as String?,
      status: (d['status'] ?? 'placed') as String,
      paymentStatus: (d['paymentStatus'] ?? 'pending') as String,
      paymentId: d['paymentId'] as String?,
      shippingAddress: Address.fromMap(((d['shippingAddress'] ?? const {}) as Map).cast<String, dynamic>()),
      courier: d['courier'] as String?,
      trackingNumber: d['trackingNumber'] as String?,
      trackingUrl: d['trackingUrl'] as String?,
      createdAt: ts(d['createdAt']),
      confirmedAt: ts(d['confirmedAt']),
      shippedAt: ts(d['shippedAt']),
      deliveredAt: ts(d['deliveredAt']),
      cancelledAt: ts(d['cancelledAt']),
      cancelReason: d['cancelReason'] as String?,
      returnStatus: d['returnStatus'] as String?,
      returnReason: d['returnReason'] as String?,
    );
  }
}

class UserProfile {
  final String uid;
  final String email;
  final String displayName;
  final String? phone;
  final List<Address> addresses;
  final List<String> wishlist;
  final String role;

  const UserProfile({
    required this.uid,
    required this.email,
    required this.displayName,
    this.phone,
    this.addresses = const [],
    this.wishlist = const [],
    this.role = 'customer',
  });

  factory UserProfile.fromFirestore(String uid, Map<String, dynamic> d) => UserProfile(
        uid: uid,
        email: (d['email'] ?? '') as String,
        displayName: (d['displayName'] ?? '') as String,
        phone: d['phone'] as String?,
        addresses: ((d['addresses'] ?? const []) as List)
            .map((e) => Address.fromMap((e as Map).cast<String, dynamic>()))
            .toList(),
        wishlist: ((d['wishlist'] ?? const []) as List).cast<String>(),
        role: (d['role'] ?? 'customer') as String,
      );
}
