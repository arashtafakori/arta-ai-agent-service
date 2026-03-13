const mongoose = require('mongoose');
const { nanoid } = require('nanoid');

const ApiLogSchema = new mongoose.Schema({
  _id: { type: String, default: () => nanoid() },
  sessionId: { type: String, required: true, index: true },
  userId: { type: String },
  url: { type: String, required: true },
  messageType: { type: String, enum: ['Request', 'Response'], required: true },
  message: { type: String },
  parentLogId: { type: String },
  apiLogRefId: { type: String },
  isSuccessful: { type: Boolean, default: true },
  executionDurationMs: { type: Number },
  rawBodyRequest: { type: String },
  rawBodyResponse: { type: String },
  serviceName: { type: String },
  endpointName: { type: String },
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

module.exports = mongoose.model('ApiLog', ApiLogSchema);
