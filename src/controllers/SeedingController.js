const seederService = require('../services/seederService');

class SeedingController {
  async seed(req, res) {
    const profileName = req.headers['ai_agent_profile'] || 'default';
    try {
      await seederService.seed(profileName);
      res.success({ message: `Seeding completed for profile: ${profileName}` });
    } catch (error) {
      res.error('SeedingError', error.message, 500);
    }
  }
}

module.exports = new SeedingController();
