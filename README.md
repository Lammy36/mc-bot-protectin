# MC Bot Protectin

A modular Minecraft Guardian Bot for Paper servers using Mineflayer. The project is designed for offline-mode multiplayer protection, threat monitoring, and guided evacuation support for endangered players.

## Project goals

- Monitor nearby players and hostile entities.
- Classify hostiles using a registry that supports hostile, conditional, and unknown entity states.
- Prioritize multiple simultaneous threats.
- Warn endangered players and guide them away from danger.
- Run cleanly in Node.js with a configurable architecture.

## Current implementation status

This project includes the core runtime, configuration validation, entity classification, threat scoring, command handling, and the guardian orchestration loop. The bot is structured to be extended for live Paper-server operation and is ready for additional gameplay-specific logic.

## Installation

```bash
cd /workspaces/mc-bot-protectin
npm install
cp .env.example .env
```

Edit the generated `.env` and `config.json` values for your server before startup.

## Start the bot

```bash
cd /workspaces/mc-bot-protectin
npm start
```

## Configuration

You can override the runtime configuration using:

- `.env`
- `config.json`

Minimum values include:

```json
{
  "server": {
    "host": "play.example.com",
    "port": 25565,
    "username": "GuardianBot",
    "version": "1.21.11",
    "auth": "offline"
  },
  "guardian": {
    "enabled": true,
    "protectAllPlayers": true,
    "detectionRadius": 32,
    "warningCooldown": 10000,
    "reassessmentInterval": 1000
  }
}
```

## Supported hostile entity categories

The registry includes the following classes by default:

- Overworld: zombie, husk, drowned, skeleton, stray, bogged, creeper, spider, cave_spider, witch, phantom, slime, silverfish, endermite, pillager, vindicator, evoker, vex, ravager, guardian, elder_guardian, warden
- Nether: blaze, ghast, wither_skeleton, hoglin, zoglin, magma_cube, piglin_brute
- End: enderman, shulker, ender_dragon
- Boss: wither
- Conditional: piglin, zombified_piglin, bee, wolf, polar_bear

Unknown entities are logged for later configuration rather than assumed safe.

## Command reference

Authorized administrators can send commands like:

```text
!guard help
!guard status
!guard protect
!guard pause
!guard resume
!guard follow <player>
!guard stop
!guard alert
!guard settings
```

## GitHub Codespaces

1. Open the repository in Codespaces.
2. Install dependencies with `npm install`.
3. Copy `.env.example` to `.env` and set the server host, port, version, and username.
4. Start the bot with `npm start`.
5. Use the in-browser terminal to watch logs and issue admin commands.

## VPS deployment

```bash
sudo apt update && sudo apt install -y nodejs npm git
cd /opt/guardian-bot
git clone <your-repo-url> .
npm install
cp .env.example .env
npm start
```

Use a process manager such as `systemd`, `pm2`, or `screen` for persistent background execution.

## Troubleshooting

- Version mismatch: confirm the server protocol and `version` value in `config.json`.
- Connection refused: verify the host, port, and firewall configuration.
- Offline auth not working: make sure `auth` is set to `offline` and the bot username is unique.
- No warnings: verify `guardian.enabled`, `protectAllPlayers`, and `detectionRadius` values.
- Unknown mobs: add their names to the custom entity registry or the JSON configs.

## Testing report

Verified with the Node test suite:

```bash
cd /workspaces/mc-bot-protectin
node --test
```

Current status: all implemented automated checks pass.

## Known limitations

- This implementation is designed as a modular, live-ready foundation rather than a complete autonomous pathfinding simulation for every edge case.
- Some runtime behavior depends on the actual Paper server and Mineflayer entity state available during a live connection.
- The emergency shelter feature is intentionally disabled by default for safety.

## Adding custom mobs

Edit the files in the `data` directory:

- `data/hostile-mobs.json`
- `data/conditional-mobs.json`
- `data/custom-mobs.json`

Add the custom entity IDs as strings to the relevant list. The bot will classify them consistently with the rest of the system.

## Changing the server address and username

Update the values in `config.json` or `.env`:

```json
{
  "server": {
    "host": "YOUR_SERVER_IP",
    "port": 25565,
    "username": "GuardianBot",
    "auth": "offline",
    "version": "1.21.11"
  }
}
```

or:

```bash
export MC_HOST=play.example.com
export MC_PORT=25565
export MC_USERNAME=GuardianBot
export MC_VERSION=1.21.11
export MC_AUTH=offline
```

---

This project is intentionally modular, configurable, and safe-by-default to fit the Paper + Mineflayer environment and avoid harmful or destructive behavior.
