'use strict';

// Reflex behaviors for the KiloBot1 mineflayer bot:
// auto-eat, auto-equip best armor/weapon, low-health retreat/heal,
// lava/void/drowning avoidance, respawn drop collection, reconnect on kick.

const FOOD_NAMES = ['cooked_beef', 'beef', 'porkchop', 'chicken', 'salmon', 'apple', 'golden_apple', 'cooked_salmon', 'baked_cod', 'raw_cod', 'raw_chicken', 'mutton', 'rotten_chicken'];
const HOSTILE_NAMES = ['zombie', 'creeper', 'spider', 'skeleton', 'drowned', 'witch', 'phantom', 'slime', 'magma_cube', 'ghast', 'enderman', 'shulker', 'illager', 'piglin', 'blazed', 'witherskeleton', 'evoker', 'husk', 'stray'];
const ARMOR_PREFS = ['netherite_helmet', 'netherite_chestplate', 'netherite_leggings', 'netherite_boots', 'diamond_helmet', 'diamond_chestplate', 'diamond_leggings', 'diamond_boots', 'iron_helmet', 'iron_chestplate', 'iron_leggings', 'iron_boots', 'leather_helmet', 'leather_chestplate', 'leather_leggings', 'leather_boots'];
const SWORD_ORDER = ['netherite_sword', 'diamond_sword', 'iron_sword', 'wooden_sword', 'stone_sword'];
const GROUND_NAMES = ['grass_block', 'dirt', 'stone', 'cobblestone', 'sand', 'log', 'oak_log'];

function log(tag, msg) {
  console.log(tag + ': ' + (msg === undefined || msg === null ? '' : String(msg)));
}

function sleep(ms) { return new Promise((r) => setTimeout(r, ms)); }

function findItemInSlots(bot, name) {
  if (!bot || !bot.inventory || !bot.inventory.slots) return null;
  for (const s of bot.inventory.slots) {
    if (s && s.name === name) return s;
  }
  return null;
}

function findFoodItem(bot) {
  for (const n of FOOD_NAMES) {
    const it = findItemInSlots(bot, n);
    if (it) return it;
  }
  return null;
}

function getEntities(bot) {
  if (!bot || !bot.entities) return [];
  if (typeof bot.entities.values === 'function') return Array.from(bot.entities.values());
  if (Array.isArray(bot.entities)) return bot.entities;
  return Object.values(bot.entities || {});
}

function isHostileName(n) {
  return HOSTILE_NAMES.indexOf(n) >= 0;
}

function findNearestHostile(bot, radius) {
  const me = bot && bot.entity ? bot.entity.position : null;
  if (!me) return null;
  let best = null;
  let bestD = Infinity;
  for (const e of getEntities(bot)) {
    if (!e || !e.position) continue;
    if (!isHostileName(e.name) && !isHostileName(e.type)) continue;
    let d;
    try { d = me.distanceTo(e.position); } catch (_) { continue; }
    if (d <= (radius || 16) && d < bestD) { best = e; bestD = d; }
  }
  return best;
}

function blockAtSafe(bot, pos) {
  try { return bot.blockAt ? bot.blockAt(pos) : null; } catch (_) { return null; }
}

function findNearestGround(bot, radius) {
  const names = GROUND_NAMES;
  try {
    const blocks = bot.findBlocks({
      matching: (b) => b && names.indexOf(b.name) >= 0,
      maxDistance: radius || 16,
      count: 20,
      useExtraInfo: true
    });
    if (Array.isArray(blocks) && blocks.length) return blocks[0];
  } catch (_) {}
  return null;
}

let Vec3Ctor = null;
function getVec3() {
  if (!Vec3Ctor) {
    // vec3 is available as a mineflayer dependency
    Vec3Ctor = require('vec3').Vec3;
  }
  return Vec3Ctor;
}

function targetVec3(x, y, z) {
  return new (getVec3())(x, y, z);
}

async function moveToAlt(bot, target, timeoutMs) {
  // Simple walk toward target: look at it, hold forward, until close or timeout.
  const start = Date.now();
  while (Date.now() - start < (timeoutMs || 5000)) {
    let close = false;
    try { close = bot.entity.position.distanceTo(target) < 0.6; } catch (_) { close = true; }
    if (close) break;
    try { await bot.lookAt(target); } catch (_) {}
    try { bot.setControlState('forward', true); } catch (_) {}
    try { bot.setControlState('sprint', true); } catch (_) {}
    await sleep(100);
  }
  try { bot.setControlState('forward', false); } catch (_) {}
  try { bot.setControlState('sprint', false); } catch (_) {}
}

function awayTarget(botPos, hostPos) {
  const dx = hostPos.x - botPos.x;
  const dy = hostPos.y - botPos.y;
  const dz = hostPos.z - botPos.z;
  const len = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
  return targetVec3(hostPos.x - (dx / len) * 6, hostPos.y, hostPos.z - (dz / len) * 6);
}

// ---- behaviors ----

