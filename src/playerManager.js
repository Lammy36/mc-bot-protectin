class PlayerManager {
  constructor() {
    this.players = new Map();
  }

  updatePlayer(player) {
    const username = player.username || player.name;
    if (!username) return null;

    const current = this.players.get(username) || {};
    const next = {
      ...current,
      username,
      position: player.position || current.position || null,
      dimension: player.dimension || current.dimension || 'overworld',
      distanceFromBot: typeof player.distanceFromBot === 'number' ? player.distanceFromBot : current.distanceFromBot ?? Infinity,
      health: player.health ?? current.health ?? 20,
      isDanger: !!player.isDanger,
      lastSeen: Date.now()
    };

    this.players.set(username, next);
    return next;
  }

  removePlayer(username) {
    return this.players.delete(username);
  }

  listPlayers() {
    return [...this.players.values()];
  }

  getPlayer(username) {
    return this.players.get(username) || null;
  }
}

module.exports = { PlayerManager };
