const test = require('node:test');
const assert = require('node:assert/strict');

const { createRegistry, classifyEntity } = require('../src/hostileRegistry');
const { scoreThreat } = require('../src/threatAssessment');
const { validateConfig } = require('../src/config');

test('config validation supplies sane defaults', () => {
  const resolved = validateConfig({
    server: { host: 'example.com', port: 25565, username: 'GuardianBot', auth: 'offline', version: '1.21.11' },
    guardian: { enabled: true }
  });

  assert.equal(resolved.server.auth, 'offline');
  assert.equal(resolved.guardian.enabled, true);
  assert.ok(resolved.guardian.detectionRadius > 0);
});

test('hostile registry classifies known hostile mobs and conditional mobs', () => {
  const registry = createRegistry();
  assert.equal(classifyEntity({ type: 'zombie', name: 'zombie' }, registry, 'overworld').level, 'HOSTILE');
  assert.equal(classifyEntity({ type: 'enderman', name: 'enderman' }, registry, 'overworld').level, 'CONDITIONAL');
  assert.equal(classifyEntity({ type: 'mystery_mob', name: 'mystery_mob' }, registry, 'overworld').level, 'UNKNOWN');
});

test('threat scoring distinguishes low and critical danger', () => {
  const low = scoreThreat({ distance: 18, playerHealth: 20, threatCount: 1, isAttacking: false, escapeRoute: true });
  const critical = scoreThreat({ distance: 2, playerHealth: 3, threatCount: 3, isAttacking: true, escapeRoute: false });

  assert.ok(low.level === 'LOW' || low.level === 'MEDIUM');
  assert.equal(critical.level, 'CRITICAL');
});
