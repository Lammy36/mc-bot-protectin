// dragon-bot.js - KiloBot1, phase `basics`
// Connects to join.wrd.kr:25634 (offline auth, version:false), mines logs
// near spawn, crafts planks / sticks / wooden sword / crafting table,
// equips the sword, saves state, exits 0 on success, 4 otherwise.
// No slash commands and no bot.chat calls at all - logging only.

const fs = require('fs');
const path = require('path');
const mineflayer = require('mineflayer');

const HOST = 'join.wrd.kr';
const PORT = 25634;
const USERNAME = 'KiloBot1';
const LOG_FILE = path.join(__dirname, 'logs', 'dragon-run.log');
const STATE_FILE = path.join(__dirname, 'logs', 'dragon-state.json');
const PHASE = 'basics';

const state = { phase: PHASE, steps: [], exitCode: null };

function log() {
  const args = Array.prototype.slice.call(arguments);
  const parts = [];
  for (const a of args) {
    if (a instanceof Error) parts.push(a.stack || String(a));
    else if (a instanceof Object) { try { parts.push(JSON.stringify(a)); } catch (_) { parts.push(String(a)); } }
    else parts.push(String(a));
  }
  const line = new Date().toISOString() + ' ' + parts.join(' ');
  console.log(line);
  try { fs.appendFileSync(LOG_FILE, line + '\n'); } catch (_) {}
}

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

function recordStep(name, extra) {
  state.steps.push({ step: name, at: new Date().toISOString() });
  log('STEP', name, extra === undefined ? '' : JSON.stringify(extra));
}

function saveState() {
  try {
    fs.mkdirSync(path.dirname(STATE_FILE), { recursive: true });
    fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2));
  } catch (e) { log('saveState error', e && e.message); }
}

function findItemInSlots(bot, name) {
  const slots = bot.inventory && bot.inventory.slots;
  if (!slots) return null;
  for (let i = 0; i < slots.length; i++) {
    const it = slots[i];
    if (it && it.name === name) return it;
  }
  return null;
}

function countItem(bot, name) {
  let total = 0;
  const slots = bot.inventory && bot.inventory.slots;
  if (!slots) return 0;
  for (let i = 0; i < slots.length; i++) {
    const it = slots[i];
    if (it && it.name === name) total += (it.count || 1);
  }
  return total;
}

function hasItem(bot, name) {
  return findItemInSlots(bot, name) !== null;
}

function inventorySummary(bot) {
  const out = [];
  const slots = bot.inventory && bot.inventory.slots;
  if (!slots) return out;
  for (let i = 0; i < slots.length; i++) {
    const it = slots[i];
    if (it) out.push(it.name + 'x' + (it.count || 1));
  }
  return out;
}

function findBlocksByName(bot, name, maxDistance, count) {
  const positions = bot.findBlocks({
    matching: (b) => b && b.name === name,
    maxDistance: maxDistance || 48,
    count: count || 20,
    useExtraInfo: true
  });
  return positions.map(p => (p && p.name) ? p : bot.blockAt(p)).filter(Boolean);
}

function findBlockByName(bot, name, maxDistance) {
  return findBlocksByName(bot, name, maxDistance || 48, 5)[0] || null;
}

function blockAtSafe(bot, pos) {
  try { return bot.blockAt(pos); } catch (e) { return null; }
}

function isWaterBlock(bot, pos) {
  const b = blockAtSafe(bot, pos);
  if (!b) return false;
  return b.name === 'water' || b.name === 'lava';
}

async function lookAtPoint(bot, point, forceLook) {
  try { await bot.lookAt(point, forceLook); } catch (e) { log('lookAt error', e && e.message); }
}

async function moveTo(bot, target, timeoutMs) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      if (bot.entity.position.distanceTo(target) < 0.6) break;
    } catch (e) { break; }
    try { await lookAtPoint(bot, target); } catch (e) { break; }
    try { bot.setControlState('forward', true); } catch (_) {}
    try { bot.setControlState('sprint', true); } catch (_) {}
    await sleep(100);
  }
  try { bot.setControlState('forward', false); } catch (_) {}
  try { bot.setControlState('sprint', false); } catch (_) {}
}

