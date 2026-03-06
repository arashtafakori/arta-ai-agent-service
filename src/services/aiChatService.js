const { ProviderFactory } = require('../factory');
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
    chatConversationPreview = '',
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
          if (!configuration.apiKey) {
            const name = (providerTypeName || '').toLowerCase();
            if (name.includes('deepseek')) {
              configuration.apiKey = process.env.DEEPSEEK_API_KEY || process.env.AI_API_KEY;
            } else {
              configuration.apiKey = process.env.AI_API_KEY;
            }
          }
        } catch (e) {
          console.warn('AiChatService: failed to parse provider configuration', e.message);
        }
      } else {
        // DB provider exists but no configuration: use provider-specific env
        const name = (providerTypeName || '').toLowerCase();
        if (name.includes('deepseek')) {
          configuration = { apiKey: process.env.DEEPSEEK_API_KEY || process.env.AI_API_KEY };
        } else {
          configuration = { apiKey: process.env.AI_API_KEY };
        }
      }
    } else {
      // No DB provider: use provider-specific env when aiProviderId is a provider name
      const name = (providerTypeName || '').toLowerCase();
      if (name.includes('deepseek')) {
        configuration = { apiKey: process.env.DEEPSEEK_API_KEY || process.env.AI_API_KEY };
      }
    }

    const provider = ProviderFactory.create(providerTypeName);
    
    const providerNameForLog = aiProviderRecord?.name || aiProviderRecord?.provider || aiProviderId;

    // Resolve model display name and version from provider config (for logs and API call).
    // modelId from frontend can be a config model id (nanoid/timestamp) or the API model name (e.g. deepseek-chat)
    const effectiveModelId = modelId || '';
    let resolvedModelName = effectiveModelId;
    let resolvedModelVersion = effectiveModelId;
    let apiModelName = effectiveModelId;
    if (aiProviderRecord?.configuration) {
      const config = typeof aiProviderRecord.configuration === 'string'
        ? JSON.parse(aiProviderRecord.configuration)
        : aiProviderRecord.configuration;
      const models = (config?.models || []).filter(m => m.enabled !== false);
      const match = models.find(m => m.id === effectiveModelId || m.modelVersion === effectiveModelId || m.modelId === effectiveModelId);
      if (match) {
        resolvedModelName = match.modelName || match.modelId || match.modelVersion || effectiveModelId;
        resolvedModelVersion = match.modelVersion || match.modelId || effectiveModelId;
        apiModelName = match.modelId || match.modelVersion || effectiveModelId;
      } else if (models.length > 0 && (!effectiveModelId || /^\d+$/.test(effectiveModelId))) {
        // modelId is empty or a numeric id (timestamp) - use first enabled model from this provider
        const first = models[0];
        resolvedModelName = first.modelName || first.modelId || first.modelVersion || effectiveModelId;
        resolvedModelVersion = first.modelVersion || first.modelId || effectiveModelId;
        apiModelName = first.modelId || first.modelVersion || effectiveModelId;
      }
    }

    // Create Request Log (use resolved model info so logs show correct provider model)
    const requestLog = await ChatMessageLog.create({
      chatSessionId: chatSessionId || 'none',
      messageId: messageId || undefined,
      userId,
      providerId: aiProviderId,
      providerName: providerNameForLog,
      modelId: effectiveModelId || resolvedModelVersion,
      modelName: resolvedModelName,
      modelVersion: resolvedModelVersion,
      systemMessage,
      userMessage: prompt,
      messageType: 'Request',
    });

    try {
      const response = await provider.chat({
        modelName: apiModelName,
        configuration,
        prompt,
        systemMessage,
        chatOption,
        chatConversationPreview
      });

      const duration = Date.now() - startTime;

      // Update request log with raw body (providers return rawRequest after the call)
      if (response.rawRequest) {
        await ChatMessageLog.findByIdAndUpdate(requestLog._id, {
          rawBodyRequest: response.rawRequest,
        });
      }

      // Create Response Log (use resolved model info for correct display)
      const responseLog = await ChatMessageLog.create({
        chatSessionId: chatSessionId || 'none',
        userId,
        providerId: aiProviderId,
        providerName: providerNameForLog,
        modelId: effectiveModelId || resolvedModelVersion,
        modelName: resolvedModelName,
        modelVersion: resolvedModelVersion,
        messageType: 'Response',
        parentLogId: requestLog._id,
        chatMessageLogRefId: requestLog._id,
        isSuccessful: true,
        resultContent: response.content,
        executionDurationMs: duration,
        inputTokens: response.inputTokens,
        outputTokens: response.outputTokens,
        totalTokens: response.totalTokens,
        rawBodyRequest: response.rawRequest,
        rawBodyResponse: response.rawResponse,
      });

      // Note: Session messages are managed by the client (Flutter) via addMessage API.
      // The client adds the user message before calling chat, and the AI response after.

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
        modelId: effectiveModelId || resolvedModelVersion,
        modelName: resolvedModelName,
        modelVersion: resolvedModelVersion,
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
