import 'package:flutter_test/flutter_test.dart';
import 'package:ludo/game/board_geometry.dart';
import 'package:ludo/game/game_state.dart';
import 'package:ludo/game/ludo_engine.dart';
import 'package:ludo/models/player.dart';

/// Builds a state where [dice] is the current roll and tokens sit at [steps].
GameState _state({
  required Map<TokenId, int> steps,
  required int dice,
  int turn = 0,
  int sixStreak = 0,
  List<PlayerColor> players = const [
    PlayerColor.red,
    PlayerColor.green,
    PlayerColor.yellow,
    PlayerColor.blue,
  ],
}) {
  final full = GameState.newGame(players).steps.map(
        (k, v) => MapEntry(k, steps[k] ?? yardStep),
      );
  return GameState(
    players: players,
    steps: full,
    turn: turn,
    dice: dice,
    sixStreak: sixStreak,
    phase: TurnPhase.moveToken,
  );
}

void main() {
  group('board geometry', () {
    test('track has 52 distinct squares forming a closed loop', () {
      expect(trackCells.length, trackLength);
      expect(trackCells.toSet().length, trackLength);
      for (var i = 0; i < trackLength; i++) {
        final a = trackCells[i];
        final b = trackCells[(i + 1) % trackLength];
        final dr = (a.$1 - b.$1).abs();
        final dc = (a.$2 - b.$2).abs();
        expect(dr <= 1 && dc <= 1 && (dr + dc) > 0, isTrue,
            reason: 'squares $i and ${(i + 1) % trackLength} must touch');
      }
    });

    test('every colour enters its home column right after step 50', () {
      for (final color in PlayerColor.values) {
        final last = gridCellForStep(color, lastTrackStep)!;
        final firstHome = gridCellForStep(color, homeEntryStep)!;
        expect((last.$1 - firstHome.$1).abs() <= 1, isTrue);
        expect((last.$2 - firstHome.$2).abs() <= 1, isTrue);
        expect(homeColumnCells(color).length, 5);
      }
    });

    test('safe squares are the four starts and four stars', () {
      expect(safeTrackIndices.length, 8);
      for (final color in PlayerColor.values) {
        expect(safeTrackIndices.contains(startIndex(color)), isTrue);
        expect(
          safeTrackIndices.contains((startIndex(color) + 8) % trackLength),
          isTrue,
        );
      }
    });
  });

  group('movement rules', () {
    test('a token leaves the yard only on a 6', () {
      final s5 = _state(steps: {}, dice: 5);
      expect(LudoEngine.movableTokens(s5), isEmpty);

      final s6 = _state(steps: {}, dice: 6);
      expect(LudoEngine.movableTokens(s6).length, 4);
    });

    test('exact roll is needed to reach the centre', () {
      final s = _state(
        steps: {const TokenId(PlayerColor.red, 0): 54},
        dice: 3,
      );
      // 54 + 3 = 57 overshoots the centre (56).
      expect(
        LudoEngine.movableTokens(s),
        isNot(contains(const TokenId(PlayerColor.red, 0))),
      );
      final s2 = _state(
        steps: {const TokenId(PlayerColor.red, 0): 54},
        dice: 2,
      );
      expect(
        LudoEngine.movableTokens(s2),
        contains(const TokenId(PlayerColor.red, 0)),
      );
    });

    test('a six grants a bonus roll; a normal move passes the turn', () {
      final red0 = const TokenId(PlayerColor.red, 0);
      final six = LudoEngine.applyMove(
        _state(steps: {red0: yardStep}, dice: 6),
        red0,
      );
      expect(six.state.stepOf(red0), 0);
      expect(six.state.current, PlayerColor.red);
      expect(six.state.phase, TurnPhase.rollDice);

      final plain = LudoEngine.applyMove(
        _state(steps: {red0: 10}, dice: 2),
        red0,
      );
      expect(plain.state.stepOf(red0), 12);
      expect(plain.state.current, PlayerColor.green);
    });

    test('three sixes in a row forfeit the turn', () {
      final s = _state(steps: {}, dice: 6, sixStreak: 3);
      expect(LudoEngine.movableTokens(s), isEmpty);
    });
  });

  group('cutting', () {
    test('landing on an opponent on a normal square sends it home', () {
      final red0 = const TokenId(PlayerColor.red, 0);
      final green0 = const TokenId(PlayerColor.green, 0);
      // Green step 3 sits on absolute square 17. Red at step 15 (absolute 16)
      // rolls a 1 and lands on it.
      const redStep = 15;
      final res = LudoEngine.applyMove(
        _state(steps: {red0: redStep, green0: 3}, dice: 1),
        red0,
      );
      expect(res.captured, [green0]);
      expect(res.state.stepOf(green0), yardStep);
      // Capture grants a bonus roll to the capturing player.
      expect(res.state.current, PlayerColor.red);
    });

    test('safe squares cannot be captured on', () {
      final red0 = const TokenId(PlayerColor.red, 0);
      final green0 = const TokenId(PlayerColor.green, 0);
      // Green's start (absolute 14) is safe. Red at step 12 (absolute 13) rolls 1.
      const redStep = 12;
      final res = LudoEngine.applyMove(
        _state(steps: {red0: redStep, green0: 0}, dice: 1),
        red0,
      );
      expect(res.captured, isEmpty);
      expect(res.state.stepOf(green0), 0);
    });
  });

  group('finishing', () {
    test('finished colour is ranked and removed from rotation', () {
      final red = PlayerColor.red;
      final steps = {
        for (var i = 0; i < 3; i++) TokenId(red, i): finishStep,
        TokenId(red, 3): 55,
      };
      final res = LudoEngine.applyMove(_state(steps: steps, dice: 1),
          TokenId(red, 3));
      expect(res.finishedColor, red);
      expect(res.state.rankings, [red]);
      expect(res.state.players.contains(red), isFalse);
      expect(res.state.current, PlayerColor.green);
    });
  });
}
