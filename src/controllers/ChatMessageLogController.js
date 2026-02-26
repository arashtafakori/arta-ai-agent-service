const GenericController = require('./GenericController');
const ChatMessageLog = require('../models/ChatMessageLog');

class ChatMessageLogController extends GenericController {
  constructor() {
    super(ChatMessageLog);
  }

  async getLogsBySession(req, res) {
    const { sessionId } = req.query;
    try {
      const logs = await ChatMessageLog.find({ chatSessionId: sessionId })
        .sort({ createdAt: -1 });
      res.success(logs);
    } catch (error) {
      res.error('DatabaseError', error.message, 500);
    }
  }

  async getLogsByMessageId(req, res) {
    const { messageId } = req.params;
    try {
      const logs = await ChatMessageLog.find({ messageId })
        .sort({ createdAt: -1 });
      res.success(logs);
    } catch (error) {
      res.error('DatabaseError', error.message, 500);
    }
  }
}

module.exports = new ChatMessageLogController();
