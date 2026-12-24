import 'package:flutter/material.dart';

import '../game/board_geometry.dart';
import '../game/game_controller.dart';
import 'board_painter.dart';

/// Square board that maps taps to tokens. The static board and the token layer
/// are separate paint layers so only tokens repaint during play.
class LudoBoard extends StatelessWidget {
  const LudoBoard({super.key, required this.game, required this.pulse});

  final GameController game;

  /// Drives the glow on movable tokens.
  final Animation<double> pulse;

  @override
  Widget build(BuildContext context) {
    return AspectRatio(
      aspectRatio: 1,
      child: LayoutBuilder(
        builder: (context, constraints) {
          final size = constraints.biggest;
          final unit = size.width / boardCells;

          return GestureDetector(
            behavior: HitTestBehavior.opaque,
            onTapUp: (details) {
              final p = details.localPosition / unit;
              final id = game.tokenNear(p);
              if (id != null) {
                game.tapToken(id);
              }
            },
            child: Stack(
              fit: StackFit.expand,
              children: [
                RepaintBoundary(
                  child: CustomPaint(
                    painter: const BoardPainter(),
                  ),
                ),
                ListenableBuilder(
                  listenable: Listenable.merge([game, pulse]),
                  builder: (context, _) {
                    return IgnorePointer(
                      child: CustomPaint(
                        painter: TokenPainter(
                          tokens: game.tokenRenders,
                          highlighted: game.movable.toSet(),
                          pulse: pulse.value,
                        ),
                      ),
                    );
                  },
                ),
              ],
            ),
          );
        },
      ),
    );
  }
}
