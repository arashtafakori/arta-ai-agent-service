const GenericController = require('./GenericController');
const ConversationProfile = require('../models/ConversationProfile');
const { profileToMarkdown } = require('../utils/profileToMarkdown');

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
      // Include null/undefined profile so items created without profile show in default list
      const query = effectiveProfile === 'default'
        ? { $or: [{ profile: 'default' }, { profile: { $in: [null, ''] } }] }
        : { $or: [{ profile: effectiveProfile }, { profile: 'default' }, { profile: { $in: [null, ''] } }] };
      const profiles = await ConversationProfile.find(query);
      res.success(profiles);
    } catch (error) {
      res.error('DatabaseError', error.message, 500);
    }
  }

  async create(req, res) {
    try {
      const profile = req.headers['ai_agent_profile'] || 'default';
      const body = { ...req.body, profile };
      const item = await ConversationProfile.create(body);
      res.success(item);
    } catch (error) {
      res.error('DatabaseError', error.message, 500);
    }
  }

  async duplicate(req, res) {
    try {
      const item = await ConversationProfile.findById(req.params.id);
      if (!item) return res.error('NotFound', 'Conversation profile not found', 404);
      const profile = req.headers['ai_agent_profile'] || 'default';
      const doc = item.toObject();
      delete doc._id;
      delete doc.id;
      doc.name = (doc.name || 'Copy') + ' (copy)';
      doc.profile = profile; // Ensure duplicate appears in current profile list
      const newItem = await ConversationProfile.create(doc);
      res.success(newItem);
    } catch (error) {
      res.error('DatabaseError', error.message, 500);
    }
  }

  async getPreview(req, res) {
    try {
      const item = await ConversationProfile.findById(req.params.id);
      if (!item) return res.error('NotFound', 'Conversation profile not found', 404);
      const payload = item.payload || '{}';
      let preview;
      try {
        const parsed = typeof payload === 'string' ? JSON.parse(payload) : payload;
        preview = profileToMarkdown(parsed);
      } catch {
        preview = typeof payload === 'string' ? payload : JSON.stringify(payload);
      }
      res.success(preview);
    } catch (error) {
      res.error('DatabaseError', error.message, 500);
    }
  }
}

module.exports = new ConversationProfileController();
