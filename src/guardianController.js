const { PlayerManager } = require('./playerManager');
const { EntityDetector } = require('./entityDetector');
const { ThreatManager } = require('./threatManager');
const { NotificationManager } = require('./notificationManager');
const { InventoryManager } = require('./inventoryManager');
const { Navigation } = require('./navigation');
const { EvacuationPlanner } = require('./evacuation');
const { ShelterSystem } = require('./shelter');

class GuardianController {
  constructor({ bot, config, logger, registry }) {
    this.bot = bot;
    this.config = config;
    this.logger = logger;
    this.registry = registry;
    this.players = new PlayerManager();
    this.entityDetector = new EntityDetector({ registry, logger });
    this.threatManager = new ThreatManager({ logger, config });
    this.notifications = new NotificationManager({ logger, cooldownMs: config.guardian.warningCooldown });
    this.inventory = new InventoryManager({ logger });
    this.navigation = new Navigation({ logger, config: config.navigation });
    this.evacuation = new EvacuationPlanner({ logger });
    this.shelter = new ShelterSystem({ logger, config });
    this.enabled = config.guardian.enabled;
    this.currentTarget = null;
    this._timer = null;
    this._summaries = new Set();
  }

  start() {
    if (!this.enabled) {
      this.logger.info('Guardian protection is disabled in config.');
      return;
    }

    this._timer = setInterval(() => this.scan(), this.config.guardian.reassessmentInterval || 1000);
    this.logger.info('Guardian loop started.');
  }

  enableProtection() {
    this.enabled = true;
    this.logger.info('Protection enabled.');
  }

  pause() {
    this.enabled = false;
    this.logger.warn('Protection paused.');
  }

  resume() {
    this.enabled = true;
    this.logger.info('Protection resumed.');
  }

  stopCurrentTask() {
    this.currentTarget = null;
    this.logger.info('Escort task stopped.');
  }

  followPlayer(username) {
    this.currentTarget = username;
    this.logger.info('Escort request accepted', { username });
  }

  alert() {
    const state = this.threatManager.getPriorityTargets();
    if (!state.length) {
      this.bot.chat('[Guardian] No active threats detected.');
      return;
    }

    const highest = state[0];
    this.bot.chat(`[Guardian] Highest priority player: ${highest.name} (${highest.threatLevel}).`);
  }

  scan() {
    if (!this.enabled || !this.bot) return;

    const visiblePlayers = Object.values(this.bot.players || {});
    for (const playerEntry of visiblePlayers) {
      const username = playerEntry && (playerEntry.username || playerEntry.name);
      if (!username || username === this.bot.username) continue;

      const player = {
        username,
        position: playerEntry.position,
        health: playerEntry.health ?? 20,
        dimension: this.bot.game && this.bot.game.dimension ? this.bot.game.dimension : 'overworld',
        distanceFromBot: playerEntry.position ? playerEntry.position.distanceTo(this.bot.entity.position) : Infinity
      };

      this.players.updatePlayer(player);
      const threats = this.entityDetector.getNearbyThreats(this.bot, this.config.guardian.detectionRadius, player.dimension);
      const activeThreats = threats.filter((entry) => entry.classification && entry.classification.level !== 'UNKNOWN');
      const state = this.threatManager.evaluateThreats(username, activeThreats, player);

      if (state.threatLevel !== 'SAFE') {
        const message = this.buildWarningMessage(username, state.threatLevel, activeThreats.length);
        this.notifications.send(username, message, { bot: this.bot, key: `warning:${username}` });
      }

      if (state.threatLevel === 'CRITICAL') {
        const plan = this.evacuation.plan(this.bot, this.players.getPlayer(username));
        this.navigation.planRoute(this.bot, plan.safePosition);
        if (this.config.shelter.enabled) {
          this.shelter.tryCreateShelter();
        }
      }
    }
  }

  buildWarningMessage(username, threatLevel, threatCount) {
    const base = `[Guardian] ${username}: `;
    if (threatLevel === 'CRITICAL') return `${base}Emergency! Leave the area immediately.`;
    if (threatLevel === 'HIGH') return `${base}Several hostile entities are nearby. Move toward safety.`;
    if (threatLevel === 'MEDIUM') return `${base}Hostile mob detected nearby. Keep moving.`;
    return `${base}Threat identified. Continue monitoring the area.`;
  }
}

module.exports = { GuardianController };
