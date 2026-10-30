const { scoreThreat } = require('./threatAssessment');

class ThreatManager {
  constructor({ logger, config }) {
    this.logger = logger;
    this.config = config;
    this.state = new Map();
  }

  ensurePlayer(name) {
    if (!this.state.has(name)) {
      this.state.set(name, {
        name,
        threatLevel: 'SAFE',
        threats: [],
        lastSeen: Date.now(),
        distance: Infinity,
        dangerScore: 0
      });
    }
    return this.state.get(name);
  }

  updatePlayerState(name, payload = {}) {
    const player = this.ensurePlayer(name);
    Object.assign(player, payload, { lastSeen: Date.now() });
    return player;
  }

  evaluateThreats(name, threats = [], playerInfo = {}) {
    const state = this.ensurePlayer(name);
    const active = threats.filter((entry) => entry && entry.classification && entry.classification.level !== 'UNKNOWN');
    const danger = active.length ? active.reduce((best, item) => {
      const itemDistance = typeof item.distance === 'number' ? item.distance : Infinity;
      if (!best || itemDistance < best.distance) return item;
      return best;
    }, null) : null;

    let level = 'SAFE';
    if (danger) {
      const threatScore = scoreThreat({
        distance: danger.distance,
        playerHealth: playerInfo.health ?? 20,
        threatCount: active.length,
        isAttacking: false,
        escapeRoute: true
      });
      level = threatScore.level;
      state.dangerScore = threatScore.score;
    } else {
      state.dangerScore = 0;
    }

    state.threats = active;
    state.threatLevel = level;
    state.distance = danger ? danger.distance : Infinity;
    this.logger && this.logger.debug('Threat evaluation complete', { name, level, threatCount: active.length });
    return state;
  }

  getPriorityTargets() {
    return [...this.state.values()].sort((a, b) => {
      const order = ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW', 'SAFE'];
      const aIndex = order.indexOf(a.threatLevel || 'SAFE');
      const bIndex = order.indexOf(b.threatLevel || 'SAFE');
      return bIndex - aIndex;
    });
  }
}

module.exports = { ThreatManager };
