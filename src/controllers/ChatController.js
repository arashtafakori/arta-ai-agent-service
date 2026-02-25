const aiChatService = require('../services/aiChatService');
const ChatSession = require('../models/ChatSession');
const Chat = require('../models/Chat');

class ChatController {
  async chat(req, res) {
    const {
      prompt,
      chatSessionId,
      aiProviderId,
      modelId,
      actionActivityId,
      messageId
    } = req.body;

    if (!prompt) {
      return res.error('ValidationError', 'Prompt is required', 400);
    }

    try {
      // For now, userId is hardcoded or should come from auth middleware
      const userId = req.user?.id || 'default-user';

      const response = await aiChatService.chatAsync({
        aiProviderId: aiProviderId || 'gemini', // Fallback
        modelId: modelId || 'gemini-1.5-flash', // Fallback
        prompt,
        chatSessionId,
        userId,
        messageId
      });

      res.success(response);
    } catch (error) {
      res.error('ChatError', error.message, 500);
    }
  }

  async getOrCreateChat(req, res) {
    const { chatMode, providerId } = req.query;
    const userId = req.user?.id || 'default-user';

    try {
      let chat = await Chat.findOne({ userId, chatMode });
      if (!chat) {
        chat = await Chat.create({ userId, chatMode, providerId });
      }
      res.success(chat);
    } catch (error) {
      res.error('DatabaseError', error.message, 500);
    }
  }

  async updateChat(req, res) {
    const { id } = req.params;
    const { chatOptionId, conversationProfileId, providerId, modelId } = req.body;

    try {
      const chat = await Chat.findByIdAndUpdate(id, {
        chatOptionId,
        conversationProfileId,
        providerId,
        modelId
      }, { new: true });

      if (!chat) return res.error('NotFound', 'Chat not found', 404);
      res.success(chat);
    } catch (error) {
      res.error('DatabaseError', error.message, 500);
    }
  }
}

module.exports = new ChatController();
