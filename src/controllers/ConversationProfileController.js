const GenericController = require('./GenericController');
const ConversationProfile = require('../models/ConversationProfile');

class ConversationProfileController extends GenericController {
  constructor() {
    super(ConversationProfile);
  }

  async getByProfile(req, res) {
    const profile = req.headers['ai_agent_profile'] || 'default';
    try {
      const profiles = await ConversationProfile.find({ profile });
      res.success(profiles);
    } catch (error) {
      res.error('DatabaseError', error.message, 500);
    }
  }
}

module.exports = new ConversationProfileController();
