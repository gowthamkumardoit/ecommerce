import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../app/theme.dart';
import '../../data/providers.dart';
import '../../shared/widgets/product_card.dart';

class ShopPage extends ConsumerStatefulWidget {
  const ShopPage({super.key, this.category, this.tag});
  final String? category;
  final String? tag;

  @override
  ConsumerState<ShopPage> createState() => _ShopPageState();
}

class _ShopPageState extends ConsumerState<ShopPage> {
  String _sort = 'featured';
  String? _selectedCategory;
  String? _selectedFabric;

  @override
  void initState() {
    super.initState();
    _selectedCategory = widget.category;
  }

  @override
  Widget build(BuildContext context) {
    final productsAsync = ref.watch(productsProvider);
    final categoriesAsync = ref.watch(categoriesProvider);

    return productsAsync.when(
      data: (all) {
        var list = [...all];
        if (_selectedCategory != null) {
          list = list.where((p) => p.category == _selectedCategory).toList();
        }
        if (widget.tag != null) {
          list = list.where((p) => p.tags.contains(widget.tag)).toList();
        }
        if (_selectedFabric != null) {
          list = list.where((p) => p.fabric == _selectedFabric).toList();
        }
        switch (_sort) {
          case 'price-asc':
            list.sort((a, b) => a.price.compareTo(b.price));
            break;
          case 'price-desc':
            list.sort((a, b) => b.price.compareTo(a.price));
            break;
          case 'newest':
            list.sort((a, b) => (b.views ?? 0).compareTo(a.views ?? 0));
            break;
          case 'bestseller':
            list.sort((a, b) => (b.bestseller ? 1 : 0) - (a.bestseller ? 1 : 0));
            break;
          default:
            list.sort((a, b) => (b.featured ? 1 : 0) - (a.featured ? 1 : 0));
        }

        final fabrics = all.map((p) => p.fabric).whereType<String>().toSet().toList();
        final categoryName = _selectedCategory != null
            ? (categoriesAsync.valueOrNull?.firstWhere(
                  (c) => c.slug == _selectedCategory,
                  orElse: () => categoriesAsync.value!.first,
                ).name ??
                'Shop')
            : null;
        final title = widget.tag == 'new'
            ? 'New Arrivals'
            : widget.tag == 'bestseller'
                ? 'Bestsellers'
                : categoryName ?? 'Shop';

        final activeFilterCount = (_selectedCategory != null ? 1 : 0) +
            (_selectedFabric != null ? 1 : 0);

        return CustomScrollView(
          slivers: [
            SliverToBoxAdapter(
              child: Padding(
                padding: const EdgeInsets.fromLTRB(16, 12, 16, 8),
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.end,
                  children: [
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            title,
                            style: Theme.of(context).textTheme.headlineSmall,
                          ),
                          const SizedBox(height: 2),
                          Text(
                            '${list.length} ${list.length == 1 ? "piece" : "pieces"}',
                            style: const TextStyle(color: kTextSecondary, fontSize: 12),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
            ),
            // Filter chips strip
            SliverToBoxAdapter(
              child: SizedBox(
                height: 44,
                child: ListView(
                  scrollDirection: Axis.horizontal,
                  padding: const EdgeInsets.symmetric(horizontal: 16),
                  children: [
                    _FilterPill(
                      icon: Icons.tune_rounded,
                      label: activeFilterCount > 0
                          ? 'Filters · $activeFilterCount'
                          : 'Filters',
                      active: activeFilterCount > 0,
                      onTap: () => _openFilterSheet(
                        context,
                        categories: categoriesAsync.valueOrNull?.map((c) => c.slug).toList() ?? [],
                        fabrics: fabrics,
                      ),
                    ),
                    const SizedBox(width: 8),
                    _FilterPill(
                      icon: Icons.swap_vert_rounded,
                      label: 'Sort: ${_sortLabel(_sort)}',
                      onTap: _openSortSheet,
                    ),
                    const SizedBox(width: 8),
                    if (_selectedCategory != null)
                      _ActiveFilterChip(
                        label: _selectedCategory!.replaceAll('-', ' '),
                        onRemove: () => setState(() => _selectedCategory = null),
                      ),
                    if (_selectedFabric != null) ...[
                      const SizedBox(width: 8),
                      _ActiveFilterChip(
                        label: _selectedFabric!,
                        onRemove: () => setState(() => _selectedFabric = null),
                      ),
                    ],
                  ],
                ),
              ),
            ),
            const SliverToBoxAdapter(child: SizedBox(height: 8)),
            if (list.isEmpty)
              SliverFillRemaining(
                hasScrollBody: false,
                child: Center(
                  child: Padding(
                    padding: const EdgeInsets.all(32),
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
                        const Text('No matches found',
                            style: TextStyle(fontWeight: FontWeight.w700, fontSize: 16)),
                        const SizedBox(height: 4),
                        const Text(
                          'Try adjusting your filters',
                          style: TextStyle(color: kTextSecondary, fontSize: 13),
                        ),
                        const SizedBox(height: 16),
                        OutlinedButton(
                          onPressed: () => setState(() {
                            _selectedCategory = null;
                            _selectedFabric = null;
                          }),
                          child: const Text('Clear filters'),
                        ),
                      ],
                    ),
                  ),
                ),
              )
            else
              SliverPadding(
                padding: const EdgeInsets.fromLTRB(16, 8, 16, 120),
                sliver: SliverGrid(
                  gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
                    crossAxisCount: 2,
                    childAspectRatio: 0.53,
                    crossAxisSpacing: 12,
                    mainAxisSpacing: 16,
                  ),
                  delegate: SliverChildBuilderDelegate(
                    (_, i) => ProductCard(product: list[i]),
                    childCount: list.length,
                  ),
                ),
              ),
          ],
        );
      },
      loading: () => Padding(
        padding: const EdgeInsets.all(16),
        child: GridView.count(
          crossAxisCount: 2,
          childAspectRatio: 0.53,
          crossAxisSpacing: 12,
          mainAxisSpacing: 16,
          children: List.generate(6, (_) => const ProductCardSkeleton()),
        ),
      ),
      error: (e, _) => Center(child: Text('Failed: $e')),
    );
  }

  String _sortLabel(String s) => switch (s) {
        'price-asc' => 'Price ↑',
        'price-desc' => 'Price ↓',
        'newest' => 'Newest',
        'bestseller' => 'Popular',
        _ => 'Featured',
      };

  Future<void> _openSortSheet() async {
    final s = await showModalBottomSheet<String>(
      context: context,
      backgroundColor: Colors.white,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(kRadiusLg)),
      ),
      builder: (_) => SafeArea(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const SizedBox(height: 8),
            Container(
              width: 40,
              height: 4,
              decoration: BoxDecoration(
                color: kBorder,
                borderRadius: BorderRadius.circular(2),
              ),
            ),
            const SizedBox(height: 12),
            const Padding(
              padding: EdgeInsets.symmetric(horizontal: 24, vertical: 8),
              child: Row(
                children: [
                  Icon(Icons.swap_vert_rounded, size: 20, color: kPrimary),
                  SizedBox(width: 10),
                  Text('Sort by',
                      style: TextStyle(fontWeight: FontWeight.w700, fontSize: 16)),
                ],
              ),
            ),
            const Divider(height: 1, color: kBorderSoft),
            for (final o in const [
              ('featured', 'Featured', Icons.star_outline_rounded),
              ('newest', 'Newest first', Icons.fiber_new_outlined),
              ('bestseller', 'Bestsellers', Icons.trending_up_rounded),
              ('price-asc', 'Price: Low to High', Icons.arrow_upward_rounded),
              ('price-desc', 'Price: High to Low', Icons.arrow_downward_rounded),
            ])
              ListTile(
                leading: Icon(o.$3, color: _sort == o.$1 ? kPrimary : kTextSecondary, size: 20),
                title: Text(
                  o.$2,
                  style: TextStyle(
                    fontWeight: _sort == o.$1 ? FontWeight.w700 : FontWeight.w500,
                    color: _sort == o.$1 ? kPrimary : kTextPrimary,
                  ),
                ),
                trailing: _sort == o.$1
                    ? const Icon(Icons.check_rounded, color: kPrimary, size: 20)
                    : null,
                onTap: () => Navigator.pop(context, o.$1),
              ),
            const SizedBox(height: 8),
          ],
        ),
      ),
    );
    if (s != null) setState(() => _sort = s);
  }

  Future<void> _openFilterSheet(
    BuildContext context, {
    required List<String> categories,
    required List<String> fabrics,
  }) async {
    String? tempCat = _selectedCategory;
    String? tempFab = _selectedFabric;

    final result = await showModalBottomSheet<Map<String, String?>>(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.white,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(kRadiusLg)),
      ),
      builder: (sheetCtx) => StatefulBuilder(
        builder: (_, setSheetState) => DraggableScrollableSheet(
          initialChildSize: 0.7,
          minChildSize: 0.5,
          maxChildSize: 0.92,
          expand: false,
          builder: (_, scrollCtl) => Padding(
            padding: const EdgeInsets.symmetric(horizontal: 20),
            child: Column(
              children: [
                const SizedBox(height: 8),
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
                const SizedBox(height: 12),
                Row(
                  children: [
                    const Icon(Icons.tune_rounded, color: kPrimary, size: 20),
                    const SizedBox(width: 10),
                    const Text('Filters',
                        style: TextStyle(fontWeight: FontWeight.w700, fontSize: 16)),
                    const Spacer(),
                    TextButton(
                      onPressed: () => setSheetState(() {
                        tempCat = null;
                        tempFab = null;
                      }),
                      child: const Text('Reset', style: TextStyle(color: kPrimary)),
                    ),
                  ],
                ),
                const Divider(color: kBorderSoft),
                Expanded(
                  child: ListView(
                    controller: scrollCtl,
                    children: [
                      const SizedBox(height: 8),
                      const Text('Category',
                          style: TextStyle(fontWeight: FontWeight.w700, fontSize: 13)),
                      const SizedBox(height: 10),
                      Wrap(
                        spacing: 8,
                        runSpacing: 8,
                        children: [
                          for (final c in categories)
                            _SelectablePill(
                              label: c.replaceAll('-', ' '),
                              selected: tempCat == c,
                              onTap: () => setSheetState(
                                () => tempCat = tempCat == c ? null : c,
                              ),
                            ),
                        ],
                      ),
                      const SizedBox(height: 24),
                      const Text('Fabric',
                          style: TextStyle(fontWeight: FontWeight.w700, fontSize: 13)),
                      const SizedBox(height: 10),
                      Wrap(
                        spacing: 8,
                        runSpacing: 8,
                        children: [
                          for (final f in fabrics)
                            _SelectablePill(
                              label: f,
                              selected: tempFab == f,
                              onTap: () => setSheetState(
                                () => tempFab = tempFab == f ? null : f,
                              ),
                            ),
                        ],
                      ),
                    ],
                  ),
                ),
                SafeArea(
                  top: false,
                  child: Padding(
                    padding: const EdgeInsets.symmetric(vertical: 12),
                    child: SizedBox(
                      width: double.infinity,
                      child: ElevatedButton(
                        onPressed: () => Navigator.pop(
                          sheetCtx,
                          {'cat': tempCat, 'fab': tempFab},
                        ),
                        child: const Text('Apply Filters'),
                      ),
                    ),
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
    if (result != null && mounted) {
      setState(() {
        _selectedCategory = result['cat'];
        _selectedFabric = result['fab'];
      });
    }
  }
}

class _FilterPill extends StatelessWidget {
  const _FilterPill({
    required this.icon,
    required this.label,
    required this.onTap,
    this.active = false,
  });
  final IconData icon;
  final String label;
  final VoidCallback onTap;
  final bool active;

  @override
  Widget build(BuildContext context) {
    return Material(
      color: active ? kPrimary : Colors.white,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(kRadiusFull),
        side: BorderSide(color: active ? kPrimary : kBorder),
      ),
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(kRadiusFull),
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 9),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              Icon(icon, size: 14, color: active ? Colors.white : kTextPrimary),
              const SizedBox(width: 6),
              Text(
                label,
                style: TextStyle(
                  fontSize: 12,
                  fontWeight: FontWeight.w600,
                  color: active ? Colors.white : kTextPrimary,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _ActiveFilterChip extends StatelessWidget {
  const _ActiveFilterChip({required this.label, required this.onRemove});
  final String label;
  final VoidCallback onRemove;

  @override
  Widget build(BuildContext context) {
    return Material(
      color: kPrimarySoft,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(kRadiusFull),
      ),
      child: InkWell(
        onTap: onRemove,
        borderRadius: BorderRadius.circular(kRadiusFull),
        child: Padding(
          padding: const EdgeInsets.fromLTRB(12, 8, 8, 8),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              Text(
                label,
                style: const TextStyle(
                  fontSize: 12,
                  fontWeight: FontWeight.w600,
                  color: kPrimary,
                ),
              ),
              const SizedBox(width: 4),
              const Icon(Icons.close, size: 14, color: kPrimary),
            ],
          ),
        ),
      ),
    );
  }
}

class _SelectablePill extends StatelessWidget {
  const _SelectablePill({
    required this.label,
    required this.selected,
    required this.onTap,
  });
  final String label;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Material(
      color: selected ? kPrimary : Colors.white,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(kRadiusFull),
        side: BorderSide(color: selected ? kPrimary : kBorder),
      ),
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(kRadiusFull),
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
          child: Text(
            label,
            style: TextStyle(
              fontSize: 12,
              fontWeight: FontWeight.w600,
              color: selected ? Colors.white : kTextPrimary,
            ),
          ),
        ),
      ),
    );
  }
}
