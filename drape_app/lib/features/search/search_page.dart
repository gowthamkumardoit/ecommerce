import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../app/theme.dart';
import '../../data/models/product.dart';
import '../../data/providers.dart';
import '../../shared/widgets/product_card.dart';

class SearchPage extends ConsumerStatefulWidget {
  const SearchPage({super.key});

  @override
  ConsumerState<SearchPage> createState() => _SearchPageState();
}

class _SearchPageState extends ConsumerState<SearchPage> {
  final _controller = TextEditingController();
  final _focusNode = FocusNode();
  String _query = '';
  Timer? _debounce;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) _focusNode.requestFocus();
    });
  }

  @override
  void dispose() {
    _debounce?.cancel();
    _controller.dispose();
    _focusNode.dispose();
    super.dispose();
  }

  void _onChanged(String v) {
    _debounce?.cancel();
    _debounce = Timer(const Duration(milliseconds: 200), () {
      setState(() => _query = v.trim().toLowerCase());
    });
  }

  void _runQuery(String q) {
    _controller.text = q;
    _controller.selection = TextSelection.collapsed(offset: q.length);
    setState(() => _query = q.toLowerCase());
  }

  @override
  Widget build(BuildContext context) {
    final productsAsync = ref.watch(productsProvider);
    final q = _query;

    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 8, 16, 0),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // Modern search bar
          Container(
            decoration: BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.circular(kRadiusFull),
              boxShadow: kShadowSoft,
            ),
            child: TextField(
              controller: _controller,
              focusNode: _focusNode,
              onChanged: _onChanged,
              textInputAction: TextInputAction.search,
              style: const TextStyle(fontSize: 14),
              decoration: InputDecoration(
                hintText: 'Search sarees, fabrics, occasions…',
                hintStyle: const TextStyle(color: kTextSecondary, fontSize: 13),
                prefixIcon: const Icon(Icons.search_rounded, color: kPrimary, size: 20),
                suffixIcon: _controller.text.isEmpty
                    ? null
                    : IconButton(
                        icon: const Icon(Icons.close_rounded, size: 18, color: kTextSecondary),
                        onPressed: () {
                          _controller.clear();
                          setState(() => _query = '');
                        },
                      ),
                border: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(kRadiusFull),
                  borderSide: BorderSide.none,
                ),
                enabledBorder: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(kRadiusFull),
                  borderSide: BorderSide.none,
                ),
                focusedBorder: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(kRadiusFull),
                  borderSide: BorderSide.none,
                ),
                filled: true,
                fillColor: Colors.transparent,
                contentPadding: const EdgeInsets.symmetric(horizontal: 12, vertical: 14),
              ),
            ),
          ),
          const SizedBox(height: 16),
          Expanded(
            child: productsAsync.when(
              data: (all) {
                if (q.isEmpty) {
                  return _SuggestionsView(onTap: _runQuery);
                }
                final results = all
                    .where((p) =>
                        p.name.toLowerCase().contains(q) ||
                        (p.fabric?.toLowerCase().contains(q) ?? false) ||
                        p.category.toLowerCase().contains(q) ||
                        p.color.any((c) => c.toLowerCase().contains(q)) ||
                        p.tags.any((t) => t.toLowerCase().contains(q)))
                    .toList();
                if (results.isEmpty) {
                  return Center(
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Container(
                          width: 80,
                          height: 80,
                          decoration: const BoxDecoration(
                            color: kPrimarySoft,
                            shape: BoxShape.circle,
                          ),
                          child: const Icon(Icons.search_off_rounded, size: 36, color: kPrimary),
                        ),
                        const SizedBox(height: 16),
                        Text(
                          'No results for "$q"',
                          style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 15),
                        ),
                        const SizedBox(height: 4),
                        const Text(
                          'Try a different keyword or browse popular',
                          style: TextStyle(color: kTextSecondary, fontSize: 12),
                        ),
                      ],
                    ),
                  );
                }
                return Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Padding(
                      padding: const EdgeInsets.only(bottom: 10),
                      child: Text(
                        '${results.length} ${results.length == 1 ? "result" : "results"}',
                        style: const TextStyle(color: kTextSecondary, fontSize: 12),
                      ),
                    ),
                    Expanded(child: _grid(results)),
                  ],
                );
              },
              loading: () => GridView.count(
                crossAxisCount: 2,
                childAspectRatio: 0.53,
                crossAxisSpacing: 12,
                mainAxisSpacing: 16,
                children: List.generate(4, (_) => const ProductCardSkeleton()),
              ),
              error: (e, _) => Center(child: Text('Failed: $e')),
            ),
          ),
        ],
      ),
    );
  }

  Widget _grid(List<Product> items) => GridView.builder(
        padding: const EdgeInsets.only(bottom: 120),
        itemCount: items.length,
        gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
          crossAxisCount: 2,
          childAspectRatio: 0.53,
          crossAxisSpacing: 12,
          mainAxisSpacing: 16,
        ),
        itemBuilder: (_, i) => ProductCard(product: items[i]),
      );
}

