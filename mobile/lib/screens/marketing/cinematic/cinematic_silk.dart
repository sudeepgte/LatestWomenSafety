import 'package:flutter/material.dart';

/// The website silk paths, drawn as separate layers so the homepage can move them.
/// These are the brand curves from the public site, not a new geometric sketch.
class BrandSilk extends StatelessWidget {
  const BrandSilk({super.key, required this.motion, this.drift = 10});

  /// 0–1 loop position.
  final double motion;
  final double drift;

  @override
  Widget build(BuildContext context) {
    return RepaintBoundary(
      child: CustomPaint(
        painter: _SilkPainter(motion: motion, drift: drift),
        child: const SizedBox.expand(),
      ),
    );
  }
}

class _SilkPainter extends CustomPainter {
  _SilkPainter({required this.motion, required this.drift});

  final double motion;
  final double drift;

  static final _back = parseSvgPath(
    'M0,170 C170,60 320,330 500,190 C660,70 780,230 900,110 L900,260 C780,380 660,230 500,350 C320,480 170,250 0,330 Z',
  );
  static final _mid = parseSvgPath(
    'M0,280 C180,170 330,440 520,290 C680,170 790,320 900,220 L900,380 C790,470 680,330 520,450 C330,590 180,360 0,450 Z',
  );
  static final _front = parseSvgPath(
    'M40,400 C220,300 370,520 560,400 C720,300 810,420 900,350 L900,470 C810,540 720,430 560,520 C370,620 220,450 40,520 Z',
  );
  static final _goldA = parseSvgPath('M0,250 C170,150 320,400 510,250 C670,130 790,290 900,170');
  static final _goldB = parseSvgPath('M20,380 C200,280 350,500 540,380 C700,280 800,400 900,330');

  @override
  void paint(Canvas canvas, Size size) {
    final dy = (motion - 0.5) * 2 * drift;
    canvas.save();
    canvas.scale(size.width / 900, size.height / 600);
    _fill(canvas, _back, const Color(0xFFFECED6), 0.85, Offset(0, dy * 0.4));
    _fill(canvas, _mid, const Color(0xFFF43F5E), 0.55, Offset(6, -dy));
    _fill(canvas, _front, const Color(0xFFE11D48), 0.38, Offset(-4, dy * 0.7));
    _stroke(canvas, _goldA, const Color(0xFFD9A066), 1.6, Offset(0, dy * 0.3));
    _stroke(canvas, _goldB, const Color(0xFFD9A066), 1.1, Offset(0, -dy * 0.2));
    canvas.restore();
  }

  void _fill(Canvas canvas, Path path, Color color, double opacity, Offset shift) {
    canvas.save();
    canvas.translate(shift.dx, shift.dy);
    canvas.drawPath(path, Paint()..color = color.withValues(alpha: opacity));
    canvas.restore();
  }

  void _stroke(Canvas canvas, Path path, Color color, double width, Offset shift) {
    canvas.save();
    canvas.translate(shift.dx, shift.dy);
    canvas.drawPath(
      path,
      Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = width
        ..strokeCap = StrokeCap.round
        ..color = color.withValues(alpha: 0.85),
    );
    canvas.restore();
  }

  @override
  bool shouldRepaint(covariant _SilkPainter oldDelegate) => oldDelegate.motion != motion;
}

Path parseSvgPath(String source) {
  final path = Path();
  final tokens = RegExp(r'[MLCZ]|-?\d*\.?\d+').allMatches(source).map((m) => m.group(0)!).toList();
  var i = 0;
  var command = '';
  double? cx;
  double? cy;
  while (i < tokens.length) {
    final token = tokens[i];
    if (RegExp(r'^[MLCZ]$').hasMatch(token)) {
      command = token;
      i++;
      if (command == 'Z') path.close();
      continue;
    }
    double n() => double.parse(tokens[i++]);
    if (command == 'M') {
      cx = n();
      cy = n();
      path.moveTo(cx, cy);
    } else if (command == 'L') {
      cx = n();
      cy = n();
      path.lineTo(cx, cy);
    } else if (command == 'C') {
      final x1 = n();
      final y1 = n();
      final x2 = n();
      final y2 = n();
      cx = n();
      cy = n();
      path.cubicTo(x1, y1, x2, y2, cx, cy);
    } else {
      i++;
    }
  }
  return path;
}
