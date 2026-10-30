const fs = require('node:fs');
const path = require('node:path');

const DEFAULT_CONFIG = {
  server: {
    host: 'localhost',
    port: 25565,
    username: 'GuardianBot',
    version: '1.21.11',
    auth: 'offline'
  },
  guardian: {
    enabled: true,
    protectAllPlayers: true,
    detectionRadius: 32,
    criticalDistance: 6,
    warningCooldown: 10000,
    reassessmentInterval: 1000,
    followDistance: 3,
    maxThreatsPerPlayer: 4,
    evacuationThreshold: 60
  },
  navigation: {
    enabled: true,
    avoidLava: true,
    avoidDangerousDrops: true,
    allowBlockBreaking: false,
    allowBlockPlacement: false
  },
  shelter: {
    enabled: false,
    materials: ['cobblestone', 'oak_planks'],
    maxRadius: 3
  },
  permissions: {
    administrators: []
  },
  reconnect: {
    enabled: true,
    initialDelay: 5000,
    maximumDelay: 60000,
    maxAttempts: 10
  }
};

function mergeConfig(base, override) {
  const result = structuredClone(base);
  for (const [key, value] of Object.entries(override || {})) {
    if (value && typeof value === 'object' && !Array.isArray(value) && typeof result[key] === 'object') {
      result[key] = mergeConfig(result[key], value);
    } else {
      result[key] = value;
    }
  }
  return result;
}

function validateConfig(config) {
  const merged = mergeConfig(DEFAULT_CONFIG, config || {});

  if (!merged.server || !merged.server.host) {
    throw new Error('Configuration error: server.host is required.');
  }
  if (!Number.isInteger(merged.server.port) || merged.server.port <= 0 || merged.server.port > 65535) {
    throw new Error('Configuration error: server.port must be an integer between 1 and 65535.');
  }
  if (!merged.server.username) {
    throw new Error('Configuration error: server.username is required.');
  }
  if (!['offline', 'microsoft', 'mojang'].includes(merged.server.auth)) {
    throw new Error('Configuration error: server.auth must be offline, microsoft, or mojang.');
  }
  if (merged.guardian.detectionRadius <= 0) {
    throw new Error('Configuration error: guardian.detectionRadius must be greater than zero.');
  }
  if (merged.guardian.warningCooldown < 0) {
    throw new Error('Configuration error: guardian.warningCooldown must not be negative.');
  }
  if (merged.reconnect.initialDelay < 0 || merged.reconnect.maximumDelay < 0) {
    throw new Error('Configuration error: reconnect delays must not be negative.');
  }
  return merged;
}

function loadConfig(configPath) {
  const resolvedPath = path.resolve(configPath || './config.json');
  if (!fs.existsSync(resolvedPath)) {
    throw new Error(`Configuration file not found: ${resolvedPath}`);
  }

  const raw = fs.readFileSync(resolvedPath, 'utf8');
  const parsed = JSON.parse(raw);
  return validateConfig(parsed);
}

module.exports = { DEFAULT_CONFIG, validateConfig, loadConfig };
