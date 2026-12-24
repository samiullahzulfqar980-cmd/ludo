import 'dart:math';

import 'dart:ui' show Offset;

import 'package:flutter/foundation.dart';

import '../models/player.dart';
import 'board_geometry.dart';
import 'game_state.dart';
import 'ludo_engine.dart';

/// Owns the live match: rolls the dice, applies moves and drives the
/// hop-by-hop animations. The UI only reads state and calls the public actions.
class GameController extends ChangeNotifier {
  GameController({required List<PlayerColor> players, Random? random})
      : _random = random ?? Random(),
        _state = GameState.newGame(players);

  final Random _random;
  GameState _state;

  /// Animated display steps overriding the logical state while a token travels.
  final Map<TokenId, int> _shown = {};

  int? _rollingFace;
  bool _busy = false;
  bool _disposed = false;
  // Incremented on reset so animations from an old match stop touching state.
  int _generation = 0;
  String _status = 'Tap the dice to roll';

  GameState get state => _state;
  String get status => _status;

  /// True while an animation or roll is in progress; all input is ignored.
  bool get busy => _busy;

  /// Face shown on the dice (cycles while rolling).
  int get diceFace => _rollingFace ?? _state.dice ?? 1;

  bool get isRolling => _rollingFace != null;

  bool get canRoll =>
      !_busy && !_state.isOver && _state.phase == TurnPhase.rollDice;

  /// Tokens that can be tapped right now.
  List<TokenId> get movable =>
      _busy ? const [] : LudoEngine.movableTokens(_state);

  int stepOf(TokenId id) => _shown[id] ?? _state.stepOf(id);

  /// Current drawable token positions.
  List<TokenRender> get tokenRenders => layoutTokens(
        _state.steps.keys.map((id) => (id.color, id.index, stepOf(id))),
      );

  /// Returns the token closest to [unitPoint] (within a tap radius). Movable
  /// tokens win ties so a tap on an overlapping stack still picks the legal one.
  TokenId? tokenNear(Offset unitPoint) {
    final movableSet = movable.toSet();
    TokenId? best;
    var bestScore = double.infinity;
    for (final t in tokenRenders) {
      final d = (t.center - unitPoint).distance;
      if (d > 0.6) continue;
      final id = TokenId(t.color, t.index);
      final score = movableSet.contains(id) ? d : d + 1.0;
      if (score < bestScore) {
        bestScore = score;
        best = id;
      }
    }
    return best;
  }

  /// Starts a new match with the given seats.
  void resetWith(List<PlayerColor> players) {
    _generation++;
    _shown.clear();
    _rollingFace = null;
    _busy = false;
    _state = GameState.newGame(players);
    _status = 'Tap the dice to roll';
    _notify();
  }

  /// Rolls the dice for the current player with a short tumbling animation.
  Future<void> rollDice() async {
    if (!canRoll) return;
    final gen = _generation;
    _busy = true;
    _status = '${_state.current.label} is rolling…';
    _notify();

    for (var i = 0; i < 8; i++) {
      _rollingFace = _random.nextInt(6) + 1;
      _notify();
      await _pause(60 + i * 12);
      if (_stale(gen)) return;
    }

    final roll = _random.nextInt(6) + 1;
    _rollingFace = null;
    _state = LudoEngine.applyRoll(_state, roll);
    _busy = false;
    _status = _rollMessage();
    _notify();

    if (LudoEngine.movableTokens(_state).isEmpty) {
      // Nothing to move: give the player a moment to read the roll, then pass.
      await _pause(1000);
      if (_stale(gen)) return;
      _state = LudoEngine.endTurn(_state);
      _status = '${_state.current.label}\'s turn — tap the dice';
      _notify();
    }
  }

  /// Moves [id] if it is a legal move with the current dice.
  Future<void> tapToken(TokenId id) async {
    if (_busy || _state.isOver) return;
    if (!LudoEngine.movableTokens(_state).contains(id)) {
      _status = _rejectMessage(id);
      _notify();
      return;
    }

    _busy = true;
    final gen = _generation;
    final before = _state;
    final from = before.stepOf(id);
    final result = LudoEngine.applyMove(before, id);
    _state = result.state;

    // 1. Hop the moving token square by square along its own route.
    final to = _state.stepOf(id);
    _shown[id] = from;
    _notify();
    for (var s = from == yardStep ? 0 : from + 1; s <= to; s++) {
      _shown[id] = s;
      _notify();
      await _pause(from == yardStep ? 220 : 160);
      if (_stale(gen)) return;
    }
    _shown.remove(id);

    // 2. Cut: captured tokens race back along the track to their yard.
    if (result.captured.isNotEmpty) {
      final names = result.captured.map((t) => t.color.label).toSet().join(' & ');
      _status = '$names token${result.captured.length > 1 ? 's' : ''} sent home!';
      final starts = {
        for (final cap in result.captured) cap: before.stepOf(cap),
      };
      for (final entry in starts.entries) {
        _shown[entry.key] = entry.value;
      }
      _notify();
      await _pause(120);

      final longest = starts.values.reduce(max) + 1;
      for (var k = 1; k <= longest; k++) {
        for (final entry in starts.entries) {
          _shown[entry.key] = max(yardStep, entry.value - k);
        }
        _notify();
        await _pause(28);
        if (_stale(gen)) return;
      }
      for (final cap in starts.keys) {
        _shown.remove(cap);
      }
      _notify();
    }

    if (result.reachedHome) {
      await _pause(220);
      if (_stale(gen)) return;
    }

    // 3. Settle the turn.
    _busy = false;
    _status = _afterMoveMessage(result);
    _notify();
  }

  String _rollMessage() {
    final s = _state;
    final roll = s.dice!;
    if (s.sixStreak >= maxSixStreak) {
      return 'Three sixes in a row — turn forfeited';
    }
    if (LudoEngine.movableTokens(s).isEmpty) {
      return roll == 6
          ? 'Rolled a 6, but no token can move'
          : 'Rolled $roll — no legal move';
    }
    return roll == 6
        ? 'Rolled a 6! Tap a glowing token'
        : 'Rolled $roll — tap a glowing token';
  }

  String _afterMoveMessage(MoveResult r) {
    final s = r.state;
    if (s.isOver) {
      return '${s.rankings.first.label} wins the match!';
    }
    if (r.finishedColor != null) {
      return '${r.finishedColor!.label} brought every token home!';
    }
    if (s.phase == TurnPhase.rollDice) {
      if (r.captured.isNotEmpty) return 'Capture! ${s.current.label} rolls again';
      if (r.reachedHome) return 'Home! ${s.current.label} rolls again';
      return 'Six! ${s.current.label} rolls again';
    }
    return '${s.current.label}\'s turn — tap the dice';
  }

  String _rejectMessage(TokenId id) {
    final s = _state;
    if (s.phase == TurnPhase.rollDice) return 'Tap the dice to roll first';
    if (s.phase != TurnPhase.moveToken) return 'Game over';
    if (id.color != s.current) return "It's ${s.current.label}'s turn";
    if (s.stepOf(id) == yardStep) return 'Roll a 6 to bring a token out';
    return 'That move would overshoot the centre';
  }

  bool _stale(int gen) => _disposed || gen != _generation;

  Future<void> _pause(int ms) => Future<void>.delayed(Duration(milliseconds: ms));

  void _notify() {
    if (!_disposed) notifyListeners();
  }

  @override
  void dispose() {
    _disposed = true;
    super.dispose();
  }
}
