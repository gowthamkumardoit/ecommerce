import 'dart:math' as math;

import 'package:flutter/material.dart';

import '../../app/theme.dart';

/// A royal "D" monogram medallion — dual gold rings with cardinal dots and a
/// serif D letter at the center. Renders via CustomPaint so it scales cleanly.
class DrapeMonogram extends StatelessWidget {
  const DrapeMonogram({
    super.key,
    this.size = 120,
    this.letterColor = const Color(0xFFF5E4BA),
    this.ringColor = kSecondary,
  });

  final double size;
  final Color letterColor;
  final Color ringColor;

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      width: size,
      height: size,
      child: CustomPaint(
        painter: _MonogramPainter(letterColor: letterColor, ringColor: ringColor),
      ),
    );
  }
}

class _MonogramPainter extends CustomPainter {
  _MonogramPainter({required this.letterColor, required this.ringColor});

  final Color letterColor;
  final Color ringColor;

  @override
  void paint(Canvas canvas, Size size) {
    final center = Offset(size.width / 2, size.height / 2);
    final radius = size.shortestSide / 2;

    // Outer ring
    canvas.drawCircle(
      center,
      radius * 0.92,
      Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = radius * 0.018
        ..color = ringColor.withValues(alpha: 0.85),
    );

    // Inner ring
    canvas.drawCircle(
      center,
      radius * 0.82,
      Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = radius * 0.009
        ..color = ringColor,
    );

    // 4 cardinal ornament dots
    final dotPaint = Paint()..color = ringColor;
    for (var i = 0; i < 4; i++) {
      final angle = i * math.pi / 2 - math.pi / 2;
      final dx = center.dx + math.cos(angle) * radius * 0.98;
      final dy = center.dy + math.sin(angle) * radius * 0.98;
      canvas.drawCircle(Offset(dx, dy), radius * 0.035, dotPaint);
    }

    // 4 diagonal mini dots
    final smallDotPaint = Paint()..color = ringColor.withValues(alpha: 0.5);
    for (var i = 0; i < 4; i++) {
      final angle = i * math.pi / 2 + math.pi / 4 - math.pi / 2;
      final dx = center.dx + math.cos(angle) * radius * 0.90;
      final dy = center.dy + math.sin(angle) * radius * 0.90;
      canvas.drawCircle(Offset(dx, dy), radius * 0.018, smallDotPaint);
    }

    // Serif "D" letter
    _drawD(canvas, center, radius);
  }

  void _drawD(Canvas canvas, Offset center, double radius) {
    final h = radius * 1.0;
    final w = radius * 0.85;
    final strokeW = radius * 0.22;
    final left = center.dx - w / 2;
    final top = center.dy - h / 2;

    final letterPaint = Paint()..color = letterColor;
    final path = Path()..fillType = PathFillType.evenOdd;

    // Outer D — left stem + bowl arc
    path.moveTo(left, top);
    path.lineTo(left + w * 0.45, top);
    // Top bowl curve
    path.cubicTo(
      left + w * 0.95, top,
      left + w, top + h * 0.22,
      left + w, center.dy,
    );
    // Bottom bowl curve
    path.cubicTo(
      left + w, top + h * 0.78,
      left + w * 0.95, top + h,
      left + w * 0.45, top + h,
    );
    path.lineTo(left, top + h);
    path.close();

    // Inner cutout (bowl hole)
    final innerLeft = left + strokeW;
    final innerTop = top + strokeW * 0.7;
    final innerBottom = top + h - strokeW * 0.7;
    final innerRight = left + w - strokeW * 0.7;
    final innerCenterY = center.dy;

    path.moveTo(innerLeft, innerTop);
    path.lineTo(left + w * 0.42, innerTop);
    path.cubicTo(
      innerRight, innerTop,
      innerRight + strokeW * 0.2, innerTop + h * 0.2,
      innerRight + strokeW * 0.2, innerCenterY,
    );
    path.cubicTo(
      innerRight + strokeW * 0.2, innerBottom - h * 0.2,
      innerRight, innerBottom,
      left + w * 0.42, innerBottom,
    );
    path.lineTo(innerLeft, innerBottom);
    path.close();

    canvas.drawPath(path, letterPaint);

    // Serif feet — top and bottom
    final serifW = strokeW * 1.7;
    final serifH = strokeW * 0.22;
    canvas.drawRect(
      Rect.fromLTWH(left - serifH * 0.8, top, serifW, serifH),
      letterPaint,
    );
    canvas.drawRect(
      Rect.fromLTWH(left - serifH * 0.8, top + h - serifH, serifW, serifH),
      letterPaint,
    );

    // Small decorative gold accent above the D (like a crown pip)
    final crownPaint = Paint()..color = ringColor;
    final crownPath = Path()
      ..moveTo(center.dx - radius * 0.04, top - radius * 0.08)
      ..lineTo(center.dx, top - radius * 0.02)
      ..lineTo(center.dx + radius * 0.04, top - radius * 0.08)
      ..lineTo(center.dx + radius * 0.015, top - radius * 0.04)
      ..lineTo(center.dx - radius * 0.015, top - radius * 0.04)
      ..close();
    canvas.drawPath(crownPath, crownPaint);
  }

  @override
  bool shouldRepaint(covariant _MonogramPainter oldDelegate) =>
      oldDelegate.letterColor != letterColor || oldDelegate.ringColor != ringColor;
}
