import 'dart:math' as math;

import 'package:flutter/material.dart';

/// Renders "DRAPE" with the P horizontally flipped — the brand's signature style.
class BrandText extends StatelessWidget {
  const BrandText({
    super.key,
    required this.text,
    required this.style,
  });

  final String text;
  final TextStyle style;

  @override
  Widget build(BuildContext context) {
    final upper = text.toUpperCase();
    final children = <Widget>[];

    for (var i = 0; i < upper.length; i++) {
      final ch = upper[i];
      final charWidget = Text(ch, style: style);
      if (ch == 'P') {
        children.add(
          Transform(
            alignment: Alignment.center,
            transform: Matrix4.identity()..rotateY(math.pi),
            child: charWidget,
          ),
        );
      } else {
        children.add(charWidget);
      }
    }

    return Row(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.center,
      children: children,
    );
  }
}
