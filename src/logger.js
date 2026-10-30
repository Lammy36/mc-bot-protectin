const fs = require('node:fs');
const path = require('node:path');

function createLogger({ level = 'INFO', filePath = 'guardian.log' } = {}) {
  const logDir = path.dirname(filePath);
  if (!fs.existsSync(logDir)) {
    fs.mkdirSync(logDir, { recursive: true });
  }

  function formatMessage(levelName, message, meta = {}) {
    const timestamp = new Date().toISOString();
    const base = `[${timestamp}] [${levelName}] ${message}`;
    if (!Object.keys(meta).length) return base;
    return `${base} ${JSON.stringify(meta)}`;
  }

  const write = (levelName, message, meta) => {
    const line = formatMessage(levelName, message, meta);
    console.log(line);
    fs.appendFileSync(filePath, `${line}\n`, 'utf8');
  };

  return {
    info(message, meta) { write('INFO', message, meta); },
    warn(message, meta) { write('WARN', message, meta); },
    error(message, meta) { write('ERROR', message, meta); },
    debug(message, meta) { write('DEBUG', message, meta); },
    child() { return this; }
  };
}

module.exports = { createLogger };
