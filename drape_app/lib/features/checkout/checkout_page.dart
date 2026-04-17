import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';
import 'package:razorpay_flutter/razorpay_flutter.dart';

import '../../app/theme.dart';
import '../../data/models/order.dart';
import '../../data/providers.dart';
import '../../data/services/firestore_service.dart';

final _inr = NumberFormat.currency(locale: 'en_IN', symbol: '₹', decimalDigits: 0);

class CheckoutPage extends ConsumerStatefulWidget {
  const CheckoutPage({super.key});

  @override
  ConsumerState<CheckoutPage> createState() => _CheckoutPageState();
}

enum _PaymentMethod { online, cod }

class _CheckoutPageState extends ConsumerState<CheckoutPage> {
  final _formKey = GlobalKey<FormState>();
  String? _selectedAddressId;
  bool _useNew = false;
  bool _saveToProfile = true;
  bool _placing = false;
  _PaymentMethod _paymentMethod = _PaymentMethod.online;

  late final Razorpay _razorpay;
  Address? _pendingShipping;

  final _name = TextEditingController();
  final _phone = TextEditingController();
  final _email = TextEditingController();
  final _line1 = TextEditingController();
  final _line2 = TextEditingController();
  final _city = TextEditingController();
  final _state = TextEditingController(text: 'Tamil Nadu');
  final _pincode = TextEditingController();

  @override
  void initState() {
    super.initState();
    _razorpay = Razorpay();
    _razorpay.on(Razorpay.EVENT_PAYMENT_SUCCESS, _onPaymentSuccess);
    _razorpay.on(Razorpay.EVENT_PAYMENT_ERROR, _onPaymentError);
    _razorpay.on(Razorpay.EVENT_EXTERNAL_WALLET, _onExternalWallet);
  }

