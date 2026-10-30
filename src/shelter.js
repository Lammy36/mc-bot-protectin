class ShelterSystem {
  constructor({ logger, config }) {
    this.logger = logger;
    this.config = config;
  }

  canBuild() {
    return !!(this.config && this.config.shelter && this.config.shelter.enabled);
  }

  tryCreateShelter() {
    if (!this.canBuild()) {
      return { success: false, reason: 'Shelter system is disabled.' };
    }

    this.logger && this.logger.info('Shelter construction requested');
    return { success: false, reason: 'Shelter creation is intentionally disabled by default.' };
  }
}

module.exports = { ShelterSystem };
