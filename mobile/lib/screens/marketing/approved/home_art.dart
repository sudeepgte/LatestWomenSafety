import 'dart:math' as math;

import 'package:flutter/material.dart';

import 'home_palette.dart';

/// Layered silk on the right of the hero. Text stays on the open cream side.
class HeroSilkPainter extends CustomPainter {
  const HeroSilkPainter({required this.drift});

  final double drift;

  @override
  void paint(Canvas canvas, Size size) {
    final rect = Offset.zero & size;
    canvas.drawRect(rect, Paint()..color = HomePalette.blush);

    final shift = math.sin(drift * math.pi * 2) * 8;
    Path ribbon(double y, double depth) {
      return Path()
        ..moveTo(size.width * 0.42, y)
        ..cubicTo(
          size.width * 0.62,
          y - depth + shift,
          size.width * 0.78,
          y + depth * 0.35 - shift * 0.4,
          size.width + 12,
          y - depth * 0.2,
        )
        ..lineTo(size.width + 12, y - depth * 0.2 + 18)
        ..cubicTo(
          size.width * 0.8,
          y + depth * 0.55,
          size.width * 0.58,
          y - depth * 0.15 + shift,
          size.width * 0.46,
          y + 16,
        )
        ..close();
    }

    canvas.drawPath(ribbon(size.height * 0.22, 34), Paint()..color = const Color(0xFFF4C9D2).withValues(alpha: 0.85));
    canvas.drawPath(ribbon(size.height * 0.48, 26), Paint()..color = HomePalette.coral.withValues(alpha: 0.22));
    canvas.drawPath(ribbon(size.height * 0.7, 20), Paint()..color = HomePalette.editorialRose.withValues(alpha: 0.12));

    final gold = Path()
      ..moveTo(size.width * 0.5, size.height * 0.34)
      ..cubicTo(size.width * 0.68, size.height * 0.28 + shift, size.width * 0.82, size.height * 0.46, size.width, size.height * 0.38);
    canvas.drawPath(
      gold,
      Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = 1.1
        ..strokeCap = StrokeCap.round
        ..color = HomePalette.gold,
    );

    final clear = Path()
      ..moveTo(0, 0)
      ..lineTo(size.width * 0.58, 0)
      ..quadraticBezierTo(size.width * 0.5, size.height * 0.5, size.width * 0.62, size.height)
      ..lineTo(0, size.height)
      ..close();
    canvas.drawPath(clear, Paint()..color = HomePalette.cream);
  }

  @override
  bool shouldRepaint(covariant HeroSilkPainter oldDelegate) => oldDelegate.drift != drift;
}

class PromiseAccentPainter extends CustomPainter {
  const PromiseAccentPainter();

  @override
  void paint(Canvas canvas, Size size) {
    final path = Path()
      ..moveTo(0, size.height * 0.65)
      ..quadraticBezierTo(size.width * 0.25, 0, size.width * 0.5, size.height * 0.55)
      ..quadraticBezierTo(size.width * 0.75, size.height, size.width, size.height * 0.35);
    canvas.drawPath(
      path,
      Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = 1.2
        ..color = HomePalette.gold.withValues(alpha: 0.8),
    );
    final blush = Path()
      ..moveTo(0, size.height)
      ..quadraticBezierTo(size.width * 0.4, size.height * 0.2, size.width, size.height * 0.7)
      ..lineTo(size.width, size.height)
      ..close();
    canvas.drawPath(blush, Paint()..color = HomePalette.roseLight.withValues(alpha: 0.55));
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}

class LotusPainter extends CustomPainter {
  const LotusPainter();

  @override
  void paint(Canvas canvas, Size size) {
    final paint = Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1.2
      ..color = Colors.white.withValues(alpha: 0.55);
    final c = Offset(size.width * 0.62, size.height * 0.55);
    for (var i = 0; i < 5; i++) {
      final angle = -math.pi / 2 + (i - 2) * 0.45;
      final tip = c + Offset(math.cos(angle) * 34, math.sin(angle) * 28);
      final path = Path()
        ..moveTo(c.dx, c.dy + 8)
        ..quadraticBezierTo(c.dx + (tip.dx - c.dx) * 0.2, tip.dy, tip.dx, tip.dy)
        ..quadraticBezierTo(tip.dx * 0.15 + c.dx, c.dy, c.dx, c.dy + 8);
      canvas.drawPath(path, paint);
    }
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}

class RibbonPainter extends CustomPainter {
  const RibbonPainter();

  @override
  void paint(Canvas canvas, Size size) {
    final path = Path()
      ..moveTo(0, size.height * 0.7)
      ..cubicTo(size.width * 0.25, 0, size.width * 0.55, size.height, size.width, size.height * 0.25);
    canvas.drawPath(
      path,
      Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = 10
        ..strokeCap = StrokeCap.round
        ..color = HomePalette.roseLight,
    );
    canvas.drawPath(
      path,
      Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = 1.2
        ..color = HomePalette.gold.withValues(alpha: 0.9),
    );
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}

/// Outline stethoscope. This Flutter icon font has no stethoscope glyph.
class StethoscopeIcon extends StatelessWidget {
  const StethoscopeIcon({super.key, this.size = 26, this.color = HomePalette.rose});

  final double size;
  final Color color;

  @override
  Widget build(BuildContext context) {
    return CustomPaint(size: Size.square(size), painter: _StethoscopePainter(color));
  }
}

class _StethoscopePainter extends CustomPainter {
  const _StethoscopePainter(this.color);

  final Color color;

  @override
  void paint(Canvas canvas, Size size) {
    final paint = Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = size.width * 0.08
      ..strokeCap = StrokeCap.round
      ..color = color;
    final w = size.width;
    final h = size.height;
    canvas.drawCircle(Offset(w * 0.22, h * 0.18), w * 0.07, paint);
    canvas.drawCircle(Offset(w * 0.48, h * 0.18), w * 0.07, paint);
    canvas.drawLine(Offset(w * 0.22, h * 0.25), Offset(w * 0.22, h * 0.42), paint);
    canvas.drawLine(Offset(w * 0.48, h * 0.25), Offset(w * 0.48, h * 0.42), paint);
    canvas.drawPath(
      Path()
        ..moveTo(w * 0.22, h * 0.42)
        ..cubicTo(w * 0.22, h * 0.62, w * 0.72, h * 0.5, w * 0.72, h * 0.68),
      paint,
    );
    canvas.drawPath(
      Path()
        ..moveTo(w * 0.48, h * 0.42)
        ..cubicTo(w * 0.48, h * 0.56, w * 0.72, h * 0.58, w * 0.72, h * 0.68),
      paint,
    );
    canvas.drawCircle(Offset(w * 0.72, h * 0.8), w * 0.13, paint);
  }

  @override
  bool shouldRepaint(covariant _StethoscopePainter oldDelegate) => oldDelegate.color != color;
}