  @override
  void dispose() {
    _razorpay.clear();
    for (final c in [_name, _phone, _email, _line1, _line2, _city, _state, _pincode]) {
      c.dispose();
    }
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final auth = ref.watch(authStateProvider).valueOrNull;
    final profile = ref.watch(userProfileStreamProvider).valueOrNull;
    final cart = ref.watch(cartProvider);
    final settings = ref.watch(settingsProvider).valueOrNull ?? const {};
    final taxPercent = (settings['taxPercent'] as num?)?.toDouble() ?? 0;

    if (auth == null) {
      return Scaffold(
        backgroundColor: kBg,
        appBar: AppBar(title: const Text('Checkout'), backgroundColor: Colors.white, elevation: 0),
        body: Padding(
          padding: const EdgeInsets.all(32),
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              Container(
                width: 96,
                height: 96,
                decoration: const BoxDecoration(color: kPrimarySoft, shape: BoxShape.circle),
                child: const Icon(Icons.lock_outline_rounded, size: 44, color: kPrimary),
              ),
              const SizedBox(height: 20),
              Text('Almost there', style: Theme.of(context).textTheme.headlineSmall),
              const SizedBox(height: 8),
              const Text(
                'Sign in or continue as a guest to complete checkout.',
                textAlign: TextAlign.center,
                style: TextStyle(color: kTextSecondary),
              ),
              const SizedBox(height: 24),
              SizedBox(
                width: double.infinity,
                child: ElevatedButton(
                  onPressed: () => context.push('/auth'),
                  child: const Text('Sign In / Create Account'),
                ),
              ),
              const SizedBox(height: 8),
              SizedBox(
                width: double.infinity,
                child: OutlinedButton(
                  onPressed: () async {
                    await ref.read(authServiceProvider).signInAnonymously();
                    if (mounted) setState(() {});
                  },
                  child: const Text('Continue as guest'),
                ),
              ),
            ],
          ),
        ),
      );
    }

    final addresses = profile?.addresses ?? [];
    final isGuest = auth.isAnonymous;

    if (_selectedAddressId == null && addresses.isNotEmpty && !_useNew) {
      final def = addresses.firstWhere((a) => a.isDefault, orElse: () => addresses.first);
      _selectedAddressId = def.id;
      _applyAddress(def);
    }

    final subtotal = cart.subtotal;
    final discount = cart.discount;
    final shipping = (subtotal - discount) >= 999 ? 0.0 : 99.0;
    final taxable = (subtotal - discount + shipping).clamp(0, double.infinity).toDouble();
    final tax = (taxable * taxPercent / 100).round().toDouble();
    final total = taxable + tax;

    return Scaffold(
      backgroundColor: kBg,
      appBar: AppBar(
        title: const Text('Checkout'),
        backgroundColor: Colors.white,
        elevation: 0,
        scrolledUnderElevation: 0,
        iconTheme: const IconThemeData(color: kTextPrimary),
        titleTextStyle: const TextStyle(
          color: kTextPrimary,
          fontSize: 17,
          fontWeight: FontWeight.w700,
        ),
      ),
      body: Form(
        key: _formKey,
        child: ListView(
          padding: const EdgeInsets.fromLTRB(16, 16, 16, 16),
          children: [
            // Progress indicator
            const _CheckoutSteps(currentStep: 1),
            const SizedBox(height: 20),

            _SectionCard(
              icon: Icons.local_shipping_outlined,
              title: 'Delivery address',
              subtitle: addresses.isNotEmpty && !_useNew
                  ? 'Choose a saved address'
                  : 'Where should we ship your order?',
              child: Column(
                children: [
                  if (addresses.isNotEmpty && !_useNew) ...[
                    for (final a in addresses)
                      _AddressTile(
                        address: a,
                        selected: _selectedAddressId == a.id,
                        onTap: () => setState(() {
                          _selectedAddressId = a.id;
                          _applyAddress(a);
                        }),
                      ),
                    const SizedBox(height: 4),
                    OutlinedButton.icon(
                      icon: const Icon(Icons.add, size: 16),
                      label: const Text('Use a new address'),
                      onPressed: () => setState(() {
                        _useNew = true;
                        _selectedAddressId = null;
                        _clearForm();
                      }),
                    ),
                  ] else ...[
                    _field(_name, 'Full name', icon: Icons.person_outline, required: true),
                    _field(_phone, 'Phone', icon: Icons.phone_outlined, required: true, keyboard: TextInputType.phone),
                    _field(_email, 'Email', icon: Icons.mail_outline, required: isGuest, keyboard: TextInputType.emailAddress),
                    _field(_line1, 'Address line 1', icon: Icons.home_outlined, required: true),
                    _field(_line2, 'Address line 2 (optional)', icon: Icons.apartment_outlined),
                    Row(
                      children: [
                        Expanded(child: _field(_city, 'City', required: true)),
                        const SizedBox(width: 10),
                        Expanded(child: _field(_state, 'State', required: true)),
                      ],
                    ),
                    _field(_pincode, 'PIN code', required: true, keyboard: TextInputType.number, maxLength: 6),
                    if (addresses.isNotEmpty)
                      TextButton.icon(
                        icon: const Icon(Icons.arrow_back, size: 14),
                        label: const Text('Use saved address'),
                        onPressed: () => setState(() {
                          _useNew = false;
                          _selectedAddressId = addresses.first.id;
                          _applyAddress(addresses.first);
                        }),
                        style: TextButton.styleFrom(foregroundColor: kPrimary),
                      ),
                    if (!isGuest)
                      Row(
                        children: [
                          Checkbox(
                            value: _saveToProfile,
                            activeColor: kPrimary,
                            onChanged: (v) => setState(() => _saveToProfile = v ?? true),
                          ),
                          const Expanded(
                            child: Text(
                              'Save this address to my profile',
                              style: TextStyle(fontSize: 13),
                            ),
                          ),
                        ],
                      ),
                  ],
                ],
              ),
            ),
            const SizedBox(height: 14),

            _SectionCard(
              icon: Icons.receipt_long_outlined,
              title: 'Order summary',
              subtitle: '${cart.items.length} ${cart.items.length == 1 ? "item" : "items"}',
              child: Column(
                children: [
                  _row('Subtotal', _inr.format(subtotal)),
                  if (discount > 0)
                    _row(
                      'Discount${cart.coupon != null ? " (${cart.coupon!['code']})" : ''}',
                      '− ${_inr.format(discount)}',
                      color: kSuccess,
                    ),
                  _row('Shipping', shipping == 0 ? 'FREE' : _inr.format(shipping),
                      color: shipping == 0 ? kSuccess : null),
                  if (taxPercent > 0) _row('Tax (${taxPercent.toStringAsFixed(0)}%)', _inr.format(tax)),
                  const Padding(
                    padding: EdgeInsets.symmetric(vertical: 10),
                    child: Divider(height: 1, color: kBorderSoft),
                  ),
                  Row(
                    children: [
                      const Text('Total', style: TextStyle(fontSize: 17, fontWeight: FontWeight.w700)),
                      const Spacer(),
                      Text(
                        _inr.format(total),
                        style: const TextStyle(
                          fontSize: 22,
                          fontWeight: FontWeight.w800,
                          color: kPrimary,
                        ),
                      ),
                    ],
                  ),
                ],
              ),
            ),
            const SizedBox(height: 14),

            _SectionCard(
              icon: Icons.payments_outlined,
              title: 'Payment',
              subtitle: 'Choose your payment method',
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  _PaymentOptionTile(
                    icon: Icons.account_balance_wallet_outlined,
                    title: 'Pay Online (Razorpay)',
                    subtitle: 'UPI, Cards, Netbanking & more',
                    selected: _paymentMethod == _PaymentMethod.online,
                    onTap: () => setState(() => _paymentMethod = _PaymentMethod.online),
                  ),
                  const SizedBox(height: 8),
                  _PaymentOptionTile(
                    icon: Icons.local_atm_outlined,
                    title: 'Cash on Delivery',
                    subtitle: 'Pay when your order arrives',
                    selected: _paymentMethod == _PaymentMethod.cod,
                    onTap: () => setState(() => _paymentMethod = _PaymentMethod.cod),
                  ),
                  if (_paymentMethod == _PaymentMethod.online) ...[
                    const SizedBox(height: 12),
                    Container(
                      padding: const EdgeInsets.all(12),
                      decoration: BoxDecoration(
                        color: kSecondarySoft,
                        borderRadius: BorderRadius.circular(kRadiusSm),
                      ),
                      child: Row(
                        children: [
                          const Icon(Icons.shield_outlined, size: 14, color: kSecondary),
                          const SizedBox(width: 8),
                          Expanded(
                            child: Text(
                              _hasRazorpayKey(settings)
                                  ? 'Secure payment powered by Razorpay'
                                  : 'Demo mode — no real payment is processed',
                              style: const TextStyle(fontSize: 11, color: kTextPrimary),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ],
                ],
              ),
            ),
            const SizedBox(height: 80),
          ],
        ),
      ),
      bottomNavigationBar: SafeArea(
        child: Container(
          padding: const EdgeInsets.fromLTRB(16, 12, 16, 12),
          decoration: BoxDecoration(
            color: Colors.white,
            border: const Border(top: BorderSide(color: kBorderSoft)),
            boxShadow: [
              BoxShadow(
                color: Colors.black.withValues(alpha: 0.05),
                blurRadius: 12,
                offset: const Offset(0, -4),
              ),
            ],
          ),
          child: SizedBox(
            width: double.infinity,
            child: ElevatedButton.icon(
              icon: _placing
                  ? const SizedBox()
                  : const Icon(Icons.lock_outline, size: 16),
              label: _placing
                  ? const SizedBox(
                      width: 20,
                      height: 20,
                      child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white),
                    )
                  : Text(_paymentMethod == _PaymentMethod.cod
                      ? 'Place Order (COD) ${_inr.format(total)}'
                      : 'Pay ${_inr.format(total)}'),
              onPressed: _placing ? null : _placeOrder,
            ),
          ),
        ),
      ),
    );
  }

  void _applyAddress(Address a) {
    _name.text = a.name;
    _phone.text = a.phone;
    _line1.text = a.line1;
    _line2.text = a.line2 ?? '';
    _city.text = a.city;
    _state.text = a.state;
    _pincode.text = a.pincode;
  }

  void _clearForm() {
    for (final c in [_name, _phone, _email, _line1, _line2, _city, _pincode]) {
      c.clear();
    }
    final auth = ref.read(authStateProvider).valueOrNull;
    if (auth?.email != null) _email.text = auth!.email!;
  }

  Widget _field(
    TextEditingController c,
    String label, {
    IconData? icon,
    bool required = false,
    TextInputType keyboard = TextInputType.text,
    int? maxLength,
  }) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 12),
      child: TextFormField(
        controller: c,
        keyboardType: keyboard,
        maxLength: maxLength,
        decoration: InputDecoration(
          labelText: label,
          counterText: '',
          prefixIcon: icon == null ? null : Icon(icon, size: 18, color: kTextSecondary),
        ),
        validator: required ? (v) => (v == null || v.isEmpty) ? 'Required' : null : null,
      ),
    );
  }

  Widget _row(String label, String value, {Color? color}) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 4),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Text(label, style: const TextStyle(color: kTextSecondary, fontSize: 13)),
          Text(
            value,
            style: TextStyle(
              fontSize: 13,
              fontWeight: FontWeight.w600,
              color: color ?? kTextPrimary,
            ),
          ),
        ],
      ),
    );
  }

  bool _hasRazorpayKey(Map<String, dynamic> settings) {
    final key = settings['razorpayKeyId'] as String?;
    return key != null && key.isNotEmpty && key != 'rzp_test_placeholder';
  }

  /// Resolves the shipping address from form / saved addresses,
  /// saves if needed, and returns it. Returns null if validation fails.
  Future<Address?> _resolveShippingAddress() async {
    final auth = ref.read(authStateProvider).valueOrNull;
    if (auth == null) return null;
    final addresses = ref.read(userProfileStreamProvider).valueOrNull?.addresses ?? [];

    if (!_useNew && _selectedAddressId != null && addresses.any((a) => a.id == _selectedAddressId)) {
      return addresses.firstWhere((a) => a.id == _selectedAddressId);
    }

    if (_formKey.currentState?.validate() != true) return null;
    if (_pincode.text.length != 6) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Enter a 6-digit PIN code')),
      );
      return null;
    }

    final shipping = Address(
      id: 'addr-${DateTime.now().millisecondsSinceEpoch}',
      name: _name.text.trim(),
      phone: _phone.text.trim(),
      line1: _line1.text.trim(),
      line2: _line2.text.trim().isEmpty ? null : _line2.text.trim(),
      city: _city.text.trim(),
      state: _state.text.trim(),
      pincode: _pincode.text.trim(),
      isDefault: addresses.isEmpty,
    );

    if (_saveToProfile && !auth.isAnonymous) {
      try {
        await ref.read(firestoreProvider).updateUserProfile(auth.uid, {
          'addresses': [...addresses.map((a) => a.toMap()), shipping.toMap()],
        });
      } catch (_) {}
    }

    return shipping;
  }

  Future<void> _placeOrder() async {
    final auth = ref.read(authStateProvider).valueOrNull;
    if (auth == null) return;

    final shipping = await _resolveShippingAddress();
    if (shipping == null) return;

    final cart = ref.read(cartProvider);
    final settings = ref.read(settingsProvider).valueOrNull ?? const {};

    final subtotal = cart.subtotal;
    final discount = cart.discount;
    final shippingFee = (subtotal - discount) >= 999 ? 0.0 : 99.0;
    final taxPercent = (settings['taxPercent'] as num?)?.toDouble() ?? 0;
    final taxable = (subtotal - discount + shippingFee).clamp(0, double.infinity).toDouble();
    final tax = (taxable * taxPercent / 100).round().toDouble();
    final total = taxable + tax;

    // --- Cash on Delivery ---
    if (_paymentMethod == _PaymentMethod.cod) {
      setState(() => _placing = true);
      try {
        await _createFirestoreOrder(
          shipping: shipping,
          paymentId: 'cod_${DateTime.now().millisecondsSinceEpoch}',
          paymentStatus: 'cod_pending',
        );
      } catch (e) {
        if (!mounted) return;
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text('Failed: $e')));
      } finally {
        if (mounted) setState(() => _placing = false);
      }
      return;
    }

    // --- Online payment ---
    final razorpayKey = (settings['razorpayKeyId'] as String?)?.isNotEmpty == true
        ? settings['razorpayKeyId'] as String
        : 'rzp_test_placeholder';

    // If no real key configured, fall back to demo flow
    if (!_hasRazorpayKey(settings)) {
      setState(() => _placing = true);
      try {
        await _createFirestoreOrder(
          shipping: shipping,
          paymentId: 'demo_${DateTime.now().millisecondsSinceEpoch}',
          paymentStatus: 'paid',
        );
      } catch (e) {
        if (!mounted) return;
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text('Failed: $e')));
      } finally {
        if (mounted) setState(() => _placing = false);
      }
      return;
    }

    // Open Razorpay checkout
    _pendingShipping = shipping;
    setState(() => _placing = true);

    final options = {
      'key': razorpayKey,
      'amount': (total * 100).round(), // paise
      'currency': 'INR',
      'name': settings['storeName'] ?? 'Drape',
      'description': 'Order payment',
      'prefill': {
        'contact': _phone.text.trim(),
        'email': _email.text.trim().isNotEmpty
            ? _email.text.trim()
            : (auth.email ?? ''),
        'name': _name.text.trim(),
      },
      'theme': {
        'color': '#8B1A2B',
      },
    };

    try {
      _razorpay.open(options);
    } catch (e) {
      if (mounted) {
        setState(() => _placing = false);
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Could not open payment gateway: $e')),
        );
      }
    }
  }

  void _onPaymentSuccess(PaymentSuccessResponse response) async {
    try {
      await _createFirestoreOrder(
        shipping: _pendingShipping!,
        paymentId: response.paymentId ?? 'rzp_${DateTime.now().millisecondsSinceEpoch}',
        paymentStatus: 'paid',
      );
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text('Order save failed: $e')));
    } finally {
      _pendingShipping = null;
      if (mounted) setState(() => _placing = false);
    }
  }

  void _onPaymentError(PaymentFailureResponse response) {
    _pendingShipping = null;
    if (mounted) {
      setState(() => _placing = false);
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          backgroundColor: kError,
          behavior: SnackBarBehavior.floating,
          margin: const EdgeInsets.all(16),
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(kRadiusMd)),
          content: Row(
            children: [
              const Icon(Icons.error_outline, color: Colors.white, size: 18),
              const SizedBox(width: 10),
              Expanded(
                child: Text(
                  response.message ?? 'Payment failed. Please try again.',
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                ),
              ),
            ],
          ),
        ),
      );
    }
  }

  void _onExternalWallet(ExternalWalletResponse response) {
    if (mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          backgroundColor: kSecondary,
          behavior: SnackBarBehavior.floating,
          margin: const EdgeInsets.all(16),
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(kRadiusMd)),
          content: Row(
            children: [
              const Icon(Icons.account_balance_wallet_outlined, color: Colors.white, size: 18),
              const SizedBox(width: 10),
              Text('Redirecting to ${response.walletName ?? "external wallet"}...'),
            ],
          ),
        ),
      );
    }
  }

  /// Creates the order in Firestore, clears the cart, shows success, and navigates.
  Future<void> _createFirestoreOrder({
    required Address shipping,
    required String paymentId,
    required String paymentStatus,
  }) async {
    final auth = ref.read(authStateProvider).valueOrNull;
    if (auth == null) return;
    final cart = ref.read(cartProvider);
    final settings = ref.read(settingsProvider).valueOrNull ?? const {};

    final subtotal = cart.subtotal;
    final discount = cart.discount;
    final shippingFee = (subtotal - discount) >= 999 ? 0.0 : 99.0;
    final taxPercent = (settings['taxPercent'] as num?)?.toDouble() ?? 0;
    final taxable = (subtotal - discount + shippingFee).clamp(0, double.infinity).toDouble();
    final tax = (taxable * taxPercent / 100).round().toDouble();
    final total = taxable + tax;

    final payload = {
      'userId': auth.uid,
      'items': cart.items.map((i) => i.toMap()).toList(),
      'subtotal': subtotal,
      'shipping': shippingFee,
      'discount': discount,
      'total': total,
      'status': 'placed',
      'paymentId': paymentId,
      'paymentStatus': paymentStatus,
      'shippingAddress': shipping.toMap(),
      if (cart.coupon != null) 'couponCode': cart.coupon!['code'],
      if (auth.isAnonymous) 'isGuest': true,
      if (auth.isAnonymous && _email.text.trim().isNotEmpty) 'guestEmail': _email.text.trim().toLowerCase(),
    };

    final fs = ref.read(firestoreProvider);
    final orderId = await fs.createOrder(payload);

    await decrementStockForOrder(items: cart.items, orderId: orderId, userId: auth.uid);
    await fs.deleteCart(auth.uid).catchError((_) {});
    ref.read(cartProvider.notifier).clear();

    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        backgroundColor: kSuccess,
        behavior: SnackBarBehavior.floating,
        margin: const EdgeInsets.all(16),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(kRadiusMd)),
        content: Row(
          children: [
            const Icon(Icons.check_circle_outline, color: Colors.white, size: 18),
            const SizedBox(width: 10),
            Text(paymentStatus == 'cod_pending'
                ? 'Order placed! Pay on delivery.'
                : 'Order placed successfully!'),
          ],
        ),
      ),
    );
    context.go('/orders');
  }
}