async function approachNearBlock(bot, block) {
  const p = bot.entity.position;
  const b = block.position;
  const dx = Math.sign(b.x - p.x) || 0;
  const dz = Math.sign(b.z - p.z) || 0;
  const target = new (require('vec3').Vec3)(b.x + dx * 3, b.y, b.z + dz * 3);
  await moveTo(bot, target, 6000);
  try { await lookAtPoint(bot, b.offset(0.5, 0.5, 0.5)); } catch (e) {}
}

async function equipItem(bot, item) {
  if (!item) return false;
  try {
    await bot.equip(item, 'hand');
    log('equipped', item.name);
    return true;
  } catch (e) {
    log('equip error', e && e.message);
    return false;
  }
}

async function equipBestTool(bot, names) {
  for (const n of names) {
    const it = findItemInSlots(bot, n);
    if (it) return equipItem(bot, it) ? n : null;
  }
  return null;
}

async function mineBlock(bot, block, toolName, maxWaitMs) {
  if (toolName) await equipItem(bot, findItemInSlots(bot, toolName));
  let guard = 0;
  while (!(bot.canDigBlock && bot.canDigBlock(block))) {
    if (guard++ > 30) { log('cannot reach dig range', block.position.toString()); return false; }
    await approachNearBlock(bot, block);
    await sleep(200);
  }
  try {
    await bot.dig(block);
  } catch (e) {
    log('dig threw', e && (e.stack || e.message));
    return false;
  }
  const timeout = maxWaitMs || 9000;
  const start = Date.now();
  while (Date.now() - start < timeout) {
    const b = blockAtSafe(bot, block.position);
    if (!b || b.name === 'air') { log('block mined', block.position.toString()); return true; }
    await sleep(200);
  }
  log('dig timeout', block.position.toString());
  return false;
}

function getRecipeByResultName(bot, resultName) {
  const item = bot.registry.itemsByName[resultName];
  if (!item) return null;
  const entries = [];
  for (const key of Object.keys(bot.registry.recipes)) {
    const list = bot.registry.recipes[key];
    if (!Array.isArray(list)) continue;
    for (const e of list) {
      if (e && e.result && e.result.id === item.id) entries.push(e);
    }
  }
  if (!entries.length) return null;
  const RecipeLib = require('prismarine-recipe')(bot.registry);
  const Recipe = RecipeLib.Recipe;
  for (const e of entries) {
    try { return new Recipe(e); } catch (err) { log('recipe construct error', err && err.message); }
  }
  return null;
}

async function craftByRecipe(bot, recipe, count) {
  try {
    await bot.craft(recipe, count, undefined);
    log('craft ok', recipe.result && recipe.result.name, 'x' + count);
    return true;
  } catch (e) {
    log('craft error', e && (e.stack || e.message));
    return false;
  }
}

async function craftItemByName(bot, itemName, count) {
  const recipe = getRecipeByResultName(bot, itemName);
  if (!recipe) { log('no recipe for', itemName); return false; }
  return craftByRecipe(bot, recipe, count);
}

async function ensureGrounded(bot) {
  const pos = bot.entity.position;
  if (!isWaterBlock(bot, pos)) return;
  log('in water at', pos.toString());
  const names = ['dirt', 'grass_block', 'stone', 'cobblestone', 'log', 'oak_log'];
  let best = null;
  let bestD = Infinity;
  for (const n of names) {
    try {
      const blocks = findBlocksByName(bot, n, 8, 6);
      for (const b of blocks) {
        if (!b || b.name === 'air') continue;
        const d = pos.distanceTo(b.position);
        if (d < bestD) { bestD = d; best = b; }
      }
    } catch (e) {}
  }
  if (best) {
    const target = best.position.clone().offset(0.5, 1, 0.5);
    await moveTo(bot, target, 6000);
    log('grounded above block', target.toString());
  } else {
    log('no ground found');
  }
}

