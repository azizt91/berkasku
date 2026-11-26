import 'package:flutter/material.dart';

import '../models/types.dart';
import '../services/store.dart';
import '../utils/doc_utils.dart';
import 'countdown_ring.dart';

class DocCard extends StatelessWidget {
  final BerkasDocument doc;
  final BerkasStore store;
  final VoidCallback onTap;

  const DocCard({
    super.key,
    required this.doc,
    required this.store,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    final status = docStatus(doc);
    final cat = categoryOf(doc.category);
    final (bgPill, fgPill) = switch (status) {
      DocStatus.expired => (const Color(0xFFFEE2E2), const Color(0xFFB91C1C)),
      DocStatus.urgent => (const Color(0xFFFFEDD5), const Color(0xFFC2410C)),
      DocStatus.soon => (const Color(0xFFFEF9C3), const Color(0xFFA16207)),
      DocStatus.ok => (const Color(0xFFDCFCE7), const Color(0xFF15803D)),
      DocStatus.lifetime => (const Color(0xFFD1FAE5), const Color(0xFF047857)),
    };

    final statusText = (!doc.lifetime && doc.expiresAt.isNotEmpty)
        ? '${statusLabel(doc)} · ${formatDate(doc.expiresAt)}'
        : statusLabel(doc);

    return Material(
      color: Colors.white,
      borderRadius: BorderRadius.circular(18),
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(18),
        child: Container(
          padding: const EdgeInsets.all(12),
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(18),
            border: Border.all(color: const Color(0xFFE2E8F0)),
          ),
          child: Row(
            children: [
              _buildThumb(cat),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      docDisplayName(doc),
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(
                        fontSize: 14,
                        fontWeight: FontWeight.w800,
                        color: Color(0xFF0F172A),
                      ),
                    ),
                    const SizedBox(height: 2),
                    Text(
                      '${store.memberName(doc.ownerId)} · ${cat.label}',
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(
                        fontSize: 12,
                        color: Color(0xFF64748B),
                      ),
                    ),
                    const SizedBox(height: 6),
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                      decoration: BoxDecoration(
                        color: bgPill,
                        borderRadius: BorderRadius.circular(999),
                      ),
                      child: Text(
                        statusText,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: TextStyle(
                          fontSize: 11,
                          fontWeight: FontWeight.w700,
                          color: fgPill,
                        ),
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(width: 8),
              CountdownRing(doc: doc, size: 56),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildThumb(DocCategory cat) {
    if (doc.photoFront.isNotEmpty) {
      if (isPdfUrl(doc.photoFront)) {
        return Container(
          width: 56,
          height: 56,
          decoration: BoxDecoration(
            color: const Color(0xFFFEE2E2),
            borderRadius: BorderRadius.circular(14),
          ),
          child: const Column(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              Text('📄', style: TextStyle(fontSize: 20, height: 1.1)),
              SizedBox(height: 2),
              Text(
                'PDF',
                style: TextStyle(
                  fontSize: 10,
                  fontWeight: FontWeight.w800,
                  color: Color(0xFFB91C1C),
                ),
              ),
            ],
          ),
        );
      }
      return ClipRRect(
        borderRadius: BorderRadius.circular(14),
        child: Image.network(
          doc.photoFront,
          width: 56,
          height: 56,
          fit: BoxFit.cover,
          errorBuilder: (_, err, st) => _fallbackThumb(cat),
        ),
      );
    }
    return _fallbackThumb(cat);
  }

  Widget _fallbackThumb(DocCategory cat) {
    return Container(
      width: 56,
      height: 56,
      decoration: BoxDecoration(
        color: cat.color.withValues(alpha: 0.12),
        borderRadius: BorderRadius.circular(14),
      ),
      child: Center(
        child: Text(cat.emoji, style: const TextStyle(fontSize: 24)),
      ),
    );
  }
}