class _CheckoutSteps extends StatelessWidget {
  const _CheckoutSteps({required this.currentStep});
  final int currentStep;

  @override
  Widget build(BuildContext context) {
    const steps = ['Cart', 'Checkout', 'Confirm'];
    return Row(
      children: List.generate(steps.length * 2 - 1, (i) {
        if (i.isOdd) {
          final isPast = (i ~/ 2) < currentStep;
          return Expanded(
            child: Container(
              height: 2,
              margin: const EdgeInsets.symmetric(horizontal: 6),
              color: isPast ? kPrimary : kBorder,
            ),
          );
        }
        final idx = i ~/ 2;
        final isActive = idx == currentStep;
        final isPast = idx < currentStep;
        return Column(
          children: [
            Container(
              width: 28,
              height: 28,
              decoration: BoxDecoration(
                color: isActive || isPast ? kPrimary : Colors.white,
                shape: BoxShape.circle,
                border: Border.all(color: isActive || isPast ? kPrimary : kBorder),
              ),
              child: Center(
                child: isPast
                    ? const Icon(Icons.check, size: 14, color: Colors.white)
                    : Text(
                        '${idx + 1}',
                        style: TextStyle(
                          color: isActive ? Colors.white : kTextSecondary,
                          fontSize: 12,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
              ),
            ),
            const SizedBox(height: 4),
            Text(
              steps[idx],
              style: TextStyle(
                fontSize: 10,
                fontWeight: FontWeight.w600,
                color: isActive ? kPrimary : kTextSecondary,
              ),
            ),
          ],
        );
      }),
    );
  }
}

class _SectionCard extends StatelessWidget {
  const _SectionCard({
    required this.icon,
    required this.title,
    required this.subtitle,
    required this.child,
  });
  final IconData icon;
  final String title;
  final String subtitle;
  final Widget child;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(kRadiusMd),
        boxShadow: kShadowSoft,
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              Container(
                width: 32,
                height: 32,
                decoration: BoxDecoration(
                  color: kPrimarySoft,
                  borderRadius: BorderRadius.circular(kRadiusSm),
                ),
                child: Icon(icon, color: kPrimary, size: 16),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(title, style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 14)),
                    Text(subtitle, style: const TextStyle(fontSize: 11, color: kTextSecondary)),
                  ],
                ),
              ),
            ],
          ),
          const SizedBox(height: 14),
          child,
        ],
      ),
    );
  }
}

