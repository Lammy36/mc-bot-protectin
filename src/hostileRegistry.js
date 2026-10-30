const HOSTILE_BASE = {
  zombie: { level: 'HOSTILE', category: 'overworld' },
  husk: { level: 'HOSTILE', category: 'overworld' },
  drowned: { level: 'HOSTILE', category: 'overworld' },
  skeleton: { level: 'HOSTILE', category: 'overworld' },
  stray: { level: 'HOSTILE', category: 'overworld' },
  bogged: { level: 'HOSTILE', category: 'overworld' },
  creeper: { level: 'HOSTILE', category: 'overworld' },
  spider: { level: 'HOSTILE', category: 'overworld' },
  cave_spider: { level: 'HOSTILE', category: 'overworld' },
  witch: { level: 'HOSTILE', category: 'overworld' },
  phantom: { level: 'HOSTILE', category: 'overworld' },
  slime: { level: 'HOSTILE', category: 'overworld' },
  silverfish: { level: 'HOSTILE', category: 'overworld' },
  endermite: { level: 'HOSTILE', category: 'overworld' },
  pillager: { level: 'HOSTILE', category: 'overworld' },
  vindicator: { level: 'HOSTILE', category: 'overworld' },
  evoker: { level: 'HOSTILE', category: 'overworld' },
  vex: { level: 'HOSTILE', category: 'overworld' },
  ravager: { level: 'HOSTILE', category: 'overworld' },
  guardian: { level: 'HOSTILE', category: 'overworld' },
  elder_guardian: { level: 'HOSTILE', category: 'overworld' },
  warden: { level: 'HOSTILE', category: 'overworld' },
  blaze: { level: 'HOSTILE', category: 'nether' },
  ghast: { level: 'HOSTILE', category: 'nether' },
  wither_skeleton: { level: 'HOSTILE', category: 'nether' },
  hoglin: { level: 'HOSTILE', category: 'nether' },
  zoglin: { level: 'HOSTILE', category: 'nether' },
  magma_cube: { level: 'HOSTILE', category: 'nether' },
  piglin_brute: { level: 'HOSTILE', category: 'nether' },
  enderman: { level: 'CONDITIONAL', category: 'end' },
  shulker: { level: 'HOSTILE', category: 'end' },
  ender_dragon: { level: 'HOSTILE', category: 'end' },
  wither: { level: 'HOSTILE', category: 'boss' },
  piglin: { level: 'CONDITIONAL', category: 'nether' },
  zombified_piglin: { level: 'CONDITIONAL', category: 'nether' },
  bee: { level: 'CONDITIONAL', category: 'overworld' },
  wolf: { level: 'CONDITIONAL', category: 'overworld' },
  polar_bear: { level: 'CONDITIONAL', category: 'overworld' }
};

function createRegistry(customMap = {}) {
  const registry = new Map();
  const combined = { ...HOSTILE_BASE, ...customMap };

  for (const [key, value] of Object.entries(combined)) {
    registry.set(String(key).toLowerCase(), {
      type: key,
      ...value,
      level: value.level || 'UNKNOWN'
    });
  }

  return {
    registry,
    totalCount: registry.size,
    get(type) {
      return registry.get(String(type).toLowerCase());
    }
  };
}

function classifyEntity(entity, registry, dimension = 'overworld') {
  if (!entity || !entity.type && !entity.name) {
    return { level: 'UNKNOWN', reason: 'No reliable entity identity' };
  }

  const type = String(entity.type || entity.name || '').toLowerCase();
  const match = registry.get(type);

  if (match) {
    return { ...match, entityType: type, dimension };
  }

  const fallbackName = String(entity.name || '').toLowerCase();
  if (fallbackName) {
    return {
      level: 'UNKNOWN',
      category: dimension,
      type: fallbackName,
      reason: 'Unrecognized entity; logged for future configuration'
    };
  }

  return {
    level: 'UNKNOWN',
    category: dimension,
    type: 'unknown',
    reason: 'No usable entity metadata available'
  };
}

module.exports = { HOSTILE_BASE, createRegistry, classifyEntity };
