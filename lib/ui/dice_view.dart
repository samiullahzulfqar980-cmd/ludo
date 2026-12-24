import 'package:flutter/material.dart';

/// A tappable die showing pips. Disabled dice are dimmed and ignore taps.
class DiceView extends StatelessWidget {
  const DiceView({
    super.key,
    required this.face,
    required this.enabled,
    required this.color,
    required this.onTap,
  });

  final int face;
  final bool enabled;
  final Color color;
  final VoidCallback onTap;

  static const double _size = 84;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    return Semantics(
      button: true,
      enabled: enabled,
      label: enabled ? 'Roll dice' : 'Dice, $face',
      child: AnimatedOpacity(
        duration: const Duration(milliseconds: 200),
        opacity: enabled ? 1 : 0.55,
        child: Material(
          color: Colors.white,
          elevation: enabled ? 4 : 1,
          shadowColor: Colors.black54,
          borderRadius: BorderRadius.circular(18),
          child: InkWell(
            borderRadius: BorderRadius.circular(18),
            onTap: enabled ? onTap : null,
            child: Container(
              width: _size,
              height: _size,
              padding: const EdgeInsets.all(14),
              decoration: BoxDecoration(
                borderRadius: BorderRadius.circular(18),
                border: Border.all(
                  color: enabled ? color : scheme.outlineVariant,
                  width: 3,
                ),
              ),
              child: CustomPaint(
                painter: _PipPainter(face: face, color: color),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class _PipPainter extends CustomPainter {
  const _PipPainter({required this.face, required this.color});

  final int face;
  final Color color;

  // Pip grid indices (0..8, row-major in a 3x3 grid) for each face.
  static const Map<int, List<int>> _layouts = {
    1: [4],
    2: [0, 8],
    3: [0, 4, 8],
    4: [0, 2, 6, 8],
    5: [0, 2, 4, 6, 8],
    6: [0, 2, 3, 5, 6, 8],
  };

  @override
  void paint(Canvas canvas, Size size) {
    final paint = Paint()..color = color;
    final cell = size.shortestSide / 3;
    final r = cell * 0.36;
    for (final i in _layouts[face] ?? const <int>[]) {
      final col = i % 3;
      final row = i ~/ 3;
      final c = Offset(
        (col + 0.5) * size.width / 3,
        (row + 0.5) * size.height / 3,
      );
      canvas.drawCircle(c, r, paint);
    }
  }

  @override
  bool shouldRepaint(covariant _PipPainter oldDelegate) =>
      oldDelegate.face != face || oldDelegate.color != color;
}