async function autoEat(bot) {
  if (!bot || bot.food > 8) return;
  const f = findFoodItem(bot);
  if (!f) return;
  try {
    await bot.consume();
    log('REFLEX auto-eat', f.name);
  } catch (e) {
    log('REFLEX auto-eat failed', e && (e.message || e));
  }
}

const EQUIP_SLOT_FOR = { helmet: 'head', chestplate: 'torso', leggings: 'legs', boots: 'feet', sword: 'hand' };
const equippedSlots = new Set();

async function equipBest(bot) {
  // armor, best first
  for (const name of ARMOR_PREFS) {
    const it = findItemInSlots(bot, name);
    if (!it) continue;
    const parts = name.split('_');
    const slot = EQUIP_SLOT_FOR[parts[parts.length - 1]];
    if (!slot || equippedSlots.has(slot)) continue;
    try {
      await bot.equip(it, slot);
      equippedSlots.add(slot);
      log('REFLEX equip', name);
    } catch (e) {
      log('REFLEX equip failed', name, e && (e.message || e));
    }
  }
  // weapon
  for (const name of SWORD_ORDER) {
    const it = findItemInSlots(bot, name);
    if (!it) continue;
    if (equippedSlots.has('hand')) break;
    try {
      await bot.equip(it, 'hand');
      equippedSlots.add('hand');
      log('REFLEX equip', name);
    } catch (e) {
      log('REFLEX equip failed', name, e && (e.message || e));
    }
  }
}

async function lowHealthReflex(bot) {
  if (!bot || !bot.entity || bot.health >= 8) return;
  const h = findNearestHostile(bot, 16);
  if (h && h.position) {
    const t = awayTarget(bot.entity.position, h.position);
    await moveToAlt(bot, t, 3000);
  }
  // heal if food is low and available
  if (bot.food < 14) {
    const f = findFoodItem(bot);
    if (f) {
      try { await bot.consume(); log('REFLEX auto-eat', f.name); } catch (e) {}
    }
  }
}

async function avoidHazard(bot) {
  if (!bot || !bot.entity || !bot.entity.position) return;
  const pos = bot.entity.position;
  // void check
  if (pos.y < -64) {
    const g = findNearestGround(bot, 16);
    if (g && g.position) {
      const t = targetVec3(g.position.x, g.position.y + 1, g.position.z);
      await moveToAlt(bot, t, 5000);
    }
    return;
  }
  // lava / water at current position: step to nearest ground
  const b = blockAtSafe(bot, pos);
  if (b && (b.name === 'lava' || b.name === 'water')) {
    const g = findNearestGround(bot, 16);
    if (g && g.position) {
      const t = targetVec3(g.position.x, g.position.y + 1, g.position.z);
      await moveToAlt(bot, t, 5000);
    }
  }
}

async function collectDropsAt(bot, pos) {
  for (const e of getEntities(bot)) {
    if (!e || e.type !== 'item') continue;
    if (!e.position) continue;
    let d;
    try { d = pos.distanceTo(e.position); } catch (_) { continue; }
    if (d > 8) continue;
    if (findItemInSlots(bot, e.name)) continue;
    // walk near the dropped item
    const t = targetVec3(e.position.x + 1.5, e.position.y + 0.5, e.position.z);
    try { await moveToAlt(bot, t, 5000); } catch (_) {}
    await sleep(700);
    if (findItemInSlots(bot, e.name)) {
      log('COLLECT', e.name);
    }
  }
}

function initReflexes(bot, opts) {
  opts = opts || {};
  const reconnect = opts.reconnect;

  // reconnect on kick
  try {
    bot.on('kicked', async (reason) => {
      log('REFLEX', 'kicked: ' + String(reason));
      if (reconnect) {
        try {
          const nb = await reconnect();
          log('REFLEX reconnected to', nb && nb.username);
        } catch (e) {
          log('REFLEX reconnect failed', e && (e.message || e));
        }
      }
    });
  } catch (e) { log('kicked handler error', e && (e.message || e)); }

  // respawn drop collection
  try {
    let deathPos = null;
    bot.on('death', () => {
      try {
        if (bot.entity && bot.entity.position) deathPos = bot.entity.position.clone();
      } catch (_) {}
      if (deathPos) {
        setTimeout(() => {
          collectDropsAt(bot, deathPos).catch(() => {});
        }, 5000);
      }
    });
  } catch (e) { log('death handler error', e && (e.message || e)); }

  // auto-eat interval
  try { setInterval(() => { try { autoEat(bot); } catch (e) {} }, 5000); } catch (e) {}
  // auto-equip interval
  try { setInterval(() => { try { equipBest(bot); } catch (e) {} }, 3000); } catch (e) {}
  // low health interval
  try { setInterval(() => { try { lowHealthReflex(bot).catch(() => {}); } catch (e) {} }, 2000); } catch (e) {}
  // avoid hazard interval
  try { setInterval(() => { try { avoidHazard(bot).catch(() => {}); } catch (e) {} }, 2000); } catch (e) {}

  // try equipping right away
  setTimeout(() => { try { equipBest(bot); } catch (e) {} }, 3000);
}

module.exports = { initReflexes };
