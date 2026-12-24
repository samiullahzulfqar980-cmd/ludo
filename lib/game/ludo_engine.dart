import '../models/player.dart';
import 'board_geometry.dart';
import 'game_state.dart';

/// Number of consecutive sixes after which the player forfeits the turn.
const int maxSixStreak = 3;

/// Outcome of moving a token.
class MoveResult {
  const MoveResult({
    required this.state,
    required this.captured,
    required this.reachedHome,
    required this.finishedColor,
  });

  /// The state after the move, with turn already advanced (or bonus roll granted).
  final GameState state;

  /// Opponent tokens sent back to their yard by this move.
  final List<TokenId> captured;

  /// True if the moved token entered the centre.
  final bool reachedHome;

  /// Set when this move finished the colour's last token.
  final PlayerColor? finishedColor;
}

/// Pure, stateless Ludo rules. Every function returns a new [GameState].
class LudoEngine {
  const LudoEngine._();

  /// Tokens of the current player that may legally move with the current dice.
  static List<TokenId> movableTokens(GameState s) {
    if (s.phase != TurnPhase.moveToken || s.dice == null) return const [];
    if (s.sixStreak >= maxSixStreak) return const [];
    final roll = s.dice!;
    final result = <TokenId>[];
    for (final id in tokensOf(s.current)) {
      final step = s.stepOf(id);
      if (step == yardStep) {
        if (roll == 6) result.add(id);
      } else if (step + roll <= finishStep) {
        // Exact count is required to reach the centre; overshooting is illegal.
        result.add(id);
      }
    }
    return result;
  }

  /// Records a dice roll for the current player. Returns [s] unchanged if the
  /// game is not waiting for a roll.
  static GameState applyRoll(GameState s, int roll) {
    assert(roll >= 1 && roll <= 6, 'Dice must be 1..6');
    if (s.phase != TurnPhase.rollDice || s.isOver) return s;
    final streak = roll == 6 ? s.sixStreak + 1 : 0;
    return s.copyWith(
      dice: roll,
      sixStreak: streak,
      phase: TurnPhase.moveToken,
    );
  }

  /// Passes the turn to the next player (used when no move is legal).
  static GameState endTurn(GameState s) {
    if (s.isOver || s.players.isEmpty) return s;
    return s.copyWith(
      turn: (s.turn + 1) % s.players.length,
      clearDice: true,
      sixStreak: 0,
      phase: TurnPhase.rollDice,
    );
  }

  /// Moves [id] by the current dice value. Returns an unchanged result if the
  /// move is not legal.
  static MoveResult applyMove(GameState s, TokenId id) {
    final roll = s.dice;
    if (roll == null || !movableTokens(s).contains(id)) {
      return MoveResult(
        state: s,
        captured: const [],
        reachedHome: false,
        finishedColor: null,
      );
    }

    final from = s.stepOf(id);
    final to = from == yardStep ? 0 : from + roll;
    final steps = Map<TokenId, int>.of(s.steps)..[id] = to;

    // Cutting: landing on an opponent on a non-safe track square sends it home.
    final captured = <TokenId>[];
    if (to <= lastTrackStep) {
      final abs = absoluteTrackIndex(id.color, to);
      if (!safeTrackIndices.contains(abs)) {
        for (final other in s.players) {
          if (other == id.color) continue;
          for (final oid in tokensOf(other)) {
            final oStep = steps[oid]!;
            if (oStep >= 0 &&
                oStep <= lastTrackStep &&
                absoluteTrackIndex(other, oStep) == abs) {
              steps[oid] = yardStep;
              captured.add(oid);
            }
          }
        }
      }
    }

    final reachedHome = to == finishStep;
    final color = id.color;
    final colorDone = tokensOf(color).every((t) => steps[t] == finishStep);

    final players = List<PlayerColor>.of(s.players);
    final rankings = List<PlayerColor>.of(s.rankings);
    var turn = s.turn;
    PlayerColor? finishedColor;

    if (colorDone) {
      finishedColor = color;
      rankings.add(color);
      final idx = players.indexOf(color);
      players.removeAt(idx);
      // The seat that followed the finished colour now sits at the same index.
      turn = players.isEmpty ? 0 : idx % players.length;
    }

    if (players.length <= 1) {
      if (players.length == 1) rankings.add(players.single);
      return MoveResult(
        state: s.copyWith(
          players: players,
          steps: steps,
          turn: 0,
          rankings: rankings,
          clearDice: true,
          sixStreak: 0,
          phase: TurnPhase.gameOver,
        ),
        captured: captured,
        reachedHome: reachedHome,
        finishedColor: finishedColor,
      );
    }

    // Bonus roll: six, capture, or token reaching home. A player who just
    // finished their last token does not get a bonus.
    final bonus =
        !colorDone && (roll == 6 || captured.isNotEmpty || reachedHome);

    final next = bonus
        ? s.copyWith(
            players: players,
            steps: steps,
            turn: turn,
            rankings: rankings,
            clearDice: true,
            phase: TurnPhase.rollDice,
          )
        : s.copyWith(
            players: players,
            steps: steps,
            turn: colorDone ? turn : (turn + 1) % players.length,
            rankings: rankings,
            clearDice: true,
            sixStreak: 0,
            phase: TurnPhase.rollDice,
          );

    return MoveResult(
      state: next,
      captured: captured,
      reachedHome: reachedHome,
      finishedColor: finishedColor,
    );
  }
}
