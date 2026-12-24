import 'dart:math';
import 'dart:ui';

import '../models/player.dart';

/// Board geometry for classic 4-player Ludo on a 15x15 grid.
///
/// Coordinates are `(row, col)` grid cells. Unit-space helpers use `Offset(x = col, y = row)`
/// so that a cell's centre is `(col + 0.5, row + 0.5)`.
const int boardCells = 15;

/// Number of squares on the shared outer track.
const int trackLength = 52;

/// Step values for a token's progress along its own route.
///  * `-1`      : in the yard (not yet on the board)
///  * `0..50`   : on the shared outer track (0 = the colour's start square)
///  * `51..55`  : in the colour's private home column
///  * `56`      : in the centre (finished)
const int yardStep = -1;
const int lastTrackStep = 50;
const int homeEntryStep = 51;
const int finishStep = 56;

/// The 52 shared track squares in clockwise order. Index 0 is (6,0).
/// Consecutive entries are always neighbouring squares (corners are diagonal).
const List<(int, int)> trackCells = [
  // left arm, top edge, moving right
  (6, 0), (6, 1), (6, 2), (6, 3), (6, 4), (6, 5),
  // top arm, left column moving up then across the top
  (5, 6), (4, 6), (3, 6), (2, 6), (1, 6), (0, 6),
  (0, 7), (0, 8),
  // top arm, right column moving down
  (1, 8), (2, 8), (3, 8), (4, 8), (5, 8),
  // right arm, top edge moving right
  (6, 9), (6, 10), (6, 11), (6, 12), (6, 13), (6, 14),
  (7, 14), (8, 14),
  // right arm, bottom edge moving left
  (8, 13), (8, 12), (8, 11), (8, 10), (8, 9),
  // bottom arm, right column moving down
  (9, 8), (10, 8), (11, 8), (12, 8), (13, 8), (14, 8),
  (14, 7), (14, 6),
  // bottom arm, left column moving up
  (13, 6), (12, 6), (11, 6), (10, 6), (9, 6),
  // left arm, bottom edge moving left
  (8, 5), (8, 4), (8, 3), (8, 2), (8, 1), (8, 0),
  (7, 0),
];

/// Absolute track index of each colour's start square.
int startIndex(PlayerColor color) {
  switch (color) {
    case PlayerColor.red:
      return 1;
    case PlayerColor.green:
      return 14;
    case PlayerColor.yellow:
      return 27;
    case PlayerColor.blue:
      return 40;
  }
}

/// Safe squares (absolute track indices): the four start squares plus the four
/// star squares placed 8 steps after each start. Tokens here cannot be captured.
const Set<int> safeTrackIndices = {1, 9, 14, 22, 27, 35, 40, 48};

/// Converts a colour-relative step (0..50) into the absolute track index.
int absoluteTrackIndex(PlayerColor color, int step) =>
    (startIndex(color) + step) % trackLength;

/// The five private home-column cells for [color], in travel order (steps 51..55).
List<(int, int)> homeColumnCells(PlayerColor color) {
  switch (color) {
    case PlayerColor.red:
      return List.generate(5, (i) => (7, 1 + i));
    case PlayerColor.green:
      return List.generate(5, (i) => (1 + i, 7));
    case PlayerColor.yellow:
      return List.generate(5, (i) => (7, 13 - i));
    case PlayerColor.blue:
      return List.generate(5, (i) => (13 - i, 7));
  }
}

/// Grid cell a token occupies at [step], or null for the yard and the centre.
(int, int)? gridCellForStep(PlayerColor color, int step) {
  if (step < 0 || step >= finishStep) return null;
  if (step <= lastTrackStep) return trackCells[absoluteTrackIndex(color, step)];
  return homeColumnCells(color)[step - homeEntryStep];
}

/// Top-left corner (in unit space, x = col, y = row) of each colour's yard block.
Offset yardOrigin(PlayerColor color) {
  switch (color) {
    case PlayerColor.green:
      return const Offset(0, 0);
    case PlayerColor.yellow:
      return const Offset(9, 0);
    case PlayerColor.blue:
      return const Offset(9, 9);
    case PlayerColor.red:
      return const Offset(0, 9);
  }
}

/// Centre of the yard slot [index] (0..3) for [color].
Offset yardSlot(PlayerColor color, int index) {
  final origin = yardOrigin(color);
  final dx = index % 2 == 0 ? 1.6 : 4.4;
  final dy = index < 2 ? 1.6 : 4.4;
  return origin + Offset(dx, dy);
}

/// Unit-space centre of a grid cell.
Offset cellCentre((int, int) cell) => Offset(cell.$2 + 0.5, cell.$1 + 0.5);

/// Unit-space centre of the board.
const Offset boardCentre = Offset(7.5, 7.5);

/// Base (un-stacked) position of a token.
Offset tokenBasePosition(PlayerColor color, int index, int step) {
  if (step == yardStep) return yardSlot(color, index);
  if (step >= finishStep) return boardCentre;
  return cellCentre(gridCellForStep(color, step)!);
}

/// A token ready to be drawn: its identity and centre in unit space.
class TokenRender {
  const TokenRender(this.color, this.index, this.center);

  final PlayerColor color;
  final int index;
  final Offset center;
}

/// Lays out tokens, fanning out tokens that share a square so they remain visible.
List<TokenRender> layoutTokens(Iterable<(PlayerColor, int, int)> tokens) {
  final bases = <(PlayerColor, int), Offset>{};
  final groups = <String, List<(PlayerColor, int)>>{};
  for (final (color, index, step) in tokens) {
    final p = tokenBasePosition(color, index, step);
    bases[(color, index)] = p;
    groups.putIfAbsent(p.toString(), () => []).add((color, index));
  }

  final out = <TokenRender>[];
  for (final members in groups.values) {
    final n = members.length;
    for (var i = 0; i < n; i++) {
      final (color, index) = members[i];
      var center = bases[(color, index)]!;
      if (n > 1) {
        final angle = -pi / 2 + 2 * pi * i / n;
        center = center + Offset(cos(angle), sin(angle)) * 0.22;
      }
      out.add(TokenRender(color, index, center));
    }
  }
  return out;
}
