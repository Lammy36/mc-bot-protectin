'use strict';

// Compact status string, logged after every action.

function getEntities(bot) {
  if (!bot || !bot.entities) return [];
  if (typeof bot.entities.values === 'function') return Array.from(bot.entities.values());
  if (Array.isArray(bot.entities)) return bot.entities;
  return Object.values(bot.entities || {});
}

function isHostileName(n) {
  return ['zombie', 'creeper', 'spider', 'skeleton', 'drowned', 'witch', 'phantom', 'slime', 'magma_cube', 'ghast', 'enderman', 'shulker', 'illager', 'piglin', 'blazed', 'witherskeleton', 'evoker', 'husk', 'stray'].indexOf(n) >= 0;
}

function inventorySummary(bot) {
  const out = [];
  if (!bot || !bot.inventory || !bot.inventory.slots) return out;
  for (const s of bot.inventory.slots) {
    if (s && s.name) out.push(s.name + 'x' + (s.count || 1));
  }
  return out;
}

function nearbyHostiles(bot, radius) {
  const me = bot && bot.entity ? bot.entity.position : null;
  const names = [];
  if (!me) return names;
  for (const e of getEntities(bot)) {
    if (!e || !e.position) continue;
    if (!isHostileName(e.name) && !isHostileName(e.type)) continue;
    let d;
    try { d = me.distanceTo(e.position); } catch (_) { continue; }
    if (d <= (radius || 16)) names.push(e.name || e.type || '?');
  }
  return names;
}

function statusText(bot) {
  let health = '?', food = '?', pos = 'none', dim = '?', inv = [], nearby = [];
  try { health = bot.health; } catch (_) {}
  try { food = bot.food; } catch (_) {}
  if (bot && bot.entity && bot.entity.position) {
    const p = bot.entity.position;
    pos = '(' + Math.round(p.x) + ',' + Math.round(p.y) + ',' + Math.round(p.z) + ')';
    dim = (bot.entity.dimension || (bot.dimension ? 'dim' : '?'));
  }
  inv = inventorySummary(bot);
  nearby = nearbyHostiles(bot, 16);
  let lastError = '—';
  return 'STATUS health=' + health + ' food=' + food + ' pos=' + pos + ' dim=' + dim +
    ' inv=[' + inv.join(',') + '] nearby=[' + nearby.join(',') + '] lastError=' + lastError;
}

function logStatus(bot) {
  console.log(statusText(bot));
}

module.exports = { statusText, logStatus };
