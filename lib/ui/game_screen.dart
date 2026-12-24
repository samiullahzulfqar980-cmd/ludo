import 'package:flutter/material.dart';

import '../game/game_controller.dart';
import '../game/game_state.dart';
import '../models/player.dart';
import 'dice_view.dart';
import 'ludo_board.dart';

class GameScreen extends StatefulWidget {
  const GameScreen({super.key});

  @override
  State<GameScreen> createState() => _GameScreenState();
}

class _GameScreenState extends State<GameScreen>
    with SingleTickerProviderStateMixin {
  late List<PlayerColor> _seats;
  late GameController _game;
  late final AnimationController _pulse;

  @override
  void initState() {
    super.initState();
    _seats = _seatsFor(4);
    _game = GameController(players: _seats);
    _pulse = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 900),
    )..repeat(reverse: true);
  }

  @override
  void dispose() {
    _pulse.dispose();
    _game.dispose();
    super.dispose();
  }

  /// Seats used for each player count. Two players sit opposite each other.
  static List<PlayerColor> _seatsFor(int count) {
    switch (count) {
      case 2:
        return const [PlayerColor.red, PlayerColor.yellow];
      case 3:
        return const [PlayerColor.red, PlayerColor.green, PlayerColor.yellow];
      default:
        return PlayerColor.values.toList();
    }
  }

  void _newGame(int count) {
    setState(() {
      _seats = _seatsFor(count);
    });
    _game.resetWith(_seats);
  }

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;

    return Scaffold(
      backgroundColor: scheme.surface,
      appBar: AppBar(
        title: const Text('Ludo'),
        centerTitle: true,
        actions: [
          PopupMenuButton<int>(
            tooltip: 'New game',
            icon: const Icon(Icons.refresh),
            onSelected: _newGame,
            itemBuilder: (context) => const [
              PopupMenuItem(value: 2, child: Text('New game · 2 players')),
              PopupMenuItem(value: 3, child: Text('New game · 3 players')),
              PopupMenuItem(value: 4, child: Text('New game · 4 players')),
            ],
          ),
        ],
      ),
      body: SafeArea(
        child: ListenableBuilder(
          listenable: _game,
          builder: (context, _) {
            final state = _game.state;
            final over = state.isOver;
            return Column(
              children: [
                _SeatBar(seats: _seats, state: state),
                Expanded(
                  child: Center(
                    child: Padding(
                      padding: const EdgeInsets.symmetric(horizontal: 12),
                      child: LudoBoard(game: _game, pulse: _pulse),
                    ),
                  ),
                ),
                _StatusText(text: _game.status),
                Padding(
                  padding: const EdgeInsets.fromLTRB(16, 8, 16, 20),
                  child: over
                      ? _GameOver(
                          rankings: state.rankings,
                          onPlayAgain: () => _newGame(_seats.length),
                        )
                      : Column(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            DiceView(
                              face: _game.diceFace,
                              enabled: _game.canRoll,
                              color: state.current.color,
                              onTap: _game.rollDice,
                            ),
                            const SizedBox(height: 6),
                            Text(
                              _game.canRoll
                                  ? 'Tap to roll'
                                  : '${state.current.label}\'s turn',
                              style: Theme.of(context).textTheme.labelLarge,
                            ),
                          ],
                        ),
                ),
              ],
            );
          },
        ),
      ),
    );
  }
}

class _SeatBar extends StatelessWidget {
  const _SeatBar({required this.seats, required this.state});

  final List<PlayerColor> seats;
  final GameState state;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Padding(
      padding: const EdgeInsets.fromLTRB(12, 4, 12, 4),
      child: Wrap(
        alignment: WrapAlignment.center,
        spacing: 8,
        runSpacing: 6,
        children: [
          for (final color in seats)
            _SeatChip(
              label: color.label,
              color: color.color,
              active: !state.isOver && state.current == color,
              finished: state.rankings.contains(color),
              textStyle: theme.textTheme.labelLarge,
            ),
        ],
      ),
    );
  }
}

class _SeatChip extends StatelessWidget {
  const _SeatChip({
    required this.label,
    required this.color,
    required this.active,
    required this.finished,
    required this.textStyle,
  });

  final String label;
  final Color color;
  final bool active;
  final bool finished;
  final TextStyle? textStyle;

  @override
  Widget build(BuildContext context) {
    final fg = active ? Colors.white : color;
    return AnimatedContainer(
      duration: const Duration(milliseconds: 220),
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
      decoration: BoxDecoration(
        color: active ? color : color.withValues(alpha: 0.12),
        borderRadius: BorderRadius.circular(999),
        border: Border.all(color: color, width: 1.5),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Text(
            finished ? '✓ $label' : label,
            style: textStyle?.copyWith(
              color: fg,
              fontWeight: active ? FontWeight.w700 : FontWeight.w500,
            ),
          ),
        ],
      ),
    );
  }
}

class _StatusText extends StatelessWidget {
  const _StatusText({required this.text});

  final String text;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 24),
      child: Text(
        text,
        key: ValueKey(text),
        textAlign: TextAlign.center,
        maxLines: 2,
        overflow: TextOverflow.ellipsis,
        style: Theme.of(context).textTheme.titleMedium,
      ),
    );
  }
}

class _GameOver extends StatelessWidget {
  const _GameOver({required this.rankings, required this.onPlayAgain});

  final List<PlayerColor> rankings;
  final VoidCallback onPlayAgain;

  @override
  Widget build(BuildContext context) {
    const medals = ['🥇', '🥈', '🥉', '4th'];
    return Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        for (var i = 0; i < rankings.length; i++)
          Text(
            '${i < 3 ? medals[i] : '${i + 1}th'}  ${rankings[i].label}',
            style: Theme.of(context).textTheme.bodyLarge,
          ),
        const SizedBox(height: 12),
        FilledButton(
          onPressed: onPlayAgain,
          child: const Text('Play again'),
        ),
      ],
    );
  }
}
