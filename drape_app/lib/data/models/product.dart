import 'package:cloud_firestore/cloud_firestore.dart';

class Product {
  final String id;
  final String name;
  final String slug;
  final String description;
  final double price;
  final double? compareAtPrice;
  final String category;
  final String? fabric;
  final List<String> color;
  final List<String> sizes;
  final List<String> images;
  final int stock;
  final bool featured;
  final bool bestseller;
  final List<String> tags;
  final List<String> occasion;
  final int? views;
  final int? lowStockThreshold;

  const Product({
    required this.id,
    required this.name,
    required this.slug,
    required this.description,
    required this.price,
    this.compareAtPrice,
    required this.category,
    this.fabric,
    this.color = const [],
    this.sizes = const [],
    this.images = const [],
    this.stock = 0,
    this.featured = false,
    this.bestseller = false,
    this.tags = const [],
    this.occasion = const [],
    this.views,
    this.lowStockThreshold,
  });

  factory Product.fromFirestore(String id, Map<String, dynamic> d) {
    return Product(
      id: id,
      name: (d['name'] ?? '') as String,
      slug: (d['slug'] ?? id) as String,
      description: (d['description'] ?? '') as String,
      price: ((d['price'] ?? 0) as num).toDouble(),
      compareAtPrice: d['compareAtPrice'] == null ? null : ((d['compareAtPrice']) as num).toDouble(),
      category: (d['category'] ?? '') as String,
      fabric: d['fabric'] as String?,
      color: ((d['color'] ?? const []) as List).cast<String>(),
      sizes: ((d['sizes'] ?? const []) as List).cast<String>(),
      images: ((d['images'] ?? const []) as List).cast<String>(),
      stock: ((d['stock'] ?? 0) as num).toInt(),
      featured: (d['featured'] ?? false) as bool,
      bestseller: (d['bestseller'] ?? false) as bool,
      tags: ((d['tags'] ?? const []) as List).cast<String>(),
      occasion: ((d['occasion'] ?? const []) as List).cast<String>(),
      views: (d['views'] as num?)?.toInt(),
      lowStockThreshold: (d['lowStockThreshold'] as num?)?.toInt(),
    );
  }

  int get discountPercent {
    if (compareAtPrice == null || compareAtPrice! <= price) return 0;
    return (((compareAtPrice! - price) / compareAtPrice!) * 100).round();
  }

  String? get firstImage => images.isNotEmpty ? images.first : null;
}

class CategoryDoc {
  final String id;
  final String name;
  final String slug;
  final String description;
  final String image;

  const CategoryDoc({
    required this.id,
    required this.name,
    required this.slug,
    required this.description,
    required this.image,
  });

  factory CategoryDoc.fromFirestore(String id, Map<String, dynamic> d) {
    return CategoryDoc(
      id: id,
      name: (d['name'] ?? '') as String,
      slug: (d['slug'] ?? id) as String,
      description: (d['description'] ?? '') as String,
      image: (d['image'] ?? '') as String,
    );
  }
}

class BannerDoc {
  final String id;
  final String title;
  final String? subtitle;
  final String? ctaLabel;
  final String? ctaHref;
  final String image;
  final int order;
  final bool active;

  const BannerDoc({
    required this.id,
    required this.title,
    this.subtitle,
    this.ctaLabel,
    this.ctaHref,
    required this.image,
    this.order = 0,
    this.active = true,
  });

  factory BannerDoc.fromFirestore(String id, Map<String, dynamic> d) => BannerDoc(
        id: id,
        title: (d['title'] ?? '') as String,
        subtitle: d['subtitle'] as String?,
        ctaLabel: d['ctaLabel'] as String?,
        ctaHref: d['ctaHref'] as String?,
        image: (d['image'] ?? '') as String,
        order: ((d['order'] ?? 0) as num).toInt(),
        active: (d['active'] ?? true) as bool,
      );
}

class Review {
  final String id;
  final String userId;
  final String userName;
  final String productId;
  final int rating;
  final String comment;
  final List<String>? images;
  final String? video;
  final String? status;
  final String? adminReply;
  final DateTime? createdAt;

  const Review({
    required this.id,
    required this.userId,
    required this.userName,
    required this.productId,
    required this.rating,
    required this.comment,
    this.images,
    this.video,
    this.status,
    this.adminReply,
    this.createdAt,
  });

  factory Review.fromFirestore(String id, Map<String, dynamic> d) {
    DateTime? ca;
    final raw = d['createdAt'];
    if (raw is Timestamp) ca = raw.toDate();
    return Review(
      id: id,
      userId: (d['userId'] ?? '') as String,
      userName: (d['userName'] ?? 'Customer') as String,
      productId: (d['productId'] ?? '') as String,
      rating: ((d['rating'] ?? 0) as num).toInt(),
      comment: (d['comment'] ?? '') as String,
      images: (d['images'] as List?)?.cast<String>(),
      video: d['video'] as String?,
      status: d['status'] as String?,
      adminReply: d['adminReply'] as String?,
      createdAt: ca,
    );
  }
}
