function scoreThreat({ distance, playerHealth, threatCount, isAttacking, escapeRoute }) {
  let score = 0;
  if (distance !== undefined) {
    if (distance <= 2) score += 35;
    else if (distance <= 6) score += 22;
    else if (distance <= 12) score += 12;
    else if (distance <= 20) score += 5;
  }

  if (playerHealth !== undefined) {
    if (playerHealth <= 3) score += 25;
    else if (playerHealth <= 8) score += 15;
    else if (playerHealth <= 12) score += 8;
  }

  if (threatCount) score += Math.min(threatCount * 10, 30);
  if (isAttacking) score += 20;
  if (!escapeRoute) score += 15;

  let level = 'LOW';
  if (score >= 75) level = 'CRITICAL';
  else if (score >= 50) level = 'HIGH';
  else if (score >= 25) level = 'MEDIUM';

  return { score, level };
}

module.exports = { scoreThreat };
