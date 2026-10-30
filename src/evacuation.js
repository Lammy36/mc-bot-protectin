class EvacuationPlanner {
  constructor({ logger }) {
    this.logger = logger;
  }

  plan(bot, player) {
    const safePosition = bot.entity && bot.entity.position
      ? { ...bot.entity.position }
      : { x: 0, y: 64, z: 0 };

    this.logger && this.logger.info('Emergency evacuation plan prepared', {
      username: player && player.username,
      safePosition
    });

    return { safePosition, reason: 'Move to a safer position while monitoring threats.' };
  }
}

module.exports = { EvacuationPlanner };