class _AddressTile extends StatelessWidget {
  const _AddressTile({
    required this.address,
    required this.selected,
    required this.onTap,
  });
  final Address address;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 8),
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(kRadiusSm),
        child: Container(
          padding: const EdgeInsets.all(12),
          decoration: BoxDecoration(
            color: selected ? kPrimarySoft.withValues(alpha: 0.4) : Colors.white,
            borderRadius: BorderRadius.circular(kRadiusSm),
            border: Border.all(
              color: selected ? kPrimary : kBorderSoft,
              width: selected ? 1.5 : 1,
            ),
          ),
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Container(
                width: 18,
                height: 18,
                margin: const EdgeInsets.only(top: 2),
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  border: Border.all(
                    color: selected ? kPrimary : kBorder,
                    width: 2,
                  ),
                ),
                child: selected
                    ? Center(
                        child: Container(
                          width: 8,
                          height: 8,
                          decoration: const BoxDecoration(
                            color: kPrimary,
                            shape: BoxShape.circle,
                          ),
                        ),
                      )
                    : null,
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Expanded(
                          child: Text(
                            address.name,
                            style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 13),
                          ),
                        ),
                        if (address.isDefault)
                          Container(
                            padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                            decoration: BoxDecoration(
                              color: kSecondary.withValues(alpha: 0.2),
                              borderRadius: BorderRadius.circular(kRadiusFull),
                            ),
                            child: const Text(
                              'DEFAULT',
                              style: TextStyle(fontSize: 9, color: kSecondary, fontWeight: FontWeight.w800),
                            ),
                          ),
                      ],
                    ),
                    const SizedBox(height: 4),
                    Text(
                      address.formatted,
                      style: const TextStyle(fontSize: 11, color: kTextSecondary, height: 1.4),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _PaymentOptionTile extends StatelessWidget {
  const _PaymentOptionTile({
    required this.icon,
    required this.title,
    required this.subtitle,
    required this.selected,
    required this.onTap,
  });
  final IconData icon;
  final String title;
  final String subtitle;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(kRadiusSm),
      child: Container(
        padding: const EdgeInsets.all(12),
        decoration: BoxDecoration(
          color: selected ? kPrimarySoft.withValues(alpha: 0.4) : Colors.white,
          borderRadius: BorderRadius.circular(kRadiusSm),
          border: Border.all(
            color: selected ? kPrimary : kBorderSoft,
            width: selected ? 1.5 : 1,
          ),
        ),
        child: Row(
          children: [
            Container(
              width: 18,
              height: 18,
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                border: Border.all(
                  color: selected ? kPrimary : kBorder,
                  width: 2,
                ),
              ),
              child: selected
                  ? Center(
                      child: Container(
                        width: 8,
                        height: 8,
                        decoration: const BoxDecoration(
                          color: kPrimary,
                          shape: BoxShape.circle,
                        ),
                      ),
                    )
                  : null,
            ),
            const SizedBox(width: 12),
            Container(
              width: 32,
              height: 32,
              decoration: BoxDecoration(
                color: selected ? kPrimary.withValues(alpha: 0.1) : kSurface,
                borderRadius: BorderRadius.circular(8),
              ),
              child: Icon(icon, size: 16, color: selected ? kPrimary : kTextSecondary),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    title,
                    style: TextStyle(
                      fontWeight: FontWeight.w700,
                      fontSize: 13,
                      color: selected ? kPrimary : kTextPrimary,
                    ),
                  ),
                  Text(
                    subtitle,
                    style: const TextStyle(fontSize: 11, color: kTextSecondary),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}