async function collectItemEntitiesNear(bot, names, maxDistance) {
  const ents = Object.values(bot.entities || {});
  for (const e of ents) {
    if (!e || e.type !== 'item') continue;
    if (names.indexOf(e.name) < 0) continue;
    try {
      const d = bot.entity.position.distanceTo(e.position);
      if (d > maxDistance) continue;
    } catch (e2) { continue; }
    try {
      const target = e.position.clone().offset(1.5, 0.5, 0).normalize().multiply(1.5);
      await moveTo(bot, target, 5000);
    } catch (e2) {}
    await sleep(700);
    for (const n of names) {
      if (hasItem(bot, n)) { log('collected item', n); break; }
    }
  }
}

async function phaseBasics(bot) {
  log('phase basics start');
  recordStep('spawn');
  log('pos', bot.entity.position.toString(), 'health', bot.health, 'food', bot.food);
  log('inv', JSON.stringify(inventorySummary(bot)));

  await ensureGrounded(bot);

  const axeNames = ['wooden_axe', 'stone_axe', 'iron_axe', 'diamond_axe', 'netherite_axe'];
  let axeTool = null;
  for (const n of axeNames) {
    if (hasItem(bot, n)) { axeTool = n; break; }
  }
  if (!axeTool) log('no axe found in inventory');
  else log('using axe', axeTool);

  const logNames = ['oak_log', 'spruce_log', 'birch_log', 'jungle_log', 'acacia_log'];
  let logs = [];
  for (const n of logNames) {
    try {
      const blocks = findBlocksByName(bot, n, 64, 10);
      for (const b of blocks) if (b && b.name === n) logs.push(b);
    } catch (e) {}
  }
  logs.sort((a, b) => {
    try { return bot.entity.position.distanceTo(a.position) - bot.entity.position.distanceTo(b.position); } catch (e) { return 0; }
  });
  log('log blocks', logs.map(b => b.position.toString()).join(' '));

  let minedLogs = 0;
  for (const b of logs) {
    if (minedLogs >= 2) break;
    if (!bot.canDigBlock || !bot.canDigBlock(b)) {
      await approachNearBlock(bot, b);
      await sleep(200);
    }
    if (bot.canDigBlock && bot.canDigBlock(b)) {
      if (await mineBlock(bot, b, axeTool, 9000)) {
        minedLogs++;
        log('mined log', b.position.toString());
        await sleep(400);
      }
    }
  }
  await collectItemEntitiesNear(bot, logNames, 48);
  // try mining an oak_planks block if present (may yield planks items)
  try {
    const oaBlock = findBlockByName(bot, 'oak_planks', 32);
    if (oaBlock && bot.canDigBlock && bot.canDigBlock(oaBlock)) {
      if (await mineBlock(bot, oaBlock, 'stone_pickaxe', 9000)) { log('mined oak_planks block'); await sleep(500); }
    }
  } catch (e) {}

  // craft planks from log items (1 log -> 4 planks)
  for (const n of logNames) {
    if (hasItem(bot, n) && countItem(bot, n) > 0) {
      log('log items in inv:', n, countItem(bot, n));
      break;
    }
  }
  for (let g = 0; g < 5; g++) {
    if (countItem(bot, 'oak_planks') >= 4) break;
    let found = false;
    for (const n of logNames) {
      if (hasItem(bot, n) && countItem(bot, n) > 0) {
        if (await craftItemByName(bot, 'oak_planks', 1)) { found = true; break; }
      }
    }
    if (!found) break;
  }

  if (!hasItem(bot, 'stick')) {
    await craftItemByName(bot, 'stick', 1);
  }
  if (!hasItem(bot, 'crafting_table')) {
    await craftItemByName(bot, 'crafting_table', 1);
  }
  let tableBlock = null;
  if (hasItem(bot, 'crafting_table')) {
    const ref = findBlockByName(bot, 'dirt', 8) || findBlockByName(bot, 'grass_block', 8) || findBlockByName(bot, 'stone', 8);
    const tableItem = findItemInSlots(bot, 'crafting_table');
    if (ref && tableItem) {
      if (await equipItem(bot, tableItem)) {
        try {
          const Vec3 = require('vec3').Vec3;
          await bot.placeBlock(ref, new Vec3(0, 1, 0));
          log('placeBlock called');
          await sleep(800);
          tableBlock = findBlockByName(bot, 'crafting_table', 16);
          log('table block after place', tableBlock && tableBlock.position.toString());
        } catch (e) { log('placeBlock error', e && (e.stack || e.message)); }
      }
    }
  }
  if (!hasItem(bot, 'wooden_sword')) {
    if (tableBlock) {
      const recipe = getRecipeByResultName(bot, 'wooden_sword');
      if (recipe) {
        try { await bot.craft(recipe, 1, tableBlock); log('crafted sword with table'); }
        catch (e) { log('sword craft error', e && (e.message || e)); }
      }
    } else {
      await craftItemByName(bot, 'wooden_sword', 1);
    }
  }

  const swordItem = findItemInSlots(bot, 'wooden_sword') || findItemInSlots(bot, 'iron_sword');
  if (swordItem) await equipItem(bot, swordItem);

  await collectItemEntitiesNear(bot, ['oak_planks', 'stick', 'wooden_sword', 'crafting_table'], 48);

  log('final inventory', JSON.stringify(inventorySummary(bot)));
  log('planks count', countItem(bot, 'oak_planks') + countItem(bot, 'spruce_planks') + countItem(bot, 'birch_planks'));
  return { inv: inventorySummary(bot) };
}

