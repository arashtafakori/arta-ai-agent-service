const GenericController = require('./GenericController');
const ChatMessageLog = require('../models/ChatMessageLog');
const ApiLog = require('../models/ApiLog');

class ChatMessageLogController extends GenericController {
  constructor() {
    super(ChatMessageLog);
  }

  toLegacyApiLogShape(log) {
    const source = typeof log.toJSON === 'function' ? log.toJSON() : log;
    return {
      id: source.id || source._id,
      chatSessionId: source.sessionId,
      userId: source.userId,
      providerId: 'api_request',
      providerName: source.serviceName || 'Api Request',
      modelId: source.endpointName || 'Api Endpoint',
      modelName: source.endpointName || 'Api Endpoint',
      modelVersion: source.endpointName || 'Api Endpoint',
      userMessage: source.messageType === 'Request' ? source.message : undefined,
      messageType: source.messageType,
      parentLogId: source.parentLogId,
      chatMessageLogRefId: source.apiLogRefId,
      apiLogRefId: source.apiLogRefId,
      isSuccessful: source.isSuccessful,
      resultContent: source.messageType === 'Response' && source.isSuccessful ? source.message : undefined,
      errorMessage: source.messageType === 'Response' && !source.isSuccessful ? source.message : undefined,
      executionDurationMs: source.executionDurationMs || 0,
      rawBodyRequest: source.rawBodyRequest,
      rawBodyResponse: source.rawBodyResponse,
      createdAt: source.createdAt,
      updatedAt: source.updatedAt,
      sessionId: source.sessionId,
      url: source.url,
      serviceName: source.serviceName,
      endpointName: source.endpointName,
    };
  }

  async getLogsBySession(req, res) {
    const { sessionId } = req.query;
    try {
      const [chatLogs, apiLogs] = await Promise.all([
        ChatMessageLog.find({ chatSessionId: sessionId }).sort({ createdAt: -1 }),
        ApiLog.find({ sessionId }).sort({ createdAt: -1 }),
      ]);

      const merged = [
        ...chatLogs.map((log) => (typeof log.toJSON === 'function' ? log.toJSON() : log)),
        ...apiLogs.map((log) => this.toLegacyApiLogShape(log)),
      ].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

      res.success(merged);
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

  async getLogById(req, res) {
    const { id } = req.params;
    try {
      const [chatLog, apiLog] = await Promise.all([
        ChatMessageLog.findById(id),
        ApiLog.findById(id),
      ]);

      if (chatLog) {
        return res.success(chatLog);
      }
      if (apiLog) {
        return res.success(this.toLegacyApiLogShape(apiLog));
      }

      return res.error('NotFound', 'Item not found', 404);
    } catch (error) {
      return res.error('DatabaseError', error.message, 500);
    }
  }
}

module.exports = new ChatMessageLogController();
