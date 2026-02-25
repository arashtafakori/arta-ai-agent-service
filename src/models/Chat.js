const mongoose = require('mongoose');
const { nanoid } = require('nanoid');

const ChatSchema = new mongoose.Schema({
  _id: { type: String, default: () => nanoid() },
  userId: { type: String, required: true },
  chatOptionId: { type: String },
  conversationProfileId: { type: String },
  chatMode: { type: String }, // 'general' or 'specific'
  providerId: { type: String },
  modelId: { type: String },
  cachedPreferences: { type: String }, // JSON string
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

// Update versionId on save
ChatSchema.pre('save', function(next) {
  this.versionId = nanoid();
  next();
});

module.exports = mongoose.model('Chat', ChatSchema);
