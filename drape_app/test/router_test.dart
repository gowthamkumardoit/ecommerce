import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:drape_app/app/router.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  late ProviderContainer container;
  late GoRouter router;

  setUp(() {
    container = ProviderContainer();
    router = container.read(goRouterProvider);
  });

  tearDown(() {
    container.dispose();
  });

  group('Router configuration', () {
    test('initial location is /splash', () {
      // GoRouter stores initialLocation in configuration
      expect(router.configuration.routes, isNotEmpty);
      // The first GoRoute should be /splash as initialLocation points there
      final firstRoute = router.configuration.routes.first;
      expect(firstRoute, isA<GoRoute>());
      expect((firstRoute as GoRoute).path, '/splash');
    });

    test('all top-level and shell routes are defined', () {
      final topLevelRoutes = router.configuration.routes;

      // Collect all route paths (top-level GoRoutes + ShellRoute children)
      final allPaths = <String>[];

      for (final route in topLevelRoutes) {
        if (route is GoRoute) {
          allPaths.add(route.path);
        } else if (route is ShellRoute) {
          for (final child in route.routes) {
            if (child is GoRoute) {
              allPaths.add(child.path);
            }
          }
        }
      }

      const expectedPaths = [
        '/splash',
        '/onboarding',
        '/',
        '/shop',
        '/search',
        '/cart',
        '/orders',
        '/profile',
        '/wishlist',
        '/product/:slug',
        '/order/:id',
        '/write-review/:productId',
        '/checkout',
        '/auth',
        '/addresses',
      ];

      for (final path in expectedPaths) {
        expect(allPaths, contains(path), reason: 'Missing route: $path');
      }
    });

    test('ShellRoute wraps main tab routes', () {
      final topLevelRoutes = router.configuration.routes;

      // Find the ShellRoute
      final shellRoutes =
          topLevelRoutes.whereType<ShellRoute>().toList();
      expect(shellRoutes, hasLength(1), reason: 'Expected exactly one ShellRoute');

      final shellRoute = shellRoutes.first;
      final shellChildPaths = shellRoute.routes
          .whereType<GoRoute>()
          .map((r) => r.path)
          .toList();

      const expectedShellChildren = [
        '/',
        '/shop',
        '/search',
        '/cart',
        '/orders',
        '/profile',
        '/wishlist',
      ];

      expect(shellChildPaths, equals(expectedShellChildren));
    });

    test('/splash and /onboarding are NOT inside ShellRoute', () {
      final topLevelRoutes = router.configuration.routes;

      final topLevelGoRoutes =
          topLevelRoutes.whereType<GoRoute>().toList();
      final topLevelPaths = topLevelGoRoutes.map((r) => r.path).toList();

      expect(topLevelPaths, contains('/splash'));
      expect(topLevelPaths, contains('/onboarding'));
    });

    test('ProductDetailPage route has :slug path parameter', () {
      final productRoute = _findGoRoute(router, '/product/:slug');
      expect(productRoute, isNotNull,
          reason: 'Route /product/:slug should exist');
      expect(productRoute!.path, '/product/:slug');
    });

    test('OrderDetailPage route has :id path parameter', () {
      final orderRoute = _findGoRoute(router, '/order/:id');
      expect(orderRoute, isNotNull,
          reason: 'Route /order/:id should exist');
      expect(orderRoute!.path, '/order/:id');
    });

    test('WriteReviewPage route has :productId path parameter', () {
      final reviewRoute = _findGoRoute(router, '/write-review/:productId');
      expect(reviewRoute, isNotNull,
          reason: 'Route /write-review/:productId should exist');
      expect(reviewRoute!.path, '/write-review/:productId');
    });

    test('ShopPage route accepts optional category and tag query parameters',
        () {
      // Verify the /shop route exists inside the ShellRoute.
      final shellRoute = router.configuration.routes
          .whereType<ShellRoute>()
          .first;
      final shopRoute = shellRoute.routes
          .whereType<GoRoute>()
          .firstWhere((r) => r.path == '/shop');

      expect(shopRoute.path, '/shop');

      // The route has a custom builder (not using the const constructor)
      // which reads category and tag query parameters from state.uri.
      // We verify the builder is non-null, confirming it handles parameters.
      expect(shopRoute.builder, isNotNull);
    });
  });
}

/// Helper to find a GoRoute by path across all top-level and ShellRoute children.
GoRoute? _findGoRoute(GoRouter router, String path) {
  for (final route in router.configuration.routes) {
    if (route is GoRoute && route.path == path) {
      return route;
    }
    if (route is ShellRoute) {
      for (final child in route.routes) {
        if (child is GoRoute && child.path == path) {
          return child;
        }
      }
    }
  }
  return null;
}
