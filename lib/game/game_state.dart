import '../models/player.dart';
import 'board_geometry.dart';

/// Identifies one of the four tokens belonging to a colour.
class TokenId {
  const TokenId(this.color, this.index);

  final PlayerColor color;
  final int index;

  @override
  bool operator ==(Object other) =>
      other is TokenId && other.color == color && other.index == index;

  @override
  int get hashCode => Object.hash(color, index);

  @override
  String toString() => '${color.name}$index';
}

/// All four tokens of [color].
Iterable<TokenId> tokensOf(PlayerColor color) =>
    List.generate(4, (i) => TokenId(color, i));

enum TurnPhase {
  /// Current player must roll the dice.
  rollDice,

  /// Dice has been rolled; current player must pick a legal token.
  moveToken,

  /// Match finished; [GameState.rankings] is final.
  gameOver,
}

/// Immutable snapshot of a match. All rule logic lives in [LudoEngine].
class GameState {
  const GameState({
    required this.players,
    required this.steps,
    required this.turn,
    this.dice,
    this.sixStreak = 0,
    this.rankings = const [],
    this.phase = TurnPhase.rollDice,
  });

  /// Colours still in the match, in clockwise turn order.
  final List<PlayerColor> players;

  /// Progress of every token (including tokens of players who already finished).
  final Map<TokenId, int> steps;

  /// Index into [players] of whoever is currently playing.
  final int turn;

  /// Value of the most recent roll for the current turn, if any.
  final int? dice;

  /// Number of consecutive sixes rolled by the current player.
  final int sixStreak;

  /// Finished colours, first place first.
  final List<PlayerColor> rankings;

  final TurnPhase phase;

  factory GameState.newGame(List<PlayerColor> players) {
    final steps = <TokenId, int>{};
    for (final color in players) {
      for (final id in tokensOf(color)) {
        steps[id] = yardStep;
      }
    }
    return GameState(
      players: List.unmodifiable(players),
      steps: Map.unmodifiable(steps),
      turn: 0,
    );
  }

  PlayerColor get current => players[turn];

  bool get isOver => phase == TurnPhase.gameOver;

  int stepOf(TokenId id) => steps[id] ?? yardStep;

  GameState copyWith({
    List<PlayerColor>? players,
    Map<TokenId, int>? steps,
    int? turn,
    int? dice,
    bool clearDice = false,
    int? sixStreak,
    List<PlayerColor>? rankings,
    TurnPhase? phase,
  }) {
    return GameState(
      players: players ?? this.players,
      steps: steps ?? this.steps,
      turn: turn ?? this.turn,
      dice: clearDice ? null : (dice ?? this.dice),
      sixStreak: sixStreak ?? this.sixStreak,
      rankings: rankings ?? this.rankings,
      phase: phase ?? this.phase,
    );
  }
}
