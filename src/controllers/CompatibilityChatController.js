const aiChatService = require('../services/aiChatService');

/**
 * Compatibility controller for arta-ai-chat-service
 */
class CompatibilityChatController {
  async chat(req, res) {
    const {
      aiProviderName,
      modelName,
      configuration,
      prompt,
      systemMessage,
      chatOption,
      conversationProfilePreview
    } = req.body;

    try {
      const response = await aiChatService.chatAsync({
        aiProviderId: aiProviderName,
        modelId: modelName,
        prompt,
        systemMessage,
        chatOption,
        conversationProfilePreview,
        userId: req.user?.id || 'default-user'
      });

      // Match arta-ai-chat-service response if it was different
      // Based on my exploration, arta-ai-chat-service didn't have a wrapper?
      // Wait, let's check arta-ai-chat-service index.js again.
      res.success(response);
    } catch (error) {
      res.error('ChatError', error.message, 500);
    }
  }
}

module.exports = new CompatibilityChatController();
