import 'dart:math';
import 'dart:ui';

import 'package:flutter/material.dart';

import '../game/board_geometry.dart';
import '../game/game_state.dart';
import '../models/player.dart';

/// Draws the static board: yards, track, coloured home columns, safe stars
/// and the centre. Painted once per size; it never repaints for game changes.
///
/// All drawing happens in unit space (1 unit = 1 grid cell) after a scale.
class BoardPainter extends CustomPainter {
  const BoardPainter();

  static const Color _boardColor = Color(0xFFFFFCF5);
  static const Color _trackBorder = Color(0xFFB9AE9C);
  static const Color _starColor = Color(0xFFF9A825);

  @override
  void paint(Canvas canvas, Size size) {
    canvas.save();
    canvas.scale(size.width / boardCells);

    // Board base with a soft outline.
    final boardRect = RRect.fromRectAndRadius(
      const Rect.fromLTWH(0, 0, 15, 15),
      const Radius.circular(0.35),
    );
    canvas.drawRRect(boardRect, Paint()..color = _boardColor);

    _drawYards(canvas);
    _drawTrack(canvas);
    _drawHomeColumns(canvas);
    _drawCentre(canvas);

    canvas.drawRRect(
      boardRect,
      Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = 0.14
        ..color = const Color(0xFF3E3A36),
    );

    canvas.restore();
  }

  void _drawYards(Canvas canvas) {
    for (final color in PlayerColor.values) {
      final origin = yardOrigin(color);
      final block = RRect.fromRectAndRadius(
        Rect.fromLTWH(origin.dx + 0.05, origin.dy + 0.05, 5.9, 5.9),
        const Radius.circular(0.35),
      );
      canvas.drawRRect(block, Paint()..color = color.color);

      final inner = RRect.fromRectAndRadius(
        Rect.fromLTWH(origin.dx + 0.8, origin.dy + 0.8, 4.4, 4.4),
        const Radius.circular(0.6),
      );
      canvas.drawRRect(inner, Paint()..color = Colors.white);

      final slotPaint = Paint()..color = Color.lerp(Colors.white, color.color, 0.22)!;
      for (var i = 0; i < 4; i++) {
        canvas.drawCircle(yardSlot(color, i), 0.4, slotPaint);
      }
    }
  }

  void _drawTrack(Canvas canvas) {
    final border = Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = 0.05
      ..color = _trackBorder;
    final white = Paint()..color = Colors.white;

    for (var i = 0; i < trackLength; i++) {
      final rect = _cellRect(trackCells[i]);
      final rr = RRect.fromRectAndRadius(rect, const Radius.circular(0.16));

      Paint fill = white;
      for (final color in PlayerColor.values) {
        if (startIndex(color) == i) {
          fill = Paint()..color = color.color;
          break;
        }
      }
      canvas.drawRRect(rr, fill);
      canvas.drawRRect(rr, border);

      if (safeTrackIndices.contains(i) && !_isStartSquare(i)) {
        _drawStar(canvas, rect.center);
      }
    }
  }

  void _drawHomeColumns(Canvas canvas) {
    final border = Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = 0.05
      ..color = Colors.white.withValues(alpha: 0.6);
    for (final color in PlayerColor.values) {
      final fill = Paint()..color = color.color;
      for (final cell in homeColumnCells(color)) {
        final rr = RRect.fromRectAndRadius(
          _cellRect(cell),
          const Radius.circular(0.16),
        );
        canvas.drawRRect(rr, fill);
        canvas.drawRRect(rr, border);
      }
    }
  }

  void _drawCentre(Canvas canvas) {
    const c = boardCentre;
    final top = const Offset(6, 6);
    final right = const Offset(9, 6);
    final bottom = const Offset(9, 9);
    final left = const Offset(6, 9);

    void tri(Offset a, Offset b, Color color) {
      final path = Path()
        ..moveTo(a.dx, a.dy)
        ..lineTo(b.dx, b.dy)
        ..lineTo(c.dx, c.dy)
        ..close();
      canvas.drawPath(path, Paint()..color = color);
      canvas.drawPath(
        path,
        Paint()
          ..style = PaintingStyle.stroke
          ..strokeWidth = 0.05
          ..color = Colors.white.withValues(alpha: 0.7),
      );
    }

    // Each home-column colour points into the centre from its own arm.
    tri(top, right, PlayerColor.green.color);
    tri(right, bottom, PlayerColor.yellow.color);
    tri(bottom, left, PlayerColor.blue.color);
    tri(left, top, PlayerColor.red.color);
  }

  void _drawStar(Canvas canvas, Offset center) {
    const outer = 0.32;
    const inner = 0.14;
    final path = Path();
    for (var i = 0; i < 10; i++) {
      final r = i.isEven ? outer : inner;
      final a = -pi / 2 + i * pi / 5;
      final p = center + Offset(cos(a), sin(a)) * r;
      if (i == 0) {
        path.moveTo(p.dx, p.dy);
      } else {
        path.lineTo(p.dx, p.dy);
      }
    }
    path.close();
    canvas.drawPath(path, Paint()..color = _starColor);
    canvas.drawPath(
      path,
      Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = 0.03
        ..color = const Color(0xFF8D6E00),
    );
  }

  bool _isStartSquare(int index) =>
      PlayerColor.values.any((c) => startIndex(c) == index);

  Rect _cellRect((int, int) cell) => Rect.fromLTWH(
        cell.$2 + 0.04,
        cell.$1 + 0.04,
        0.92,
        0.92,
      );

  @override
  bool shouldRepaint(covariant BoardPainter oldDelegate) => false;
}

/// Draws tokens above the board, with a pulsing ring on movable ones.
class TokenPainter extends CustomPainter {
  TokenPainter({
    required this.tokens,
    required this.highlighted,
    required this.pulse,
  });

  final List<TokenRender> tokens;
  final Set<TokenId> highlighted;

  /// 0..1 animation value used for the glow ring.
  final double pulse;

  static const double _radius = 0.34;

  @override
  void paint(Canvas canvas, Size size) {
    canvas.save();
    canvas.scale(size.width / boardCells);

    for (final t in tokens) {
      final color = t.color;
      final p = t.center;

      canvas.drawCircle(
        p + const Offset(0.03, 0.06),
        _radius,
        Paint()..color = const Color(0x55000000),
      );
      canvas.drawCircle(p, _radius, Paint()..color = color.color);
      canvas.drawCircle(
        p,
        _radius,
        Paint()
          ..style = PaintingStyle.stroke
          ..strokeWidth = 0.05
          ..color = color.dark,
      );
      canvas.drawCircle(
        p + const Offset(-0.1, -0.1),
        _radius * 0.36,
        Paint()..color = Colors.white.withValues(alpha: 0.55),
      );
    }

    for (final t in tokens) {
      final id = TokenId(t.color, t.index);
      if (!highlighted.contains(id)) continue;
      final r = _radius + 0.1 + pulse * 0.06;
      canvas.drawCircle(
        t.center,
        r,
        Paint()
          ..style = PaintingStyle.stroke
          ..strokeWidth = 0.09
          ..color = Colors.white.withValues(alpha: 0.9),
      );
      canvas.drawCircle(
        t.center,
        r,
        Paint()
          ..style = PaintingStyle.stroke
          ..strokeWidth = 0.04
          ..color = t.color.dark,
      );
    }

    canvas.restore();
  }

  @override
  bool shouldRepaint(covariant TokenPainter oldDelegate) => true;
}
