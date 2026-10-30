const mineflayer = require('mineflayer');

function connectBot(config, { logger }) {
  const { host, port, username, auth, version } = config.server;

  return new Promise((resolve) => {
    const bot = mineflayer.createBot({
      host,
      port,
      username,
      auth,
      version
    });

    const timeout = setTimeout(() => {
      logger && logger.warn('Connection timeout reached.', { host, port, username, version });
      bot.end('timeout');
      resolve(null);
    }, 20000);

    bot.once('login', () => {
      clearTimeout(timeout);
      logger && logger.info('Connected to Minecraft server', { host, port, username, version });
      resolve(bot);
    });

    bot.once('error', (error) => {
      clearTimeout(timeout);
      logger && logger.error('Connection error', { host, port, error: String(error) });
      resolve(null);
    });

    bot.once('end', (reason) => {
      clearTimeout(timeout);
      logger && logger.warn('Bot disconnected from server', { reason });
    });
  });
}

module.exports = { connectBot };
