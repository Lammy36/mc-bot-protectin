const { ensureAuthorized } = require('./permissions');

class CommandHandler {
  constructor({ bot, guardian, config, logger }) {
    this.bot = bot;
    this.guardian = guardian;
    this.config = config;
    this.logger = logger;
  }

  bind() {
    this.bot.on('chat', (username, message) => {
      if (!message.startsWith('!guard')) return;

      if (!ensureAuthorized(username, this.config, this.logger)) {
        this.bot.chat('[Guardian] Access denied.');
        return;
      }

      const [command, ...args] = message.trim().split(/\s+/);
      const action = command.toLowerCase();
      switch (action) {
        case '!guard':
          this.handleCommand(username, args[0] || 'help', args.slice(1));
          break;
        default:
          this.handleCommand(username, 'help', []);
      }
    });
  }

  handleCommand(username, command, args) {
    const normalized = String(command || '').toLowerCase();
    const help = [
      '[Guardian] Commands: help, status, protect, pause, resume, follow <player>, stop, alert, settings'
    ];

    switch (normalized) {
      case 'help':
        this.bot.chat(help.join(' '));
        break;
      case 'status':
        this.bot.chat('[Guardian] Status: monitoring nearby players and hostile entities.');
        break;
      case 'protect':
        this.guardian && this.guardian.enableProtection && this.guardian.enableProtection();
        this.bot.chat('[Guardian] Protection mode enabled.');
        break;
      case 'pause':
        this.guardian && this.guardian.pause && this.guardian.pause();
        this.bot.chat('[Guardian] Autonomous protection paused.');
        break;
      case 'resume':
        this.guardian && this.guardian.resume && this.guardian.resume();
        this.bot.chat('[Guardian] Autonomous protection resumed.');
        break;
      case 'follow': {
        const target = args[0];
        if (!target) {
          this.bot.chat('[Guardian] Usage: !guard follow <player>');
          return;
        }
        this.guardian && this.guardian.followPlayer && this.guardian.followPlayer(target);
        this.bot.chat(`[Guardian] Escort requested for ${target}.`);
        break;
      }
      case 'stop':
        this.guardian && this.guardian.stopCurrentTask && this.guardian.stopCurrentTask();
        this.bot.chat('[Guardian] Current escort task stopped.');
        break;
      case 'alert':
        this.guardian && this.guardian.alert && this.guardian.alert();
        this.bot.chat('[Guardian] Alert summary requested.');
        break;
      case 'settings':
        this.bot.chat(`[Guardian] Host: ${this.config.server.host}, Version: ${this.config.server.version}, Auth: ${this.config.server.auth}`);
        break;
      default:
        this.bot.chat(help.join(' '));
        break;
    }

    this.logger && this.logger.info('Command processed', { username, command, args });
  }
}

module.exports = { CommandHandler };
