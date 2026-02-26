const GenericController = require('./GenericController');
const ConversationProfile = require('../models/ConversationProfile');

class ConversationProfileController extends GenericController {
  constructor() {
    super(ConversationProfile);
  }

  async getByProfile(req, res) {
    const profile = req.headers['ai_agent_profile'] || 'default';
    const effectiveProfile = profile || 'default';
    try {
      // Return profiles for requested profile OR fallback to 'default' (seeded data)
      // Apps like Talkingo use PROFILE_NAME=talkingo but backend seeds with profile='default'
      const query = effectiveProfile === 'default'
        ? { profile: 'default' }
        : { $or: [{ profile: effectiveProfile }, { profile: 'default' }] };
      const profiles = await ConversationProfile.find(query);
      res.success(profiles);
    } catch (error) {
      res.error('DatabaseError', error.message, 500);
    }
  }
}

module.exports = new ConversationProfileController();
