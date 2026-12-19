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

  // Load verified mineflayer plugins (pathfinder, collectblock, tool, pvp, auto-eat, trailblazer, builder, ender). Broken ones are skipped.
  try {
    const { loadPlugins } = require('./plugins');
    await loadPlugins(bot);
  } catch (e) {
    console.error('Plugin loading failed:', e);
  }

  // Display bridge (port 8080 /ws, prismarine-viewer proxy, cloudflared tunnel).
  try {
    const displayBridge = require('./display-bridge');
    displayBridge.init(bot);
  } catch (e) {
    console.error('Display bridge failed to initialize:', e);
  }

  // Reflexes (auto-eat, auto-equip, low-health retreat, hazard avoidance,
  // respawn drop collection, reconnect on kick) and status logging.
  try {
    const { initReflexes } = require('./reflexes');
    const { logStatus } = require('./status');
    const reconnect = async () => {
      const { loadConfig: lc } = require('./src/config');
      const { connectBot: cb } = require('./src/connection');
      const { createRegistry: cr } = require('./src/hostileRegistry');
      const cfgPath = process.env.CONFIG_PATH || path.join(__dirname, 'config.json');
      const cfg = lc(cfgPath);
      const reg = cr();
      const b = await cb(cfg, { logger, registry: reg });
      if (!b) throw new Error('reconnect failed');
      return b;
    };
    initReflexes(bot, { reconnect });
    logStatus(bot);
  } catch (e) {
    console.error('reflexes/status init error:', e);
  }

  // periodic status logging (compact status after every action)
  try {
    const { logStatus } = require('./status');
    setInterval(() => { try { logStatus(bot); } catch (e) {} }, 5000);
  } catch (e) {}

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
