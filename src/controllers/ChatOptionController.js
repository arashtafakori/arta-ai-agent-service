const GenericController = require('./GenericController');
const ChatOption = require('../models/ChatOption');
const { profileToMarkdown } = require('../utils/profileToMarkdown');

class ChatOptionController extends GenericController {
  constructor() {
    super(ChatOption);
  }

  async getByProfile(req, res) {
    const profile = req.headers['ai_agent_profile'] || 'default';
    try {
      const options = await ChatOption.find({ 
        $or: [{ profile }, { profile: { $in: [null, ''] } }, { builtIn: true }] 
      });
      res.success(options);
    } catch (error) {
      res.error('DatabaseError', error.message, 500);
    }
  }

  async create(req, res) {
    try {
      const profile = req.headers['ai_agent_profile'] || 'default';
      const body = { ...req.body, profile };
      const item = await ChatOption.create(body);
      res.success(item);
    } catch (error) {
      res.error('DatabaseError', error.message, 500);
    }
  }

  async duplicate(req, res) {
    try {
      const item = await ChatOption.findById(req.params.id);
      if (!item) return res.error('NotFound', 'Chat option not found', 404);
      const profile = req.headers['ai_agent_profile'] || 'default';
      const doc = item.toObject();
      delete doc._id;
      delete doc.id;
      doc.name = (doc.name || 'Copy') + ' (copy)';
      doc.builtIn = false; // Duplicates are never built-in
      doc.profile = profile; // Ensure duplicate appears in current profile list
      const newItem = await ChatOption.create(doc);
      res.success(newItem);
    } catch (error) {
      res.error('DatabaseError', error.message, 500);
    }
  }

  async getPreview(req, res) {
    try {
      const item = await ChatOption.findById(req.params.id);
      if (!item) return res.error('NotFound', 'Chat option not found', 404);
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

module.exports = new ChatOptionController();
