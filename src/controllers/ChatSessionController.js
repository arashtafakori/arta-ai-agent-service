const GenericController = require('./GenericController');
const ChatSession = require('../models/ChatSession');

class ChatSessionController extends GenericController {
  constructor() {
    super(ChatSession);
  }

  async getSessions(req, res) {
    const userId = req.user?.id || 'default-user';
    try {
      const sessions = await ChatSession.find({ userId })
        .sort({ updatedAt: -1 })
        .select('-messages');
      res.success(sessions);
    } catch (error) {
      res.error('DatabaseError', error.message, 500);
    }
  }

  async getSessionWithMessages(req, res) {
    try {
      const session = await ChatSession.findById(req.params.id);
      if (!session) return res.error('NotFound', 'Session not found', 404);
      res.success(session);
    } catch (error) {
      res.error('DatabaseError', error.message, 500);
    }
  }
}

module.exports = new ChatSessionController();