class _SuggestionsView extends StatelessWidget {
  const _SuggestionsView({required this.onTap});
  final ValueChanged<String> onTap;

  @override
  Widget build(BuildContext context) {
    const trending = ['Banarasi Silk', 'Kanchipuram', 'Wedding', 'Cotton', 'Festive'];
    const browseChips = [
      ('Silk', Icons.auto_awesome_rounded),
      ('Bridal', Icons.favorite_rounded),
      ('Casual', Icons.weekend_rounded),
      ('Festive', Icons.celebration_rounded),
      ('Office', Icons.work_outline_rounded),
      ('Designer', Icons.brush_outlined),
    ];

    return ListView(
      padding: const EdgeInsets.only(bottom: 120),
      children: [
        const _Heading(label: 'Trending now', icon: Icons.trending_up_rounded),
        const SizedBox(height: 10),
        Wrap(
          spacing: 8,
          runSpacing: 8,
          children: [
            for (final t in trending)
              _Chip(
                label: t,
                onTap: () => onTap(t),
                primary: true,
              ),
          ],
        ),
        const SizedBox(height: 24),
        const _Heading(label: 'Browse by occasion', icon: Icons.style_outlined),
        const SizedBox(height: 12),
        GridView.count(
          crossAxisCount: 3,
          shrinkWrap: true,
          physics: const NeverScrollableScrollPhysics(),
          mainAxisSpacing: 10,
          crossAxisSpacing: 10,
          childAspectRatio: 1.5,
          children: [
            for (final c in browseChips)
              InkWell(
                onTap: () => onTap(c.$1),
                borderRadius: BorderRadius.circular(kRadiusMd),
                child: Container(
                  decoration: BoxDecoration(
                    color: Colors.white,
                    borderRadius: BorderRadius.circular(kRadiusMd),
                    border: Border.all(color: kBorderSoft),
                  ),
                  child: Column(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      Icon(c.$2, color: kPrimary, size: 22),
                      const SizedBox(height: 6),
                      Text(
                        c.$1,
                        style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 12),
                      ),
                    ],
                  ),
                ),
              ),
          ],
        ),
      ],
    );
  }
}

class _Heading extends StatelessWidget {
  const _Heading({required this.label, required this.icon});
  final String label;
  final IconData icon;

  @override
  Widget build(BuildContext context) {
    return Row(
      children: [
        Icon(icon, size: 16, color: kSecondary),
        const SizedBox(width: 6),
        Text(
          label.toUpperCase(),
          style: const TextStyle(
            color: kTextSecondary,
            fontSize: 11,
            letterSpacing: 1.5,
            fontWeight: FontWeight.w700,
          ),
        ),
      ],
    );
  }
}

class _Chip extends StatelessWidget {
  const _Chip({required this.label, required this.onTap, this.primary = false});
  final String label;
  final VoidCallback onTap;
  final bool primary;

  @override
  Widget build(BuildContext context) {
    return Material(
      color: primary ? kPrimarySoft : Colors.white,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(kRadiusFull),
        side: BorderSide(color: primary ? Colors.transparent : kBorder),
      ),
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(kRadiusFull),
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
          child: Text(
            label,
            style: TextStyle(
              fontSize: 12,
              fontWeight: FontWeight.w600,
              color: primary ? kPrimary : kTextPrimary,
            ),
          ),
        ),
      ),
    );
  }
}
