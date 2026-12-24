import 'package:flutter/material.dart';

/// The four Ludo colours. Order here is also the canonical clockwise
/// seating order used to build the turn rotation.
enum PlayerColor { red, green, yellow, blue }

extension PlayerColorX on PlayerColor {
  /// Human readable name.
  String get label {
    switch (this) {
      case PlayerColor.red:
        return 'Red';
      case PlayerColor.green:
        return 'Green';
      case PlayerColor.yellow:
        return 'Yellow';
      case PlayerColor.blue:
        return 'Blue';
    }
  }

  /// ARGB value of the player's main colour.
  int get argb {
    switch (this) {
      case PlayerColor.red:
        return 0xFFE53935;
      case PlayerColor.green:
        return 0xFF43A047;
      case PlayerColor.yellow:
        return 0xFFFBC02D;
      case PlayerColor.blue:
        return 0xFF1E88E5;
    }
  }

  /// Flutter colour for the player.
  Color get color => Color(argb);

  /// A darker variant used for token outlines / shadows.
  Color get dark => Color.lerp(color, Colors.black, 0.35)!;

  /// A lighter variant used for highlights.
  Color get light => Color.lerp(color, Colors.white, 0.45)!;
}

/// Returns the player that sits clockwise after [color] in the full board.
PlayerColor nextSeat(PlayerColor color) {
  const all = PlayerColor.values;
  return all[(all.indexOf(color) + 1) % all.length];
}
