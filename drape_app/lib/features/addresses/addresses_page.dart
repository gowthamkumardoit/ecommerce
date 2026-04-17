import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../app/theme.dart';
import '../../data/models/order.dart';
import '../../data/providers.dart';

class AddressesPage extends ConsumerWidget {
  const AddressesPage({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final auth = ref.watch(authStateProvider).valueOrNull;
    if (auth == null || auth.isAnonymous) {
      return Scaffold(
        appBar: AppBar(
          title: const Text('Addresses'),
          backgroundColor: Colors.white,
          foregroundColor: kTextPrimary,
          elevation: 0,
        ),
        body: Center(
          child: Padding(
            padding: const EdgeInsets.all(32),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                const Icon(Icons.lock_outline_rounded, size: 44, color: kPrimary),
                const SizedBox(height: 16),
                const Text(
                  'Sign in to manage your addresses',
                  style: TextStyle(fontWeight: FontWeight.w600),
                ),
                const SizedBox(height: 16),
                ElevatedButton(
                  onPressed: () => context.push('/auth'),
                  child: const Text('Sign In'),
                ),
              ],
            ),
          ),
        ),
      );
    }

    final profile = ref.watch(userProfileStreamProvider).valueOrNull;
    final addresses = profile?.addresses ?? [];

    return Scaffold(
      backgroundColor: kBg,
      appBar: AppBar(
        title: const Text('Saved Addresses'),
        backgroundColor: Colors.white,
        foregroundColor: kTextPrimary,
        elevation: 0,
        scrolledUnderElevation: 0,
        titleTextStyle: const TextStyle(
          color: kTextPrimary,
          fontSize: 17,
          fontWeight: FontWeight.w700,
        ),
      ),
      body: addresses.isEmpty
          ? _EmptyState(onAdd: () => _openEditor(context, ref, null, const []))
          : ListView.separated(
              padding: const EdgeInsets.fromLTRB(16, 16, 16, 120),
              itemCount: addresses.length,
              separatorBuilder: (_, __) => const SizedBox(height: 12),
              itemBuilder: (_, i) {
                final a = addresses[i];
                return _AddressCard(
                  address: a,
                  onEdit: () => _openEditor(context, ref, a, addresses),
                  onDelete: () => _deleteAddress(context, ref, a, addresses),
                  onMakeDefault: a.isDefault
                      ? null
                      : () => _makeDefault(context, ref, a, addresses),
                );
              },
            ),
      floatingActionButton: addresses.isEmpty
          ? null
          : FloatingActionButton.extended(
              onPressed: () => _openEditor(context, ref, null, addresses),
              backgroundColor: kPrimary,
              foregroundColor: Colors.white,
              icon: const Icon(Icons.add, size: 18),
              label: const Text('Add address'),
            ),
    );
  }

  Future<void> _openEditor(
    BuildContext context,
    WidgetRef ref,
    Address? existing,
    List<Address> all,
  ) async {
    final auth = ref.read(authStateProvider).valueOrNull;
    if (auth == null) return;

    final saved = await showModalBottomSheet<Address>(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.white,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(kRadiusLg)),
      ),
      builder: (_) => _AddressEditor(
        initial: existing,
        isFirst: all.isEmpty,
      ),
    );
    if (saved == null) return;

    final list = [...all];
    final idx = list.indexWhere((a) => a.id == saved.id);
    if (idx >= 0) {
      list[idx] = saved;
    } else {
      list.add(saved);
    }
    // Enforce single default
    if (saved.isDefault) {
      for (var i = 0; i < list.length; i++) {
        if (list[i].id != saved.id && list[i].isDefault) {
          list[i] = Address(
            id: list[i].id,
            name: list[i].name,
            phone: list[i].phone,
            line1: list[i].line1,
            line2: list[i].line2,
            city: list[i].city,
            state: list[i].state,
            pincode: list[i].pincode,
            isDefault: false,
          );
        }
      }
    }
    await ref.read(firestoreProvider).updateUserProfile(auth.uid, {
      'addresses': list.map((a) => a.toMap()).toList(),
    });
  }

  Future<void> _deleteAddress(
    BuildContext context,
    WidgetRef ref,
    Address target,
    List<Address> all,
  ) async {
    final auth = ref.read(authStateProvider).valueOrNull;
    if (auth == null) return;

    final confirmed = await showDialog<bool>(
      context: context,
      builder: (_) => AlertDialog(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(kRadiusMd)),
        title: const Text('Delete address?'),
        content: Text(target.formatted, style: const TextStyle(fontSize: 13)),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context, false),
            child: const Text('Cancel'),
          ),
          ElevatedButton(
            onPressed: () => Navigator.pop(context, true),
            style: ElevatedButton.styleFrom(backgroundColor: kError),
            child: const Text('Delete'),
          ),
        ],
      ),
    );
    if (confirmed != true) return;

    final list = all.where((a) => a.id != target.id).toList();
    if (target.isDefault && list.isNotEmpty) {
      list[0] = Address(
        id: list[0].id,
        name: list[0].name,
        phone: list[0].phone,
        line1: list[0].line1,
        line2: list[0].line2,
        city: list[0].city,
        state: list[0].state,
        pincode: list[0].pincode,
        isDefault: true,
      );
    }
    await ref.read(firestoreProvider).updateUserProfile(auth.uid, {
      'addresses': list.map((a) => a.toMap()).toList(),
    });
  }

  Future<void> _makeDefault(
    BuildContext context,
    WidgetRef ref,
    Address target,
    List<Address> all,
  ) async {
    final auth = ref.read(authStateProvider).valueOrNull;
    if (auth == null) return;
    final list = all.map((a) {
      return Address(
        id: a.id,
        name: a.name,
        phone: a.phone,
        line1: a.line1,
        line2: a.line2,
        city: a.city,
        state: a.state,
        pincode: a.pincode,
        isDefault: a.id == target.id,
      );
    }).toList();
    await ref.read(firestoreProvider).updateUserProfile(auth.uid, {
      'addresses': list.map((a) => a.toMap()).toList(),
    });
  }
}

