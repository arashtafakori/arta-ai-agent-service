const mongoose = require('mongoose');
const { nanoid } = require('nanoid');

const ChatSchema = new mongoose.Schema({
  _id: { type: String, default: () => nanoid() },
  userId: { type: String, required: true },
  chatMode: { type: String }, // 'general' or 'specific'
  setup: { type: String }, // JSON string: { providerId, modelId, chatOption, chatConversation } — chatOption has chatOptionId, chatConversation has chatConversationId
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

// Update versionId on save (Mongoose 9+ no longer passes next as function)
ChatSchema.pre('save', function() {
  this.versionId = nanoid();
});

module.exports = mongoose.model('Chat', ChatSchema);
