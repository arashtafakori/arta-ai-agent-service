const mongoose = require('mongoose');
const { nanoid } = require('nanoid');

const ChatMessageSchema = new mongoose.Schema({
  _id: { type: String, default: () => nanoid() },
  userId: { type: String, required: true },
  chatSessionId: { type: String, required: true },
  sender: { type: String, enum: ['User', 'AI'], required: true },
  content: { type: String, default: '', set: (v) => (v != null && typeof v === 'string') ? v : '' },
  sentAt: { type: Date, default: Date.now },
  isError: { type: Boolean, default: false },
  errorDetails: { type: String },
  logId: { type: String },
  versionId: { type: String, default: () => nanoid() },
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

const ChatSessionSchema = new mongoose.Schema({
  _id: { type: String, default: () => nanoid() },
  profile: { type: String, default: '' },
  userId: { type: String, required: true },
  chatId: { type: String },
  title: { type: String },
  lastSummary: { type: String },
  isPinned: { type: Boolean, default: false },
  isTemporaryChat: { type: Boolean, default: false },
  isActionSession: { type: Boolean, default: false },
  versionId: { type: String, default: () => nanoid() },
  messages: [ChatMessageSchema]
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

// Update versionId on save (Mongoose 9+ no longer passes next as function)
ChatSessionSchema.pre('save', function() {
  this.versionId = nanoid();
});

// Sanitize message content BEFORE validation (pre('validate') runs before validators)
ChatSessionSchema.pre('validate', function() {
  if (this.messages && Array.isArray(this.messages)) {
    this.messages.forEach((msg) => {
      if (msg.content == null || typeof msg.content !== 'string') {
        msg.content = '';
      }
    });
  }
});

module.exports = mongoose.model('ChatSession', ChatSessionSchema);