class _AddressCard extends StatelessWidget {
  const _AddressCard({
    required this.address,
    required this.onEdit,
    required this.onDelete,
    required this.onMakeDefault,
  });
  final Address address;
  final VoidCallback onEdit;
  final VoidCallback onDelete;
  final VoidCallback? onMakeDefault;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(kRadiusMd),
        boxShadow: kShadowSoft,
        border: address.isDefault
            ? Border.all(color: kPrimary.withValues(alpha: 0.4), width: 1.2)
            : null,
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Container(
                width: 36,
                height: 36,
                decoration: BoxDecoration(
                  color: kPrimarySoft,
                  borderRadius: BorderRadius.circular(kRadiusSm),
                ),
                child: const Icon(Icons.home_outlined, color: kPrimary, size: 18),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Flexible(
                          child: Text(
                            address.name,
                            overflow: TextOverflow.ellipsis,
                            style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 14),
                          ),
                        ),
                        if (address.isDefault) ...[
                          const SizedBox(width: 8),
                          Container(
                            padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
                            decoration: BoxDecoration(
                              color: kSecondary.withValues(alpha: 0.2),
                              borderRadius: BorderRadius.circular(kRadiusFull),
                            ),
                            child: const Text(
                              'DEFAULT',
                              style: TextStyle(
                                fontSize: 9,
                                color: kSecondary,
                                fontWeight: FontWeight.w800,
                                letterSpacing: 0.5,
                              ),
                            ),
                          ),
                        ],
                      ],
                    ),
                    const SizedBox(height: 2),
                    Text(
                      address.phone,
                      style: const TextStyle(fontSize: 12, color: kTextSecondary),
                    ),
                  ],
                ),
              ),
            ],
          ),
          const SizedBox(height: 12),
          Text(
            address.formatted,
            style: const TextStyle(fontSize: 13, color: kTextPrimary, height: 1.5),
          ),
          const SizedBox(height: 12),
          const Divider(height: 1, color: kBorderSoft),
          const SizedBox(height: 4),
          Row(
            children: [
              if (onMakeDefault != null)
                TextButton.icon(
                  onPressed: onMakeDefault,
                  icon: const Icon(Icons.check_circle_outline, size: 14),
                  label: const Text('Set default'),
                  style: TextButton.styleFrom(
                    foregroundColor: kPrimary,
                    padding: const EdgeInsets.symmetric(horizontal: 8),
                    minimumSize: const Size(0, 32),
                    tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                  ),
                ),
              const Spacer(),
              TextButton.icon(
                onPressed: onEdit,
                icon: const Icon(Icons.edit_outlined, size: 14),
                label: const Text('Edit'),
                style: TextButton.styleFrom(
                  foregroundColor: kTextPrimary,
                  padding: const EdgeInsets.symmetric(horizontal: 8),
                  minimumSize: const Size(0, 32),
                  tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                ),
              ),
              TextButton.icon(
                onPressed: onDelete,
                icon: const Icon(Icons.delete_outline, size: 14),
                label: const Text('Delete'),
                style: TextButton.styleFrom(
                  foregroundColor: kError,
                  padding: const EdgeInsets.symmetric(horizontal: 8),
                  minimumSize: const Size(0, 32),
                  tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

class _EmptyState extends StatelessWidget {
  const _EmptyState({required this.onAdd});
  final VoidCallback onAdd;

  @override
  Widget build(BuildContext context) {
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(32),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Container(
              width: 96,
              height: 96,
              decoration: const BoxDecoration(
                color: kPrimarySoft,
                shape: BoxShape.circle,
              ),
              child: const Icon(Icons.location_on_outlined, size: 44, color: kPrimary),
            ),
            const SizedBox(height: 20),
            Text(
              'No saved addresses',
              style: Theme.of(context).textTheme.headlineSmall,
            ),
            const SizedBox(height: 8),
            const Text(
              'Add an address to speed up checkout.',
              textAlign: TextAlign.center,
              style: TextStyle(color: kTextSecondary),
            ),
            const SizedBox(height: 20),
            SizedBox(
              width: 220,
              child: ElevatedButton.icon(
                icon: const Icon(Icons.add, size: 18),
                label: const Text('Add your first address'),
                onPressed: onAdd,
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _AddressEditor extends StatefulWidget {
  const _AddressEditor({required this.initial, required this.isFirst});
  final Address? initial;
  final bool isFirst;

  @override
  State<_AddressEditor> createState() => _AddressEditorState();
}

class _AddressEditorState extends State<_AddressEditor> {
  final _formKey = GlobalKey<FormState>();
  late final TextEditingController _name;
  late final TextEditingController _phone;
  late final TextEditingController _line1;
  late final TextEditingController _line2;
  late final TextEditingController _city;
  late final TextEditingController _state;
  late final TextEditingController _pincode;
  late bool _isDefault;

  @override
  void initState() {
    super.initState();
    final a = widget.initial;
    _name = TextEditingController(text: a?.name ?? '');
    _phone = TextEditingController(text: a?.phone ?? '');
    _line1 = TextEditingController(text: a?.line1 ?? '');
    _line2 = TextEditingController(text: a?.line2 ?? '');
    _city = TextEditingController(text: a?.city ?? '');
    _state = TextEditingController(text: a?.state ?? 'Tamil Nadu');
    _pincode = TextEditingController(text: a?.pincode ?? '');
    _isDefault = a?.isDefault ?? widget.isFirst;
  }

  @override
  void dispose() {
    for (final c in [_name, _phone, _line1, _line2, _city, _state, _pincode]) {
      c.dispose();
    }
    super.dispose();
  }

  void _save() {
    if (_formKey.currentState?.validate() != true) return;
    if (_pincode.text.length != 6) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Enter a 6-digit PIN code')),
      );
      return;
    }
    final result = Address(
      id: widget.initial?.id ?? 'addr-${DateTime.now().millisecondsSinceEpoch}',
      name: _name.text.trim(),
      phone: _phone.text.trim(),
      line1: _line1.text.trim(),
      line2: _line2.text.trim().isEmpty ? null : _line2.text.trim(),
      city: _city.text.trim(),
      state: _state.text.trim(),
      pincode: _pincode.text.trim(),
      isDefault: _isDefault,
    );
    Navigator.pop(context, result);
  }

  @override
  Widget build(BuildContext context) {
    final viewInsets = MediaQuery.of(context).viewInsets;
    return Padding(
      padding: EdgeInsets.only(bottom: viewInsets.bottom),
      child: DraggableScrollableSheet(
        initialChildSize: 0.88,
        minChildSize: 0.5,
        maxChildSize: 0.95,
        expand: false,
        builder: (_, scrollCtl) => Form(
          key: _formKey,
          child: ListView(
            controller: scrollCtl,
            padding: const EdgeInsets.fromLTRB(20, 12, 20, 24),
            children: [
              Center(
                child: Container(
                  width: 40,
                  height: 4,
                  decoration: BoxDecoration(
                    color: kBorder,
                    borderRadius: BorderRadius.circular(2),
                  ),
                ),
              ),
              const SizedBox(height: 16),
              Row(
                children: [
                  Container(
                    width: 36,
                    height: 36,
                    decoration: BoxDecoration(
                      color: kPrimarySoft,
                      borderRadius: BorderRadius.circular(kRadiusSm),
                    ),
                    child: const Icon(Icons.home_outlined, color: kPrimary, size: 18),
                  ),
                  const SizedBox(width: 12),
                  Text(
                    widget.initial == null ? 'Add address' : 'Edit address',
                    style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 17),
                  ),
                ],
              ),
              const SizedBox(height: 20),
              _field(_name, 'Full name', icon: Icons.person_outline, required: true),
              _field(_phone, 'Phone', icon: Icons.phone_outlined, required: true, keyboard: TextInputType.phone),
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
              const SizedBox(height: 4),
              SwitchListTile(
                value: _isDefault,
                onChanged: widget.isFirst ? null : (v) => setState(() => _isDefault = v),
                activeColor: kPrimary,
                contentPadding: EdgeInsets.zero,
                title: const Text('Set as default address', style: TextStyle(fontSize: 14)),
                subtitle: Text(
                  widget.isFirst
                      ? 'Your first address is set as default'
                      : 'Used automatically at checkout',
                  style: const TextStyle(fontSize: 11),
                ),
              ),
              const SizedBox(height: 16),
              ElevatedButton(
                onPressed: _save,
                child: Text(widget.initial == null ? 'Save address' : 'Update address'),
              ),
            ],
          ),
        ),
      ),
    );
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
}
