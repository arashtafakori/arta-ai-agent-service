const mongoose = require('mongoose');
const { nanoid } = require('nanoid');

const ConversationProfileSchema = new mongoose.Schema({
  _id: { type: String, default: () => nanoid() },
  name: { type: String, required: true },
  description: { type: String },
  isEnabled: { type: Boolean, default: true },
  payload: { type: String }, // JSON string
  profile: { type: String }, // For profile-based seeding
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

module.exports = mongoose.model('ConversationProfile', ConversationProfileSchema);
