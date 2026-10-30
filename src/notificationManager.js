class NotificationManager {
  constructor({ logger, cooldownMs = 10000 }) {
    this.logger = logger;
    this.cooldownMs = cooldownMs;
    this.lastAlerts = new Map();
  }

  shouldSend(username, key) {
    const last = this.lastAlerts.get(`${username}:${key}`) || 0;
    return Date.now() - last >= this.cooldownMs;
  }

  send(username, message, options = {}) {
    const key = options.key || 'generic';
    const cooldownOk = this.shouldSend(username, key);
    if (!cooldownOk) return false;

    this.logger && this.logger.info(`Alert to ${username}: ${message}`);
    if (options.bot && options.bot.chat) {
      options.bot.chat(`[Guardian] ${message}`);
    }
    this.lastAlerts.set(`${username}:${key}`, Date.now());
    return true;
  }
}

module.exports = { NotificationManager };
