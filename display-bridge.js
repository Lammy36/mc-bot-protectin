'use strict';

// Read-only live display bridge for the Mineflayer bot.
// Exposes globalThis.__dragonBridge with thought()/action()/chat()/event().
// Sends JSON messages { type, data, t: epoch_ms } to WebSocket clients
// connected at /ws on port 8080.

const http = require('http');
const { WebSocketServer } = require('ws');
const httpProxy = require('http-proxy');

const VIEWER_PORT = 3007;
const PROXY_PORT = 8080;
const SUPPORTED_VERSIONS = [
  '1.8.8', '1.9.4', '1.10.2', '1.11.2', '1.12.2', '1.13.2', '1.14.4',
  '1.15.2', '1.16.1', '1.16.4', '1.17.1', '1.18.1', '1.19', '1.20.1',
  '1.21.1', '1.21.4'
];

function log(...args) {
  console.log('[display-bridge]', ...args);
}

function round1(n) {
  return Math.round(n * 10) / 10;
}

// Creates a display bridge bound to a bot. Returns { bridge, pushMessage, getHistory, stateData, close }.
function createDisplayBridge(bot) {
  const history = [];
  const clients = new Set();

  function stateData() {
    const pos = bot.entity.position;
    const inventory = [];
    const slots = (bot.inventory && bot.inventory.slots) ? bot.inventory.slots : [];
    for (const slot of slots) {
      if (slot && slot.count > 0) {
        const found = inventory.find((i) => i.name === slot.name);
        if (found) found.count += slot.count;
        else inventory.push({ name: slot.name, count: slot.count });
      }
    }
    const heldItem = bot.heldItem ? bot.heldItem.name : null;
    const nearby = [];
    if (bot.entities) {
      const me = bot.entity ? bot.entity.position : null;
      let ents;
      if (typeof bot.entities.values === 'function') {
        ents = Array.from(bot.entities.values());
      } else if (typeof bot.entities.forEach === 'function') {
        const arr = [];
        bot.entities.forEach((e) => arr.push(e));
        ents = arr;
      } else {
        ents = Object.values(bot.entities || {});
      }
      for (const e of ents) {
        if (!e || e === bot.entity || !e.position || !me) continue;
        const d = Math.hypot(e.position.x - me.x, e.position.z - me.z);
        if (d > 64) continue;
        const type = (e.type !== undefined && e.type !== null) ? e.type : (e.name || 'unknown');
        nearby.push({ type: type, name: e.name || String(type), distance: round1(d) });
      }
    }
    nearby.sort((a, b) => a.distance - b.distance);
    if (nearby.length > 10) nearby.length = 10;
    return {
      pos: { x: round1(pos.x), y: round1(pos.y), z: round1(pos.z) },
      yaw: bot.entity ? round1(bot.entity.yaw) : null,
      pitch: bot.entity ? round1(bot.entity.pitch) : null,
      health: bot.health,
      food: bot.food,
      dimension: bot.game.dimension,
      timeOfDay: bot.time ? bot.time.timeOfDay : null,
      inventory,
      heldItem,
      nearby
    };
  }

  function broadcast(msg) {
    const t = Date.now();
    const payload = JSON.stringify({ type: msg.type, data: msg.data, t: t });
    for (const c of clients) {
      try {
        c.send(payload);
      } catch (e) {
        // ignore
      }
    }
  }

  function pushMessage(msg) {
    if (msg.type !== 'state') {
      history.push(msg);
      if (history.length > 100) history = history.slice(-100);
    }
    broadcast(msg);
  }

  function getHistory() {
    return history.slice(-100);
  }

  function bridge() {
    return {
      thought(text) {
        pushMessage({ type: 'thought', data: { text: String(text) } });
      },
      action(action) {
        pushMessage({ type: 'action', data: action });
      },
      chat(username, message) {
        pushMessage({ type: 'chat', data: { username: username, message: String(message) } });
      },
      event(kind, detail) {
        pushMessage({ type: 'event', data: { kind: kind, detail: detail || null } });
      }
    };
  }

  return { bridge: bridge(), pushMessage, getHistory, stateData };
}

