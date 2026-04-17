import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../features/addresses/addresses_page.dart';
import '../features/auth/auth_page.dart';
import '../features/cart/cart_page.dart';
import '../features/checkout/checkout_page.dart';
import '../features/home/home_page.dart';
import '../features/onboarding/onboarding_page.dart';
import '../features/orders/order_detail_page.dart';
import '../features/orders/orders_page.dart';
import '../features/product/product_detail_page.dart';
import '../features/product/write_review_page.dart';
import '../features/profile/profile_page.dart';
import '../features/search/search_page.dart';
import '../features/shop/shop_page.dart';
import '../features/splash/splash_page.dart';
import '../features/wishlist/wishlist_page.dart';
import '../shared/widgets/main_scaffold.dart';

final goRouterProvider = Provider<GoRouter>((ref) {
  return GoRouter(
    initialLocation: '/splash',
    routes: [
      GoRoute(path: '/splash', builder: (_, __) => const SplashPage()),
      GoRoute(path: '/onboarding', builder: (_, __) => const OnboardingPage()),
      ShellRoute(
        builder: (context, state, child) => MainScaffold(child: child),
        routes: [
          GoRoute(path: '/', builder: (_, __) => const HomePage()),
          GoRoute(path: '/shop', builder: (_, state) {
            final category = state.uri.queryParameters['category'];
            final tag = state.uri.queryParameters['tag'];
            return ShopPage(category: category, tag: tag);
          }),
          GoRoute(path: '/search', builder: (_, __) => const SearchPage()),
          GoRoute(path: '/cart', builder: (_, __) => const CartPage()),
          GoRoute(path: '/orders', builder: (_, __) => const OrdersPage()),
          GoRoute(path: '/profile', builder: (_, __) => const ProfilePage()),
          GoRoute(path: '/wishlist', builder: (_, __) => const WishlistPage()),
        ],
      ),
      GoRoute(
        path: '/product/:slug',
        builder: (_, state) => ProductDetailPage(slug: state.pathParameters['slug']!),
      ),
      GoRoute(
        path: '/order/:id',
        builder: (_, state) => OrderDetailPage(orderId: state.pathParameters['id']!),
      ),
      GoRoute(
        path: '/write-review/:productId',
        builder: (_, state) => WriteReviewPage(
          productId: state.pathParameters['productId']!,
          productName: state.uri.queryParameters['name'] ?? 'Product',
        ),
      ),
      GoRoute(path: '/checkout', builder: (_, __) => const CheckoutPage()),
      GoRoute(path: '/auth', builder: (_, __) => const AuthPage()),
      GoRoute(path: '/addresses', builder: (_, __) => const AddressesPage()),
    ],
  );
});
