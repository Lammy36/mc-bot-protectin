const path = require('node:path');
const { loadConfig } = require('./src/config');
const { createLogger } = require('./src/logger');
const { connectBot } = require('./src/connection');
const { GuardianController } = require('./src/guardianController');
const { CommandHandler } = require('./src/commandHandler');
const { createRegistry } = require('./src/hostileRegistry');

async function main() {
  const configPath = process.env.CONFIG_PATH || path.join(__dirname, 'config.json');
  const config = loadConfig(configPath);
  const logger = createLogger({
    level: 'INFO',
    filePath: path.join(__dirname, 'logs', 'guardian.log')
  });

  logger.info('Guardian bot startup initiated');
  logger.info(`Server: ${config.server.host}:${config.server.port}`);
  logger.info(`Username: ${config.server.username} | Version: ${config.server.version}`);

  const registry = createRegistry();
  const bot = await connectBot(config, { logger, registry });

  if (!bot) {
    logger.error('Connection failed; exiting.');
    process.exitCode = 1;
    return;
  }

  try {
    const displayBridge = require('./display-bridge');
    displayBridge.init(bot);
  } catch (e) {
    console.error('Display bridge failed to initialize:', e);
  }

  const guardian = new GuardianController({ bot, config, logger, registry });
  guardian.start();

  const commandHandler = new CommandHandler({ bot, guardian, config, logger });
  commandHandler.bind();

  logger.info('Startup summary complete');
  logger.info(`Protection features enabled: ${config.guardian.enabled}`);
  logger.info(`Loaded hostile classifications: ${registry.totalCount} entries`);
}

main().catch((error) => {
  console.error('Fatal error:', error);
  process.exitCode = 1;
});