// ---------- proxy server on 8080 ----------
function startProxy(getHistory) {
  const proxy = httpProxy.createProxyServer({ ws: true });
  proxy.on('error', (err, req, res) => {
    if (res && !res.headersSent) {
      res.writeHead(502, { 'Content-Type': 'text/plain' });
      res.end('Bad Gateway: display target unavailable');
    } else if (res && typeof res.destroy === 'function') {
      res.destroy();
    }
  });
  const wss = new WebSocketServer({ noServer: true });
  const clients = new Set();

  function onWsClient(ws) {
    clients.add(ws);
    // read-only websocket: ignore incoming messages
    ws.on('message', () => { /* ignore */ });
    try {
      const hist = { type: 'history', data: { events: getHistory() } };
      ws.send(JSON.stringify({ type: hist.type, data: hist.data, t: Date.now() }));
    } catch (e) {
      // ignore
    }
  }

  const server = http.createServer((req, res) => {
    proxy.web(req, res, { target: 'http://127.0.0.1:' + VIEWER_PORT });
  });

  server.on('upgrade', (req, socket, head) => {
    const path = (req.url || '').split('?')[0];
    if (path === '/ws') {
      wss.handleUpgrade(req, socket, head, (ws) => {
        clients.add(ws);
        onWsClient(ws);
      });
    } else {
      proxy.ws(req, socket);
    }
  });

  server.listen(PROXY_PORT, '127.0.0.1', () => log('proxy server on port ' + PROXY_PORT + ' (ws at /ws)'));
  log('proxy started');
}

// ---------- cloudflared tunnel ----------
function startTunnel() {
  if (process.env.TUNNEL === '0') return null;
  const { spawn } = require('child_process');
  let url = null;
  const child = spawn('cloudflared', ['tunnel', '--url', 'http://localhost:' + PROXY_PORT], { stdio: ['ignore', 'pipe', 'pipe'] });
  const scanTunnelOutput = (d) => {
    const s = d.toString();
    const m = s.match(/https:\/\/[a-zA-Z0-9-]+\.trycloudflare\.com/);
    if (m && url === null) {
      url = m[0];
      log('DISPLAY URL: ' + url);
    }
  };
  child.stdout.on('data', scanTunnelOutput);
  child.stderr.on('data', scanTunnelOutput);
  child.on('exit', () => {
    log('cloudflared exited, restarting');
    startTunnel();
  });
  return child;
}

// ---------- init with a bot ----------
function init(bot) {
  if (!bot) return;
  const disp = createDisplayBridge(bot);
  globalThis.__dragonBridge = disp.bridge;

  // state every 1s
  setInterval(() => {
    try {
      disp.pushMessage({ type: 'state', data: disp.stateData() });
    } catch (e) {
      log('state error', String(e));
    }
  }, 1000).unref();

  // bot event hooks
  bot.on('spawn', () => disp.pushMessage({ type: 'event', data: { kind: 'spawn', detail: null } }));
  bot.on('death', () => disp.pushMessage({ type: 'event', data: { kind: 'death', detail: null } }));
  bot.on('respawn', () => disp.pushMessage({ type: 'event', data: { kind: 'respawn', detail: null } }));
  bot.on('kicked', (reason) => disp.pushMessage({ type: 'event', data: { kind: 'kicked', detail: String(reason) } }));
  bot.on('end', (reason) => disp.pushMessage({ type: 'event', data: { kind: 'disconnected', detail: String(reason) } }));
  bot.on('message', (msg) => {
    if (msg && msg.username && msg.username !== bot.username) {
      disp.pushMessage({ type: 'chat', data: { username: msg.username, message: String(msg) } });
    }
  });

  // start viewer on first spawn
  bot.once('spawn', async () => {
    // The proxy server and tunnel are started regardless of viewer version support.
    startProxy(() => disp.getHistory());
    startTunnel();
    try {
      let version = bot.version;
      if (typeof version !== 'string' && bot.registry && bot.registry.version) {
        version = bot.registry.version.minecraftVersion || version;
      }
      if (typeof version !== 'string' || !SUPPORTED_VERSIONS.includes(version)) {
        log('prismarine-viewer unsupported Minecraft version:', version);
        log('DISPLAY BRIDGE ERROR: prismarine-viewer does not support version ' + version + '. Supported versions: ' + SUPPORTED_VERSIONS.join(', '));
        return;
      }
      const { mineflayer } = require('prismarine-viewer');
      const viewer = mineflayer(bot, { port: VIEWER_PORT, firstPerson: false, viewDistance: 8 });
      log('prismarine-viewer started on port ' + VIEWER_PORT + ' (firstPerson false, viewDistance 8) for version ' + version);
    } catch (e) {
      log('viewer start error:', String(e));
      log('DISPLAY BRIDGE ERROR: prismarine-viewer failed: ' + String(e));
    }
  });
}

module.exports = { init, createDisplayBridge, startProxy, startTunnel, SUPPORTED_VERSIONS };
