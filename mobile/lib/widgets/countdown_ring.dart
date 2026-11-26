import 'dart:math' as math;
import 'package:flutter/material.dart';

import '../models/types.dart';
import '../utils/doc_utils.dart';

class CountdownRing extends StatelessWidget {
  final BerkasDocument doc;
  final double size;

  const CountdownRing({
    super.key,
    required this.doc,
    this.size = 64,
  });

  @override
  Widget build(BuildContext context) {
    final status = docStatus(doc);
    final d = daysUntil(doc.expiresAt);
    const total = 365.0;
    final remain = d == null ? 1.0 : (d / total).clamp(0.0, 1.0);

    final color = switch (status) {
      DocStatus.expired => const Color(0xFFDC2626),
      DocStatus.urgent => const Color(0xFFEA580C),
      DocStatus.soon => const Color(0xFFCA8A04),
      DocStatus.lifetime => const Color(0xFF059669),
      DocStatus.ok => const Color(0xFF2563EB),
    };

    final label = status == DocStatus.lifetime
        ? 'Seumur hidup'
        : status == DocStatus.expired
            ? 'Kadaluarsa'
            : countdownText(doc);

    final centerTop = status == DocStatus.lifetime
        ? '∞'
        : d == null
            ? '—'
            : d < 0
                ? '${d.abs()}'
                : '$d';
    final centerBottom = status == DocStatus.lifetime
        ? 'hidup'
        : (d != null && d < 0)
            ? 'hari lalu'
            : 'hari lagi';

    return SizedBox(
      width: size,
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          SizedBox(
            width: size,
            height: size,
            child: CustomPaint(
              painter: _RingPainter(remain: remain, color: color),
              child: Center(
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Text(
                      centerTop,
                      style: TextStyle(
                        fontSize: size * 0.21,
                        fontWeight: FontWeight.w800,
                        color: const Color(0xFF0F172A),
                        height: 1.05,
                      ),
                    ),
                    Text(
                      centerBottom,
                      style: TextStyle(
                        fontSize: size * 0.135,
                        color: const Color(0xFF64748B),
                        height: 1.1,
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
          const SizedBox(height: 3),
          Text(
            label,
            textAlign: TextAlign.center,
            maxLines: 2,
            overflow: TextOverflow.ellipsis,
            style: const TextStyle(
              fontSize: 10,
              fontWeight: FontWeight.w600,
              color: Color(0xFF64748B),
              height: 1.15,
            ),
          ),
        ],
      ),
    );
  }
}

class _RingPainter extends CustomPainter {
  final double remain;
  final Color color;

  _RingPainter({required this.remain, required this.color});

  @override
  void paint(Canvas canvas, Size size) {
    final center = Offset(size.width / 2, size.height / 2);
    final stroke = size.width * 0.095;
    final radius = (size.width - stroke) / 2;

    final trackPaint = Paint()
      ..color = const Color(0xFFE2E8F0)
      ..style = PaintingStyle.stroke
      ..strokeWidth = stroke;

    final progPaint = Paint()
      ..color = color
      ..style = PaintingStyle.stroke
      ..strokeWidth = stroke
      ..strokeCap = StrokeCap.round;

    canvas.drawCircle(center, radius, trackPaint);
    if (remain > 0) {
      canvas.drawArc(
        Rect.fromCircle(center: center, radius: radius),
        -math.pi / 2,
        2 * math.pi * remain,
        false,
        progPaint,
      );
    }
  }

  @override
  bool shouldRepaint(covariant _RingPainter oldDelegate) =>
      oldDelegate.remain != remain || oldDelegate.color != color;
}
