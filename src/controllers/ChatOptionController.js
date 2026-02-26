const GenericController = require('./GenericController');
const ChatOption = require('../models/ChatOption');

class ChatOptionController extends GenericController {
  constructor() {
    super(ChatOption);
  }

  async getByProfile(req, res) {
    const profile = req.headers['ai_agent_profile'] || 'default';
    try {
      const options = await ChatOption.find({ 
        $or: [{ profile }, { builtIn: true }] 
      });
      res.success(options);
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
        preview = JSON.stringify(parsed, null, 2);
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
