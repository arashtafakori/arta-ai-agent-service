const { ProviderFactory } = require('../factory');
const ChatSession = require('../models/ChatSession');
const ChatMessageLog = require('../models/ChatMessageLog');
const AiProvider = require('../models/AiProvider');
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

    // Resolve provider type: aiProviderId can be a database ID (from Flutter) or a provider type name (from compatibility API)
    let providerTypeName = aiProviderId;
    let aiProviderRecord = null;
    let configuration = { apiKey: process.env.AI_API_KEY };

    const dbProvider = await AiProvider.findById(aiProviderId);
    if (dbProvider) {
      aiProviderRecord = dbProvider;
      providerTypeName = dbProvider.provider; // e.g., "Deepseek", "Gemini"
      if (dbProvider.configuration) {
        try {
          const parsed = typeof dbProvider.configuration === 'string'
            ? JSON.parse(dbProvider.configuration)
            : dbProvider.configuration;
          configuration = { ...parsed };
          if (!configuration.apiKey && process.env.AI_API_KEY) {
            configuration.apiKey = process.env.AI_API_KEY;
          }
        } catch (e) {
          console.warn('AiChatService: failed to parse provider configuration', e.message);
        }
      }
    }

    const provider = ProviderFactory.create(providerTypeName);
    
    const providerNameForLog = aiProviderRecord?.name || aiProviderRecord?.provider || aiProviderId;

    // Create Request Log
    const requestLog = await ChatMessageLog.create({
      chatSessionId: chatSessionId || 'none',
      userId,
      providerId: aiProviderId,
      providerName: providerNameForLog,
      modelId: modelId,
      modelName: modelId, // Simplified for now
      modelVersion: modelId,
      systemMessage,
      userMessage: prompt,
      messageType: 'Request',
    });

    try {
      // Resolve model name: modelId from frontend can be a config model id (nanoid/timestamp) or the API model name (e.g. deepseek-chat)
      let modelName = modelId;
      if (aiProviderRecord?.configuration) {
        const config = typeof aiProviderRecord.configuration === 'string'
          ? JSON.parse(aiProviderRecord.configuration)
          : aiProviderRecord.configuration;
        const models = (config?.models || []).filter(m => m.isEnabled !== false);
        const match = models.find(m => m.id === modelId || m.modelVersion === modelId || m.modelId === modelId);
        if (match) {
          modelName = match.modelId || match.modelVersion || modelId;
        } else if (models.length > 0 && (!modelId || /^\d+$/.test(modelId))) {
          // modelId is empty or a numeric id (timestamp) - use first enabled model
          modelName = models[0].modelId || models[0].modelVersion || modelId;
        }
      }

      const response = await provider.chat({
        modelName,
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
        providerName: providerNameForLog,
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
          const userContent = (prompt != null && typeof prompt === 'string') ? prompt : String(prompt ?? '');
          const aiContent = (response.content != null && typeof response.content === 'string') ? response.content : String(response.content ?? '');
          session.messages.push({
            userId,
            chatSessionId,
            sender: 'User',
            content: userContent,
          });
          session.messages.push({
            userId,
            chatSessionId,
            sender: 'AI',
            content: aiContent,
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
        providerName: providerNameForLog,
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
