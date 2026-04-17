# Drape App (Flutter)

Mobile storefront for Drape — mirrors the web app's key customer flows and talks to the same Firebase project (`e-comm-div`).

## What's built

- **Home** — hero carousel (from Firestore `banners`), featured products, bestsellers, category strip
- **Shop** — grid with sort + category + fabric filters
- **Product detail** — image carousel, variants, add-to-cart, wishlist, verified-buyer reviews, admin reply blocks
- **Cart** — qty controls, coupon, free-shipping progress, sticky total
- **Checkout** — saved addresses with default pre-selection, guest checkout, creates order + decrements stock
- **Orders** — user's order history with tracking info
- **Profile** — account overview, sign out
- **Search** — debounced in-memory search across products
- **Auth** — email/password, Google, and anonymous (guest) sign-in

All data flows through Firestore using the same collections and schema as the web storefront.

## First-time setup

### 1. Install Flutter SDK

https://docs.flutter.dev/get-started/install — confirm with `flutter doctor`.

### 2. Bootstrap the platform folders

Platform scaffolding (`android/`, `ios/`, etc.) isn't checked in. From `drape_app/`:

```bash
flutter create .
```

This generates the missing platform directories without touching `lib/` or `pubspec.yaml`.

### 3. Install the FlutterFire CLI and configure

```bash
dart pub global activate flutterfire_cli
flutterfire configure --project=e-comm-div
```

Pick **Android**, **iOS** (and **web** if you want it) when prompted. This replaces `lib/firebase_options.dart` with real credentials and drops platform-specific config files into `android/app/` and `ios/Runner/`.

### 4. Enable anonymous auth in Firebase Console

Firebase → Authentication → Sign-in method → enable **Anonymous**. Guest checkout relies on it.

### 5. Install packages and run

```bash
flutter pub get
flutter run
```

Pick an attached device / emulator. You should see the home page, load products from Firestore, add to cart, and complete a demo checkout.

## Architecture notes

- **State**: `flutter_riverpod` — providers live in `lib/data/providers.dart`
- **Data layer**: `lib/data/services/firestore_service.dart` mirrors the web's Firestore helpers (products, categories, orders, reviews, carts, etc.)
- **Cart persistence**: `SharedPreferences` locally + `carts/{uid}` in Firestore when signed in (same doc the web app syncs to)
- **Stock decrement** on order placement runs the same atomic Firestore update the web flow uses
- **Theme**: mirrors the web storefront — Playfair Display + Poppins via `google_fonts`, burgundy + gold palette
- **Routing**: `go_router` with a `ShellRoute` wrapping the bottom-nav pages

## What's not in this first cut

- Razorpay payment (checkout runs in demo mode — creates a paid order with a `demo_*` payment id; the dependency is installed but the native SDK wiring is left to you — see [razorpay_flutter docs](https://pub.dev/packages/razorpay_flutter))
- Algolia-powered search — kept as local in-memory filter for speed of setup; swap in the `algoliasearch` package later if needed
- Push notifications — `firebase_messaging` isn't added; add it when you want order-shipped pushes
- Returns request flow, Product Q&A submission, Content Pages / blog, Newsletter signup — the web has them; the app can reuse the same Firestore helpers
- Media upload for reviews — add `image_picker` + `firebase_storage` upload when needed

## Rebuilds

After pulling new code:

```bash
flutter pub get
flutter run
```

If you change Firebase config:

```bash
flutterfire configure --project=e-comm-div
```
