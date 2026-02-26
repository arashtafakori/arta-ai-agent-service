const GenericController = require('./GenericController');
const ChatSession = require('../models/ChatSession');

class ChatSessionController extends GenericController {
  constructor() {
    super(ChatSession);
  }

  async create(req, res) {
    const userId = req.user?.id || 'default-user';
    const body = { ...req.body, userId };
    try {
      const item = await ChatSession.create(body);
      res.success(item);
    } catch (error) {
      res.error('DatabaseError', error.message, 500);
    }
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

  async updateTitle(req, res) {
    const { id, title } = req.body;
    if (!id) return res.error('ValidationError', 'id is required', 400);

    try {
      const session = await ChatSession.findByIdAndUpdate(
        id,
        { title: title ?? '' },
        { returnDocument: 'after' }
      );
      if (!session) return res.error('NotFound', 'Session not found', 404);
      res.success(session);
    } catch (error) {
      res.error('DatabaseError', error.message, 500);
    }
  }

  async addMessage(req, res) {
    const { chatSessionId } = req.params;
    const { sender, content, isError, errorDetails, logId } = req.body;
    const userId = req.user?.id || 'default-user';

    if (!sender || content == null) {
      return res.error('ValidationError', 'sender and content are required', 400);
    }

    try {
      const session = await ChatSession.findById(chatSessionId);
      if (!session) return res.error('NotFound', 'Session not found', 404);

      const message = {
        userId,
        chatSessionId,
        sender,
        content: String(content),
        isError: !!isError,
        errorDetails: errorDetails || undefined,
        logId: logId || undefined,
      };
      session.messages.push(message);
      await session.save();

      const added = session.messages[session.messages.length - 1];
      res.success(added);
    } catch (error) {
      res.error('DatabaseError', error.message, 500);
    }
  }
}

module.exports = new ChatSessionController();
