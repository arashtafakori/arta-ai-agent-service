const mongoose = require('mongoose');
const { nanoid } = require('nanoid');

const ChatMessageLogSchema = new mongoose.Schema({
  _id: { type: String, default: () => nanoid() },
  chatSessionId: { type: String, required: true },
  messageId: { type: String },
  userId: { type: String },
  actionActivityId: { type: String },
  providerId: { type: String, required: true },
  providerName: { type: String, required: true },
  modelId: { type: String, required: true },
  modelName: { type: String, required: true },
  modelVersion: { type: String, required: true },
  systemMessage: { type: String },
  userMessage: { type: String },
  messageType: { type: String, enum: ['Request', 'Response'], required: true },
  parentLogId: { type: String },
  chatMessageLogRefId: { type: String },
  isSuccessful: { type: Boolean, default: true },
  resultContent: { type: String },
  errorMessage: { type: String },
  inputTokens: { type: Number },
  outputTokens: { type: Number },
  totalTokens: { type: Number },
  executionDurationMs: { type: Number },
  rawBodyResponse: { type: String },
  rawBodyRequest: { type: String },
}, {
  timestamps: true,
  toJSON: {
    transform: (doc, ret) => {
      ret.id = ret._id;
      delete ret._id;
      delete ret.__v;
      return ret;
    }
  }
});

module.exports = mongoose.model('ChatMessageLog', ChatMessageLogSchema);
