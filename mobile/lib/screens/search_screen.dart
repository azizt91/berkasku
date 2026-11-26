import 'package:flutter/material.dart';

import '../models/types.dart';
import '../services/store.dart';
import '../widgets/doc_card.dart';
import '../widgets/sticky_header.dart';

class SearchScreen extends StatefulWidget {
  final BerkasStore store;
  final String initialCategory;
  final String initialOwner;
  final ValueChanged<BerkasDocument> onOpenDoc;

  const SearchScreen({
    super.key,
    required this.store,
    this.initialCategory = 'Semua',
    this.initialOwner = 'Semua',
    required this.onOpenDoc,
  });

  @override
  State<SearchScreen> createState() => _SearchScreenState();
}

class _SearchScreenState extends State<SearchScreen> {
  final _queryCtrl = TextEditingController();
  late String _category;
  late String _owner;

  @override
  void initState() {
    super.initState();
    _category = widget.initialCategory;
    _owner = widget.initialOwner;
  }

  @override
  void didUpdateWidget(covariant SearchScreen oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.initialCategory != oldWidget.initialCategory) {
      _category = widget.initialCategory;
    }
    if (widget.initialOwner != oldWidget.initialOwner) {
      _owner = widget.initialOwner;
    }
  }

  @override
  void dispose() {
    _queryCtrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final q = _queryCtrl.text.trim().toLowerCase();
    final filtered = widget.store.documents.where((d) {
      if (_category != 'Semua' && d.category != _category) return false;
      if (_owner != 'Semua' && d.ownerId != _owner) return false;
      if (q.isEmpty) return true;
      final hay = [
        docDisplayName(d),
        d.number,
        widget.store.memberName(d.ownerId),
        d.location,
        d.notes,
        d.category,
      ].join(' ').toLowerCase();
      return hay.contains(q);
    }).toList();

    final categoryChips = ['Semua', ...kCategories.map((c) => c.id)];

    return Column(
      children: [
        StickyHeader(
          title: 'Cari dokumen',
          subtitle: 'Menampilkan ${filtered.length} dari ${widget.store.documents.length} dokumen',
          action: Container(
            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
            decoration: BoxDecoration(
              color: const Color(0xFFEFF6FF),
              borderRadius: BorderRadius.circular(999),
            ),
            child: Text(
              '${widget.store.documents.length} total',
              style: const TextStyle(
                fontSize: 11,
                fontWeight: FontWeight.w700,
                color: Color(0xFF1D4ED8),
              ),
            ),
          ),
          bottom: TextField(
            controller: _queryCtrl,
            onChanged: (_) => setState(() {}),
            decoration: InputDecoration(
              hintText: 'Cari nama, nomor, pemilik, lokasi…',
              hintStyle: const TextStyle(color: Color(0xFF94A3B8), fontSize: 13),
              prefixIcon: const Icon(Icons.search_rounded, color: Color(0xFF64748B), size: 20),
              suffixIcon: _queryCtrl.text.isNotEmpty
                  ? IconButton(
                      icon: const Icon(Icons.clear_rounded, size: 18),
                      onPressed: () => setState(() => _queryCtrl.clear()),
                    )
                  : null,
              filled: true,
              fillColor: Colors.white,
              isDense: true,
              contentPadding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
              border: OutlineInputBorder(
                borderRadius: BorderRadius.circular(14),
                borderSide: const BorderSide(color: Color(0xFFCBD5E1)),
              ),
              enabledBorder: OutlineInputBorder(
                borderRadius: BorderRadius.circular(14),
                borderSide: const BorderSide(color: Color(0xFFCBD5E1)),
              ),
            ),
          ),
        ),
        Expanded(
          child: ListView(
            padding: const EdgeInsets.fromLTRB(16, 12, 16, 110),
            children: [
              SizedBox(
          height: 36,
          child: ListView.separated(
            scrollDirection: Axis.horizontal,
            itemCount: categoryChips.length,
            separatorBuilder: (_, idx) => const SizedBox(width: 8),
            itemBuilder: (context, idx) {
              final c = categoryChips[idx];
              final active = _category == c;
              return ChoiceChip(
                label: Text(c),
                selected: active,
                onSelected: (_) => setState(() => _category = c),
                selectedColor: const Color(0xFF2563EB),
                backgroundColor: Colors.white,
                showCheckmark: false,
                labelStyle: TextStyle(
                  fontSize: 12,
                  fontWeight: FontWeight.w700,
                  color: active ? Colors.white : const Color(0xFF475569),
                ),
                shape: const StadiumBorder(),
                side: BorderSide(
                  color: active ? const Color(0xFF2563EB) : const Color(0xFFCBD5E1),
                ),
              );
            },
          ),
        ),
        const SizedBox(height: 12),

        const Text(
          'Anggota keluarga',
          style: TextStyle(
            fontSize: 12,
            fontWeight: FontWeight.w700,
            color: Color(0xFF475569),
          ),
        ),
        const SizedBox(height: 5),
        DropdownButtonFormField<String>(
          initialValue: (_owner == 'Semua' || widget.store.members.any((m) => m.id == _owner))
              ? _owner
              : 'Semua',
          isExpanded: true,
          decoration: InputDecoration(
            filled: true,
            fillColor: Colors.white,
            contentPadding: const EdgeInsets.symmetric(horizontal: 12, vertical: 12),
            border: OutlineInputBorder(
              borderRadius: BorderRadius.circular(14),
              borderSide: const BorderSide(color: Color(0xFFCBD5E1)),
            ),
            enabledBorder: OutlineInputBorder(
              borderRadius: BorderRadius.circular(14),
              borderSide: const BorderSide(color: Color(0xFFCBD5E1)),
            ),
          ),
          items: [
            const DropdownMenuItem(value: 'Semua', child: Text('Semua anggota')),
            ...widget.store.members.map(
              (m) => DropdownMenuItem(value: m.id, child: Text(m.name)),
            ),
          ],
          onChanged: (val) {
            if (val != null) setState(() => _owner = val);
          },
        ),
        const SizedBox(height: 16),

        if (filtered.isEmpty)
          Container(
            padding: const EdgeInsets.all(20),
            decoration: BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.circular(18),
              border: Border.all(color: const Color(0xFFCBD5E1)),
            ),
            child: const Column(
              children: [
                Text(
                  'Tidak ada dokumen yang cocok',
                  style: TextStyle(fontSize: 14, fontWeight: FontWeight.w800),
                ),
                SizedBox(height: 4),
                Text(
                  'Coba kata kunci atau filter lain, atau tambah dokumen baru.',
                  textAlign: TextAlign.center,
                  style: TextStyle(fontSize: 12, color: Color(0xFF64748B)),
                ),
              ],
            ),
          )
        else
          ...filtered.map(
            (d) => Padding(
              padding: const EdgeInsets.only(bottom: 8),
              child: DocCard(
                doc: d,
                store: widget.store,
                onTap: () => widget.onOpenDoc(d),
              ),
            ),
          ),
      ],
    ),
        ),
      ],
    );
  }
}
