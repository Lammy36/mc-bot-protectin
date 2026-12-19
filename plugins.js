'use strict';

// Loads the verified mineflayer plugins onto a connected bot.
// Broken/unsupported ones are skipped with a log line (do not crash).

const log = (...args) => {
  console.log('[plugins]', ...args);
};

// name -> function that returns the plugin function for that package
const PLUGIN_GETTERS = {
  'mineflayer-pathfinder': (m) => (m && m.pathfinder) || null,
  'mineflayer-collectblock': (m) => (m && m.plugin) || null,
  'mineflayer-tool': (m) => (m && m.plugin) || null,
  'mineflayer-pvp': (m) => (m && m.plugin) || null,
  'mineflayer-auto-eat': (m) => (m && m.loader) || null,
  'mineflayer-trailblazer': (m) => (m && m.plugin) || null,
  'mineflayer-builder': (m) => (m && m.builder) || null,
  '@nxg-org/mineflayer-ender': (m) => (m && m.default) || null,
  '@miner-org/mineflayer-baritone': (m) => (m && m.loader) || null,
  // mineflayer-statemachine: no single plugin function found; skip.
  // mineflayer-armor-manager: broken (dist missing); skip.
};

const SKIPPED = [
  'mineflayer-statemachine',
  'mineflayer-armor-manager',
];

function tryRequire(name) {
  try {
    return require(name);
  } catch (e) {
    return null;
  }
}

async function loadPlugins(bot) {
  if (!bot || typeof bot.loadPlugin !== 'function') return;
  for (const name of Object.keys(PLUGIN_GETTERS)) {
    const mod = tryRequire(name);
    if (!mod) {
      log('SKIP (cannot require)', name);
      continue;
    }
    const get = PLUGIN_GETTERS[name];
    let plugin = null;
    try { plugin = get(mod); } catch (e) { plugin = null; }
    if (typeof plugin !== 'function') {
      log('SKIP (no plugin function for)', name);
      continue;
    }
    try {
      bot.loadPlugin(plugin);
      log('LOADED', name);
    } catch (e) {
      log('FAILED', name, String(e && e.message ? e.message : e));
    }
  }
  for (const name of SKIPPED) {
    log('SKIP (known broken/unsupported)', name);
  }
}

module.exports = { loadPlugins };
