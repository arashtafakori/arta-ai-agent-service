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

      // Merge parsed payload into response so frontend gets identity, localization, etc. at top level
      if (ret.payload) {
        try {
          const parsed = typeof ret.payload === 'string' ? JSON.parse(ret.payload) : ret.payload;
          Object.assign(ret, parsed);
        } catch (_) { /* keep payload as-is if invalid */ }
        delete ret.payload; // Frontend expects merged structure, not raw string
      }

      // Alias isEnabled as enabled for frontend compatibility
      ret.enabled = ret.isEnabled;

      return ret;
    }
  }
});

module.exports = mongoose.model('ConversationProfile', ConversationProfileSchema);
