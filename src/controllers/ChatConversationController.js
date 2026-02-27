const GenericController = require('./GenericController');
const ChatConversation = require('../models/ChatConversation');
const { profileToMarkdown } = require('../utils/profileToMarkdown');

class ChatConversationController extends GenericController {
  constructor() {
    super(ChatConversation);
  }

  async getByProfile(req, res) {
    try {
      const profiles = await ChatConversation.find({});
      res.success(profiles);
    } catch (error) {
      res.error('DatabaseError', error.message, 500);
    }
  }

  async create(req, res) {
    try {
      const item = await ChatConversation.create(req.body);
      res.success(item);
    } catch (error) {
      res.error('DatabaseError', error.message, 500);
    }
  }

  async duplicate(req, res) {
    try {
      const item = await ChatConversation.findById(req.params.id);
      if (!item) return res.error('NotFound', 'Chat conversation not found', 404);
      const doc = item.toObject();
      delete doc._id;
      delete doc.id;
      doc.name = (doc.name || 'Copy') + ' (copy)';
      const newItem = await ChatConversation.create(doc);
      res.success(newItem);
    } catch (error) {
      res.error('DatabaseError', error.message, 500);
    }
  }

  async getPreview(req, res) {
    try {
      const item = await ChatConversation.findById(req.params.id);
      if (!item) return res.error('NotFound', 'Chat conversation not found', 404);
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

module.exports = new ChatConversationController();