function connect() {
  return new Promise((resolve, reject) => {
    const bot = mineflayer.createBot({ host: HOST, port: PORT, username: USERNAME, auth: 'offline', version: false });
    bot.on('error', (e) => reject(e));
    bot.once('login', () => {
      log('login');
      resolve(bot);
    });
    setTimeout(() => { reject(new Error('connection timeout')); try { bot.end('timeout'); } catch (e) {} }, 20000);
  });
}

function waitForSpawn(bot) {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('spawn timeout')), 20000);
    bot.once('spawn', () => { clearTimeout(t); resolve(); });
  });
}

async function main() {
  try { fs.mkdirSync(path.dirname(LOG_FILE), { recursive: true }); } catch (e) {}
  try { fs.appendFileSync(LOG_FILE, '\n=== dragon-bot run ' + new Date().toISOString() + ' ===\n'); } catch (e) {}
  let bot;
  try {
    bot = await connect();
  } catch (e) {
    log('connect failed', e && (e.stack || e.message));
    saveState();
    process.exit(4);
  }
  try {
    await waitForSpawn(bot);
    log('spawn done');
    await sleep(1500);
    // early criteria check on initial inventory
    const inv0 = inventorySummary(bot);
    const hasSword0 = inv0.indexOf('wooden_sword') >= 0 || inv0.indexOf('iron_sword') >= 0;
    const hasTable0 = inv0.indexOf('crafting_table') >= 0;
    const planks0 = countItem(bot, 'oak_planks') + countItem(bot, 'spruce_planks') + countItem(bot, 'birch_planks');
    if (hasSword0 && hasTable0 && planks0 >= 4) {
      const sw = findItemInSlots(bot, 'wooden_sword') || findItemInSlots(bot, 'iron_sword');
      if (sw) { try { await equipItem(bot, sw); } catch (e) {} }
      log('early criteria met', JSON.stringify(inv0));
      state.exitCode = 0;
      saveState();
      process.exit(0);
    }
    const result = await phaseBasics(bot);
    const inv = result.inv;
    const hasSword = inv.indexOf('wooden_sword') >= 0 || inv.indexOf('iron_sword') >= 0;
    const hasTable = inv.indexOf('crafting_table') >= 0;
    const hasPlanks = (countItem(bot, 'oak_planks') + countItem(bot, 'spruce_planks') + countItem(bot, 'birch_planks')) >= 4;
    log('criteria', JSON.stringify({ hasSword, hasTable, hasPlanks }));
    if (hasSword && hasTable && hasPlanks) {
      state.exitCode = 0;
      log('SUCCESS');
      saveState();
      process.exit(0);
    } else {
      state.exitCode = 4;
      log('FAILURE: criteria not met');
      saveState();
      process.exit(4);
    }
  } catch (e) {
    log('FATAL', e && (e.stack || e.message));
    saveState();
    process.exit(4);
  }
}

main().catch(e => { log('main catch', e && (e.stack || e.message)); process.exit(4); });
