class InventoryManager {
  constructor({ logger }) {
    this.logger = logger;
  }

  getBotStatus(bot) {
    const position = bot.entity && bot.entity.position ? { ...bot.entity.position } : null;
    const health = bot.health ?? 20;
    const food = bot.food ?? 20;
    return {
      health,
      food,
      oxygen: bot.oxygen ?? 300,
      position,
      dimension: bot.game && bot.game.dimension ? bot.game.dimension : 'overworld',
      inventorySlots: bot.inventory ? bot.inventory.slots.length : 0
    };
  }
}

module.exports = { InventoryManager };
