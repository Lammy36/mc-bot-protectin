class EntityDetector {
  constructor({ registry, logger }) {
    this.registry = registry;
    this.logger = logger;
    this.unknownEntities = new Map();
  }

  classify(entity, dimension = 'overworld') {
    const classification = this.registry.get(entity && (entity.type || entity.name));
    if (classification) {
      return { ...classification, dimension, entityType: classification.type || entity.type || entity.name };
    }

    const key = String((entity && (entity.type || entity.name)) || 'unknown').toLowerCase();
    if (key !== 'unknown') {
      this.unknownEntities.set(key, { key, dimension, entity });
      this.logger && this.logger.warn('Unknown hostile classification encountered', { key, dimension });
    }

    return {
      level: 'UNKNOWN',
      category: dimension,
      type: key,
      reason: 'Entity is not recognized in the hostile registry.'
    };
  }

  getNearbyThreats(bot, radius = 32, dimension = 'overworld') {
    const threats = [];
    if (!bot || !bot.entities) return threats;

    for (const entity of Object.values(bot.entities)) {
      if (!entity || !entity.type || entity === bot.entity) continue;
      const distance = bot.entity && bot.entity.position
        ? entity.position.distanceTo(bot.entity.position)
        : Number.POSITIVE_INFINITY;

      if (distance <= radius) {
        const classification = this.classify(entity, dimension);
        threats.push({
          entity,
          type: entity.type,
          classification,
          distance,
          dimension
        });
      }
    }

    return threats;
  }
}

module.exports = { EntityDetector };
