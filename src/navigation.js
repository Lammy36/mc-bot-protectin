class Navigation {
  constructor({ logger, config }) {
    this.logger = logger;
    this.config = config;
  }

  planRoute(bot, destination) {
    if (!bot || !destination) {
      return { success: false, reason: 'Missing bot or destination.' };
    }

    return {
      success: true,
      destination,
      method: 'fallback-safe-position'
    };
  }

  recoverFromStuck(bot, reason) {
    this.logger && this.logger.warn('Navigation recovery triggered', { reason });
    return { recovered: true, reason };
  }
}

module.exports = { Navigation };
