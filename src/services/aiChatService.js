const { ProviderFactory } = require('../factory');
const ChatSession = require('../models/ChatSession');
const ChatMessageLog = require('../models/ChatMessageLog');
const { nanoid } = require('nanoid');

class AiChatService {
  async chatAsync({
    aiProviderId,
    modelId,
    prompt,
    chatSessionId,
    userId,
    systemMessage = '',
    chatOption = {},
    conversationProfilePreview = '',
    messageId = null
  }) {
    const startTime = Date.now();
    const provider = ProviderFactory.create(aiProviderId);
    
    // Create Request Log
    const requestLog = await ChatMessageLog.create({
      chatSessionId: chatSessionId || 'none',
      userId,
      providerId: aiProviderId,
      providerName: aiProviderId, // Simplified for now
      modelId: modelId,
      modelName: modelId, // Simplified for now
      modelVersion: modelId,
      systemMessage,
      userMessage: prompt,
      messageType: 'Request',
    });

    try {
      // TODO: In a real scenario, we'd fetch actual configuration for the provider
      const configuration = { apiKey: process.env.AI_API_KEY }; 

      const response = await provider.chat({
        modelName: modelId,
        configuration,
        prompt,
        systemMessage,
        chatOption,
        conversationProfilePreview
      });

      const duration = Date.now() - startTime;

      // Create Response Log
      const responseLog = await ChatMessageLog.create({
        chatSessionId: chatSessionId || 'none',
        userId,
        providerId: aiProviderId,
        providerName: aiProviderId,
        modelId: modelId,
        modelName: modelId,
        modelVersion: modelId,
        messageType: 'Response',
        parentLogId: requestLog._id,
        isSuccessful: true,
        resultContent: response.content,
        executionDurationMs: duration,
        // TODO: Fill tokens if provider returns them
      });

      // Update session if exists
      if (chatSessionId) {
        const session = await ChatSession.findById(chatSessionId);
        if (session) {
          session.messages.push({
            userId,
            chatSessionId,
            sender: 'User',
            content: prompt,
          });
          session.messages.push({
            userId,
            chatSessionId,
            sender: 'AI',
            content: response.content,
            logId: responseLog._id
          });
          await session.save();
        }
      }

      return {
        content: response.content,
        type: 'Text',
        logId: responseLog._id,
        // inputTokens, outputTokens, totalTokens
      };
    } catch (error) {
      console.error('AI Chat Error:', error);
      const duration = Date.now() - startTime;

      await ChatMessageLog.create({
        chatSessionId: chatSessionId || 'none',
        userId,
        providerId: aiProviderId,
        providerName: aiProviderId,
        modelId: modelId,
        modelName: modelId,
        modelVersion: modelId,
        messageType: 'Response',
        parentLogId: requestLog._id,
        isSuccessful: false,
        errorMessage: error.message,
        executionDurationMs: duration,
      });

      throw error;
    }
  }
}

module.exports = new AiChatService();
