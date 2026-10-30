function isAdmin(username, config = { permissions: { administrators: [] } }) {
  const admins = new Set((config.permissions && config.permissions.administrators) || []);
  return admins.has(username);
}

function ensureAuthorized(username, config, logger) {
  if (!isAdmin(username, config)) {
    logger && logger.warn('Unauthorized command attempt', { username });
    return false;
  }
  return true;
}

module.exports = { isAdmin, ensureAuthorized };
